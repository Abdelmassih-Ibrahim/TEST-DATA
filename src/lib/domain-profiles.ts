import type { GeneratorCategory } from "@/lib/generator/types";

export interface DomainProfile {
  id: string;
  nameSv: string;
  nameEn: string;
  category: GeneratorCategory;
  fields: string[];
  rules: string[];
  reportTemplate: string;
}

export const DOMAIN_PROFILES: DomainProfile[] = [
  {
    id: "banking",
    nameSv: "Bank",
    nameEn: "Banking",
    category: "financial",
    fields: ["account_id", "iban", "currency", "balance"],
    rules: ["Use reserved test identifiers", "Avoid real card values"],
    reportTemplate: "Financial QA and controls",
  },
  {
    id: "commerce",
    nameSv: "E-handel",
    nameEn: "Commerce",
    category: "ecommerce",
    fields: ["customer_id", "order_id", "sku", "amount"],
    rules: ["Validate customer-to-order relationships", "Use reserved email domains"],
    reportTemplate: "Commerce regression report",
  },
  {
    id: "healthcare",
    nameSv: "Sjukvård",
    nameEn: "Healthcare",
    category: "personal",
    fields: ["patient_id", "visit_id", "diagnosis_code"],
    rules: ["Never use real identities", "Keep identifiers synthetic"],
    reportTemplate: "Healthcare safety validation",
  },
  {
    id: "insurance",
    nameSv: "Försäkring",
    nameEn: "Insurance",
    category: "financial",
    fields: ["policy_id", "claim_id", "coverage", "premium"],
    rules: ["Use fictional policy numbers", "Validate claim relationships"],
    reportTemplate: "Insurance claim QA",
  },
  {
    id: "public",
    nameSv: "Offentlig sektor",
    nameEn: "Public sector",
    category: "personal",
    fields: ["case_id", "citizen_id", "municipality"],
    rules: ["Avoid real civil identifiers", "Use approved synthetic values"],
    reportTemplate: "Public service traceability",
  },
  {
    id: "hr",
    nameSv: "HR",
    nameEn: "HR",
    category: "hr",
    fields: ["employee_id", "department", "job_title"],
    rules: ["Do not use real employee records", "Avoid sensitive attributes"],
    reportTemplate: "HR data quality review",
  },
  {
    id: "logistics",
    nameSv: "Logistik",
    nameEn: "Logistics",
    category: "logistics",
    fields: ["shipment_id", "route", "status", "destination"],
    rules: ["Validate route transitions", "Use synthetic addresses"],
    reportTemplate: "Logistics workflow validation",
  },
  {
    id: "education",
    nameSv: "Utbildning",
    nameEn: "Education",
    category: "personal",
    fields: ["student_id", "course_id", "grade"],
    rules: ["Never include real student records", "Use fictional academic identifiers"],
    reportTemplate: "Education system QA",
  },
];
