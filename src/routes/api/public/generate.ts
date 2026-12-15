import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { createDefaultConfig } from "@/lib/generator/defaults";
import { generateDataset } from "@/lib/generator/engine";
import { toApiReadyJson, toCsv, toSql, toXml } from "@/lib/generator/exporters";
import { GENERATOR_CATEGORY_IDS } from "@/lib/generator/types";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;

function checkRateLimit(keyId: string): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(keyId);
  if (!entry || entry.resetAt <= now) {
    const resetAt = now + RATE_LIMIT_WINDOW_MS;
    rateLimitStore.set(keyId, { count: 1, resetAt });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1, resetAt };
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }
  entry.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, RATE_LIMIT_MAX_REQUESTS - entry.count),
    resetAt: entry.resetAt,
  };
}

const requestSchema = z.object({
  category: z.enum(GENERATOR_CATEGORY_IDS).default("personal"),
  count: z.coerce.number().int().min(1).max(1000).default(25),
  country: z.enum(["SE", "NO", "DK", "FI", "DE", "GB", "US"]).default("SE"),
  language: z.enum(["sv", "en"]).default("sv"),
  format: z.enum(["json", "csv", "xml", "sql"]).default("json"),
  seed: z.coerce.number().int().min(1).max(99999999).optional(),
  relational: z.boolean().optional(),
});

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function extractApiKey(request: Request): string | null {
  const headerKey = request.headers.get("x-api-key")?.trim();
  if (headerKey) return headerKey;
  const auth = request.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return null;
}

async function verifyApiKey(rawKey: string): Promise<string | null> {
  const keyHash = await sha256Hex(rawKey);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("api_keys")
    .select("id")
    .eq("key_hash", keyHash)
    .maybeSingle();
  if (error || !data) return null;
  await supabaseAdmin
    .from("api_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", data.id);
  return data.id;
}

async function handleGenerate(request: Request, rawInput: unknown): Promise<Response> {
  const rawKey = extractApiKey(request);
  if (!rawKey) {
    return Response.json(
      { error: "Missing API key. Send x-api-key or Authorization: Bearer <key>." },
      { status: 401, headers: CORS_HEADERS },
    );
  }
  if (!/^df_live_[a-f0-9]{48}$/.test(rawKey)) {
    return Response.json(
      { error: "Invalid or revoked API key." },
      { status: 401, headers: CORS_HEADERS },
    );
  }
  const keyId = await verifyApiKey(rawKey);
  if (!keyId) {
    return Response.json(
      { error: "Invalid or revoked API key." },
      { status: 401, headers: CORS_HEADERS },
    );
  }
  const rateLimit = checkRateLimit(keyId);
  if (!rateLimit.allowed) {
    const retryAfter = Math.max(1, Math.ceil((rateLimit.resetAt - Date.now()) / 1000));
    return Response.json(
      { error: "Rate limit exceeded.", retryAfterSeconds: retryAfter },
      {
        status: 429,
        headers: {
          ...CORS_HEADERS,
          "Retry-After": String(retryAfter),
          "X-RateLimit-Limit": String(RATE_LIMIT_MAX_REQUESTS),
          "X-RateLimit-Remaining": "0",
        },
      },
    );
  }

  const parsed = requestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid parameters", details: parsed.error.flatten() },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  const { category, count, country, language, format, seed, relational } = parsed.data;
  const base = createDefaultConfig(category);
  const cfg = {
    ...base,
    count,
    country,
    language,
    seed: seed ?? base.seed,
    randomization: seed ? ("deterministic" as const) : ("balanced" as const),
    relational: { ...base.relational, enabled: relational ?? false },
  };
  const dataset = generateDataset(cfg);

  if (format === "csv") {
    return new Response(toCsv(dataset.tables[0]!), {
      status: 200,
      headers: { ...CORS_HEADERS, "Content-Type": "text/csv; charset=utf-8" },
    });
  }
  if (format === "xml") {
    return new Response(toXml(dataset.tables[0]!), {
      status: 200,
      headers: { ...CORS_HEADERS, "Content-Type": "application/xml; charset=utf-8" },
    });
  }
  if (format === "sql") {
    return new Response(toSql(dataset.tables[0]!), {
      status: 200,
      headers: { ...CORS_HEADERS, "Content-Type": "text/sql; charset=utf-8" },
    });
  }

  return new Response(toApiReadyJson(dataset, relational ? -1 : 0), {
    status: 200,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
  });
}

export const Route = createFileRoute("/api/public/generate")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS_HEADERS }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        return handleGenerate(request, {
          category: url.searchParams.get("category") ?? undefined,
          count: url.searchParams.get("count") ?? undefined,
          country: url.searchParams.get("country") ?? undefined,
          language: url.searchParams.get("language") ?? undefined,
          format: url.searchParams.get("format") ?? undefined,
          seed: url.searchParams.get("seed") ?? undefined,
          relational: url.searchParams.get("relational") === "true",
        });
      },
      POST: async ({ request }) => {
        const contentLength = Number(request.headers.get("content-length") ?? 0);
        if (contentLength > 32768) {
          return Response.json(
            { error: "Request body is too large" },
            { status: 413, headers: CORS_HEADERS },
          );
        }
        let body: unknown = {};
        try {
          body = await request.json();
        } catch {
          return Response.json(
            { error: "Expected JSON body" },
            { status: 400, headers: CORS_HEADERS },
          );
        }
        return handleGenerate(request, body);
      },
    },
  },
});
