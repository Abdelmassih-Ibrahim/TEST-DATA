import {
  bigint,
  boolean,
  jsonb,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  ownerId: uuid("owner_id")
    .notNull()
    .default(sql`auth.uid()`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const organizationMembers = pgTable("organization_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull(),
  role: text("role").notNull(),
  invitedBy: uuid("invited_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("active"),
  createdBy: uuid("created_by")
    .notNull()
    .default(sql`auth.uid()`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const projectMembers = pgTable("project_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull(),
  role: text("role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const projectEnvironments = pgTable("project_environments", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  key: text("key").notNull(),
  status: text("status").notNull().default("active"),
  configuration: jsonb("configuration")
    .notNull()
    .default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  actorId: uuid("actor_id"),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  details: jsonb("details")
    .notNull()
    .default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dataPolicies = pgTable("data_policies", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  blockedFields: jsonb("blocked_fields")
    .notNull()
    .default(sql`'[]'::jsonb`),
  allowedCountries: jsonb("allowed_countries")
    .notNull()
    .default(sql`'[]'::jsonb`),
  requireSyntheticData: boolean("require_synthetic_data").notNull().default(true),
  blockRealPii: boolean("block_real_pii").notNull().default(true),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const exportAudit = pgTable("export_audit", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, {
    onDelete: "cascade",
  }),
  projectId: uuid("project_id"),
  environment: text("environment").notNull(),
  actorId: uuid("actor_id"),
  exportFormat: text("export_format").notNull(),
  recordCount: text("record_count").notNull(),
  seed: bigint("seed", { mode: "number" }),
  configurationHash: text("configuration_hash").notNull(),
  policyResult: text("policy_result").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const requirements = pgTable("requirements", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("draft"),
  priority: text("priority").notNull().default("medium"),
  source: text("source"),
  createdBy: uuid("created_by")
    .notNull()
    .default(sql`auth.uid()`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const testPlans = pgTable("test_plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("draft"),
  createdBy: uuid("created_by")
    .notNull()
    .default(sql`auth.uid()`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const testCases = pgTable("test_cases", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  planId: uuid("plan_id").references(() => testPlans.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  preconditions: text("preconditions").notNull().default(""),
  steps: jsonb("steps")
    .notNull()
    .default(sql`'[]'::jsonb`),
  expectedResult: text("expected_result").notNull().default(""),
  status: text("status").notNull().default("draft"),
  priority: text("priority").notNull().default("medium"),
  requirementIds: jsonb("requirement_ids")
    .notNull()
    .default(sql`'[]'::jsonb`),
  datasetId: text("dataset_id"),
  seed: text("seed"),
  createdBy: uuid("created_by")
    .notNull()
    .default(sql`auth.uid()`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const testRuns = pgTable("test_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  environment: text("environment").notNull(),
  name: text("name").notNull(),
  status: text("status").notNull().default("draft"),
  results: jsonb("results")
    .notNull()
    .default(sql`'[]'::jsonb`),
  evidence: jsonb("evidence")
    .notNull()
    .default(sql`'[]'::jsonb`),
  createdBy: uuid("created_by")
    .notNull()
    .default(sql`auth.uid()`),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const defects = pgTable("defects", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  reproductionSteps: jsonb("reproduction_steps")
    .notNull()
    .default(sql`'[]'::jsonb`),
  status: text("status").notNull().default("open"),
  priority: text("priority").notNull().default("medium"),
  severity: text("severity").notNull().default("medium"),
  assignee: uuid("assignee"),
  testCaseId: uuid("test_case_id").references(() => testCases.id, { onDelete: "set null" }),
  runId: uuid("run_id").references(() => testRuns.id, { onDelete: "set null" }),
  evidence: jsonb("evidence")
    .notNull()
    .default(sql`'[]'::jsonb`),
  comments: jsonb("comments")
    .notNull()
    .default(sql`'[]'::jsonb`),
  createdBy: uuid("created_by")
    .notNull()
    .default(sql`auth.uid()`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
