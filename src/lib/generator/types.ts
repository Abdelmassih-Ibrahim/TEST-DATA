export type GeneratorCategory =
  | "personal"
  | "company"
  | "financial"
  | "ecommerce"
  | "hr"
  | "technical";

export type CountryCode = "SE" | "NO" | "DK" | "FI" | "DE" | "GB" | "US";
export type DataLanguage = "sv" | "en";
export type GenderMode = "random" | "female" | "male" | "nonbinary" | "custom";
export type DataComplexity = "basic" | "standard" | "enterprise";
export type RandomizationLevel = "deterministic" | "balanced" | "high";
export type ExportFormat = "csv" | "json" | "api-json" | "xml" | "sql" | "xlsx";
export type FieldType = "string" | "number" | "date" | "boolean" | "email" | "phone" | "currency" | "id" | "json";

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

export interface GeneratorConfig {
  category: GeneratorCategory;
  count: number;
  country: CountryCode;
  language: DataLanguage;
  genderMode: GenderMode;
  genderDistribution: GenderDistribution;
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
  columns: Array<{ key: string; label: string; type: FieldType; required: boolean }>;
  rows: Array<Record<string, string | number | boolean | null>>;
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