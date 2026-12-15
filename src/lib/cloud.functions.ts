import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { GENERATOR_CATEGORY_IDS } from "@/lib/generator/types";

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
  category: z.enum(GENERATOR_CATEGORY_IDS),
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
  .inputValidator((input) =>
    z.object({ id: z.string().uuid(), favorite: z.boolean() }).parse(input),
  )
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
  category: z.enum(GENERATOR_CATEGORY_IDS),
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

export const listOrganizationsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("organizations")
      .select("id,name,slug,owner_id,created_at,updated_at")
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createOrganizationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        name: z.string().trim().min(1).max(120),
        slug: z
          .string()
          .trim()
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
          .max(80),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: organization, error } = await context.supabase
      .from("organizations")
      .insert({
        owner_id: context.userId,
        name: data.name,
        slug: data.slug,
      })
      .select("id,name,slug,owner_id,created_at,updated_at")
      .single();
    if (error) throw new Error(error.message);

    const { error: memberError } = await context.supabase
      .from("organization_members")
      .insert({
        organization_id: organization.id,
        user_id: context.userId,
        role: "owner",
        invited_by: context.userId,
      });
    if (memberError) throw new Error(memberError.message);

    await context.supabase.from("audit_logs").insert({
      organization_id: organization.id,
      actor_id: context.userId,
      action: "organization_created",
      target_type: "organization",
      target_id: organization.id,
      details: { name: data.name } as unknown as Json,
    });

    return organization;
  });

export const createProjectFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        organizationId: z.string().uuid(),
        name: z.string().trim().min(1).max(120),
        description: z.string().trim().max(1000).default(""),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: project, error } = await context.supabase
      .from("projects")
      .insert({
        organization_id: data.organizationId,
        name: data.name,
        description: data.description,
        status: "active",
        created_by: context.userId,
      })
      .select("id,organization_id,name,description,status,created_by,created_at,updated_at")
      .single();
    if (error) throw new Error(error.message);

    await context.supabase.from("project_members").insert({
      project_id: project.id,
      user_id: context.userId,
      role: "project_admin",
    });

    await context.supabase.from("audit_logs").insert({
      organization_id: data.organizationId,
      actor_id: context.userId,
      action: "project_created",
      target_type: "project",
      target_id: project.id,
      details: { name: data.name } as unknown as Json,
    });

    return project;
  });
