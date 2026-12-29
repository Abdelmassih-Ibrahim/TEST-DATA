export type GeneratorCategory =
  | "personal"
  | "company"
  | "financial"
  | "ecommerce"
  | "hr"
  | "technical"
  | "saas"
  | "logistics"
  | "support"
  | "api_events"
  | "security"
  | "iot"
  | "healthcare"
  | "insurance";

export const GENERATOR_CATEGORY_IDS = [
  "personal",
  "company",
  "financial",
  "ecommerce",
  "hr",
  "technical",
  "saas",
  "logistics",
  "support",
  "api_events",
  "security",
  "iot",
  "healthcare",
  "insurance",
] as const satisfies readonly GeneratorCategory[];

export const GENERATOR_CATEGORIES: Array<{ id: GeneratorCategory; sv: string; en: string }> = [
  { id: "personal", sv: "Persondata", en: "Personal data" },
  { id: "company", sv: "Företag", en: "Company" },
  { id: "financial", sv: "Finans", en: "Financial" },
  { id: "ecommerce", sv: "E-handel", en: "E-commerce" },
  { id: "hr", sv: "HR", en: "HR" },
  { id: "technical", sv: "Teknisk data", en: "Technical data" },
  { id: "saas", sv: "SaaS & fakturering", en: "SaaS & billing" },
  { id: "logistics", sv: "Lager & logistik", en: "Inventory & logistics" },
  { id: "support", sv: "Kundsupport", en: "Customer support" },
  { id: "api_events", sv: "API & händelser", en: "API & event logs" },
  { id: "security", sv: "Säkerhet & audit", en: "Security & audit" },
  { id: "iot", sv: "IoT & telemetri", en: "IoT & telemetry" },
  { id: "healthcare", sv: "Vårdadministration", en: "Healthcare admin" },
  { id: "insurance", sv: "Försäkringsärenden", en: "Insurance claims" },
];

export type CountryCode = "SE" | "NO" | "DK" | "FI" | "DE" | "GB" | "US";
export type DataLanguage = "sv" | "en";
export type GenderMode = "random" | "female" | "male" | "nonbinary" | "custom";
export type SyntheticNameStyle = "standard" | "fruit-flower";
export type DataComplexity = "basic" | "standard" | "enterprise";
export type RandomizationLevel = "deterministic" | "balanced" | "high";
export type ExportFormat = "csv" | "json" | "api-json" | "xml" | "sql" | "xlsx";
export type FieldType =
  "string" | "number" | "date" | "boolean" | "email" | "phone" | "currency" | "id" | "json";

export function getGeneratorCategoryLabel(category: string, language: DataLanguage): string {
  return GENERATOR_CATEGORIES.find((item) => item.id === category)?.[language] ?? category;
}

export interface GenderDistribution {
  female: number;
  male: number;
  nonbinary: number;
}

export interface FieldDefinition {
  key: string;
  labelSv: string;
  labelEn: string;
  customName?: string;
  type: FieldType;
  enabled: boolean;
  required: boolean;
}

export interface CustomField {
  id: string;
  name: string;
  values: string[];
}

export interface RelationalConfig {
  enabled: boolean;
  ordersPerCustomer: number;
  transactionsPerOrder: number;
}

export const GENERATOR_VERSION = "1.0.0";
export const CONFIG_VERSION = 1;

export interface GeneratorConfig {
  generatorVersion?: string;
  configVersion?: number;
  chaos?: ChaosConfig;
  category: GeneratorCategory;
  count: number;
  country: CountryCode;
  language: DataLanguage;
  genderMode: GenderMode;
  genderDistribution: GenderDistribution;
  nameStyle: SyntheticNameStyle;
  ageMin: number;
  ageMax: number;
  dateStart: string;
  dateEnd: string;
  numMin: number;
  numMax: number;
  complexity: DataComplexity;
  randomization: RandomizationLevel;
  seed: number;
  nullPercentage: number;
  duplicatePercentage: number;
  fields: FieldDefinition[];
  customFields: CustomField[];
  relational: RelationalConfig;
  tableName: string;
}

export interface GeneratedTable {
  name: string;
  labelSv: string;
  labelEn: string;
  columns: Array<{
    key: string;
    label: string;
    type: FieldType;
    required: boolean;
    dateRange?: { start: string; end: string };
  }>;
  rows: Array<Record<string, string | number | boolean | null>>;
  primaryKey?: string[];
  foreignKeys?: GeneratedForeignKey[];
}

export interface GeneratedForeignKey {
  column: string;
  referencedTable: string;
  referencedColumn: string;
}

export type RelationshipCardinality = "one-to-one" | "one-to-many";

export type IntegrityStatus = "pass" | "warning" | "fail" | "unavailable";

export interface DatasetIntegrityCheck {
  id: string;
  label: string;
  status: IntegrityStatus;
  affected: number;
  total: number;
}

export interface DatasetRelationship {
  id: string;
  sourceTable: string;
  sourceColumn: string;
  targetTable: string;
  targetColumn: string;
  cardinality: RelationshipCardinality;
  references: number;
  orphanReferences: number;
  status: IntegrityStatus;
}

export interface DatasetIntegrityReport {
  checks: DatasetIntegrityCheck[];
  relationships: DatasetRelationship[];
}

export type ChaosAnomaly =
  | "missing_values"
  | "duplicate_identifiers"
  | "invalid_formats"
  | "extreme_values"
  | "broken_relationships"
  | "inconsistent_timestamps";

export interface ChaosConfig {
  intensity: number;
  enabled: ChaosAnomaly[];
}

export interface ChaosOutcome {
  anomaly: ChaosAnomaly;
  affected: number;
  unavailableReason?: string;
}

export interface ChaosReport {
  intensity: number;
  enabled: ChaosAnomaly[];
  outcomes: ChaosOutcome[];
}

export interface ValidationSummary {
  syntheticVerified: boolean;
  reservedDomainsOnly: boolean;
  noRealPersonalIds: boolean;
  totalRows: number;
  nullCells: number;
  duplicateRows: number;
  warnings: string[];
}

export interface GeneratedDataset {
  id: string;
  category: GeneratorCategory;
  generatedAt: string;
  tables: GeneratedTable[];
  validation: ValidationSummary;
  integrity?: DatasetIntegrityReport;
  chaos?: ChaosReport;
  config: GeneratorConfig;
}

export interface PresetTemplate {
  id: string;
  nameSv: string;
  nameEn: string;
  descriptionSv: string;
  descriptionEn: string;
  category: GeneratorCategory;
  tags: string[];
  config: Partial<GeneratorConfig>;
}
