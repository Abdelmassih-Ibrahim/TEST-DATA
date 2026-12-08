import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateRawApiKey(): { rawKey: string; prefix: string } {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const token = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const rawKey = `df_live_${token}`;
  return { rawKey, prefix: rawKey.slice(0, 14) };
}

export const getCloudOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const [configsRes, datasetsRes, keysRes] = await Promise.all([
      supabase
        .from("configurations")
        .select("id, name, category, favorite, config, created_at, updated_at")
        .order("updated_at", { ascending: false })
        .limit(50),
      supabase
        .from("datasets")
        .select("id, name, category, record_count, format, config, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("api_keys")
        .select("id, name, prefix, created_at, last_used_at")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (configsRes.error) throw new Error(configsRes.error.message);
    if (datasetsRes.error) throw new Error(datasetsRes.error.message);
    if (keysRes.error) throw new Error(keysRes.error.message);

    return {
      configurations: configsRes.data ?? [],
      datasets: datasetsRes.data ?? [],
      apiKeys: keysRes.data ?? [],
    };
  });

const saveConfigSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.enum(["personal", "company", "financial", "ecommerce", "hr", "technical"]),
  favorite: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()),
});

export const saveConfigurationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => saveConfigSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("configurations")
      .insert({
        user_id: context.userId,
        name: data.name,
        category: data.category,
        favorite: data.favorite ?? false,
        config: data.config as NonNullable<Json>,
      })
      .select("id, name, category, favorite, config, created_at, updated_at")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const toggleFavoriteConfigFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), favorite: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("configurations")
      .update({ favorite: data.favorite, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteConfigurationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("configurations").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const recordDatasetSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.enum(["personal", "company", "financial", "ecommerce", "hr", "technical"]),
  recordCount: z.number().int().min(1).max(300000),
  format: z.string().max(24).optional(),
  config: z.record(z.string(), z.unknown()),
});

export const recordDatasetFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => recordDatasetSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("datasets")
      .insert({
        user_id: context.userId,
        name: data.name,
        category: data.category,
        record_count: data.recordCount,
        format: data.format ?? "preview",
        config: data.config as NonNullable<Json>,
      })
      .select("id, name, category, record_count, format, config, created_at")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteDatasetFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("datasets").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const createApiKeyFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ name: z.string().trim().min(1).max(80) }).parse(input))
  .handler(async ({ data, context }) => {
    const { rawKey, prefix } = generateRawApiKey();
    const keyHash = await sha256Hex(rawKey);
    const { data: row, error } = await context.supabase
      .from("api_keys")
      .insert({
        user_id: context.userId,
        name: data.name,
        prefix,
        key_hash: keyHash,
      })
      .select("id, name, prefix, created_at, last_used_at")
      .single();
    if (error) throw new Error(error.message);
    return { apiKey: row, rawKey };
  });

export const revokeApiKeyFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("api_keys").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });