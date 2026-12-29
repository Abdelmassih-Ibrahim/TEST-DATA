import type { PresetTemplate } from "./types";

export const PRESET_TEMPLATES: PresetTemplate[] = [
  {
    id: "se-customer-db",
    nameSv: "Svensk kunddatabas",
    nameEn: "Swedish customer database",
    descriptionSv:
      "Fiktiva svenska kunder med reserverade e-postdomäner, testtelefonnummer och svensk adressstruktur.",
    descriptionEn:
      "Fictional Swedish customers with reserved email domains, test phone numbers, and Swedish addresses.",
    category: "personal",
    tags: ["SE", "CRM", "GDPR-medveten"],
    config: {
      count: 100,
      country: "SE",
      language: "sv",
      tableName: "synthetic_se_customers",
      nullPercentage: 5,
    },
  },
  {
    id: "ecommerce-sandbox",
    nameSv: "E-handelsmiljö (relationell)",
    nameEn: "E-commerce test environment",
    descriptionSv:
      "Genererar kopplade kunder, ordrar och transaktioner med bibehållen referensintegritet.",
    descriptionEn:
      "Generates linked customers, orders, and transactions with full referential integrity.",
    category: "ecommerce",
    tags: ["Relationell", "Ordrar", "Staging"],
    config: {
      count: 60,
      country: "SE",
      language: "sv",
      tableName: "synthetic_ecommerce",
      relational: { enabled: true, ordersPerCustomer: 2, transactionsPerOrder: 2 },
    },
  },
  {
    id: "banking-transactions",
    nameSv: "Banktransaktioner (test)",
    nameEn: "Banking transaction dataset",
    descriptionSv:
      "Artificiella kontoidentifierare, fakturanummer, betalstatus och syntetisk kreditrisk.",
    descriptionEn:
      "Artificial account test identifiers, invoice numbers, payment statuses, and synthetic credit risk.",
    category: "financial",
    tags: ["FinTech", "SEK", "Testkonton"],
    config: {
      count: 150,
      country: "SE",
      language: "sv",
      numMin: 150,
      numMax: 75000,
      tableName: "synthetic_bank_txns",
    },
  },
  {
    id: "hr-employee-db",
    nameSv: "HR-personaldatabas",
    nameEn: "HR employee database",
    descriptionSv:
      "Anställda, avdelningar, löneintervall, chefer och organisationsnivåer för HR-systemtest.",
    descriptionEn:
      "Employees, departments, salary bands, managers, and organizational levels for HR testing.",
    category: "hr",
    tags: ["HR", "Löner", "Hierarki"],
    config: {
      count: 80,
      country: "SE",
      language: "sv",
      numMin: 32000,
      numMax: 78000,
      tableName: "synthetic_hr_employees",
    },
  },
  {
    id: "crm-b2b-records",
    nameSv: "CRM-företagsposter",
    nameEn: "CRM customer records",
    descriptionSv:
      "B2B-företag med syntetiska organisations-ID, branscher, årsomsättning och kontaktpersoner.",
    descriptionEn:
      "B2B companies with synthetic org IDs, industries, annual revenue, and fictional contacts.",
    category: "company",
    tags: ["B2B", "CRM", "Nordic"],
    config: { count: 75, country: "SE", language: "sv", tableName: "synthetic_crm_companies" },
  },
  {
    id: "healthcare-admin",
    nameSv: "Vårdadministration (ej patientdata)",
    nameEn: "Healthcare administration test data",
    descriptionSv:
      "Endast administrativ testdata för mottagningsplanering – inga riktiga patientuppgifter.",
    descriptionEn:
      "Administrative scheduling test data only — zero real patient or clinical records.",
    category: "healthcare",
    tags: ["Admin", "Schemaläggning", "Säker"],
    config: {
      count: 60,
      country: "SE",
      language: "sv",
      tableName: "synthetic_healthcare_admin",
      customFields: [
        {
          id: "clinic",
          name: "clinic_unit",
          values: ["Mottagning Nord", "Mottagning Syd", "Admin Center"],
        },
      ],
    },
  },
  {
    id: "insurance-claims",
    nameSv: "Försäkringsärenden",
    nameEn: "Insurance claims",
    descriptionSv: "Syntetiska skadeärenden med belopp, utbetalningsstatus och riskklassning.",
    descriptionEn:
      "Synthetic claims records with amounts, payout statuses, and risk classification.",
    category: "insurance",
    tags: ["Försäkring", "Ärenden", "QA"],
    config: {
      count: 100,
      country: "SE",
      language: "sv",
      numMin: 500,
      numMax: 45000,
      tableName: "synthetic_insurance_claims",
      customFields: [
        { id: "claim_type", name: "claim_type", values: ["Hem", "Fordon", "Resa", "Företag"] },
      ],
    },
  },
  {
    id: "saas-subscriptions",
    nameSv: "SaaS-prenumerationer",
    nameEn: "SaaS subscription records",
    descriptionSv: "B2B-konton med plan-nivå, MRR-belopp och förnyelsestatus för faktureringstest.",
    descriptionEn:
      "B2B accounts with plan tier, MRR amounts, and renewal status for billing tests.",
    category: "saas",
    tags: ["SaaS", "Billing", "API"],
    config: {
      count: 90,
      country: "SE",
      language: "en",
      tableName: "synthetic_saas_subscriptions",
      customFields: [
        {
          id: "plan",
          name: "subscription_plan",
          values: ["Starter", "Pro", "Scale", "Enterprise"],
        },
      ],
    },
  },
  {
    id: "retail-sales",
    nameSv: "Detaljhandelsförsäljning",
    nameEn: "Retail sales data",
    descriptionSv: "Köp, produktkategorier, betalmetoder och returer för BI och kassasystem.",
    descriptionEn:
      "Purchases, product categories, payment methods, and returns for BI and POS testing.",
    category: "ecommerce",
    tags: ["Retail", "BI", "POS"],
    config: {
      count: 120,
      country: "SE",
      language: "sv",
      relational: { enabled: false, ordersPerCustomer: 1, transactionsPerOrder: 1 },
      tableName: "synthetic_retail_sales",
    },
  },
  {
    id: "logistics-delivery",
    nameSv: "Logistik & leveransdata",
    nameEn: "Logistics and delivery data",
    descriptionSv: "Sändningar, API-händelser och leveransstatus för integrationer och spårning.",
    descriptionEn: "Shipments, API events, and delivery telemetry for logistics integrations.",
    category: "logistics",
    tags: ["Logistik", "Webhook", "CI/CD"],
    config: {
      count: 100,
      country: "SE",
      language: "en",
      tableName: "synthetic_logistics_events",
      customFields: [
        {
          id: "carrier",
          name: "carrier_test",
          values: ["NordicPost Test", "FjordFreight Test", "CityCourier Test"],
        },
      ],
    },
  },
  {
    id: "support-queue-qa",
    nameSv: "Supportkö & SLA-test",
    nameEn: "Support queue and SLA testing",
    descriptionSv: "Fiktiva supportärenden med prioritet, svarstid, team och SLA-utfall.",
    descriptionEn:
      "Fictional support tickets with priority, response time, team, and SLA outcomes.",
    category: "support",
    tags: ["Support", "SLA", "QA"],
    config: { count: 120, language: "sv", tableName: "synthetic_support_tickets" },
  },
  {
    id: "api-event-stream",
    nameSv: "API-händelser & fel",
    nameEn: "API events and error responses",
    descriptionSv: "Trace-kopplade API-anrop med realistiska statuskoder, payloads och svarstider.",
    descriptionEn: "Trace-linked API calls with varied status codes, payloads, and response times.",
    category: "api_events",
    tags: ["API", "Events", "Observability"],
    config: { count: 250, language: "sv", tableName: "synthetic_api_events" },
  },
  {
    id: "security-audit-log",
    nameSv: "Säkerhets- & auditlogg",
    nameEn: "Security and audit log",
    descriptionSv:
      "Syntetiska inloggningar, MFA-utmaningar och behörighetsändringar med dokumentations-IP.",
    descriptionEn:
      "Synthetic sign-ins, MFA challenges, and permission changes using documentation-only IP ranges.",
    category: "security",
    tags: ["Security", "Audit", "MFA"],
    config: { count: 200, language: "sv", tableName: "synthetic_security_audit" },
  },
  {
    id: "iot-telemetry-stream",
    nameSv: "IoT-telemetri",
    nameEn: "IoT telemetry stream",
    descriptionSv: "Tidsstämplade sensorvärden med enheter, kvalitetsstatus och batterinivåer.",
    descriptionEn: "Timestamped sensor readings with units, quality states, and battery levels.",
    category: "iot",
    tags: ["IoT", "Telemetry", "Time series"],
    config: { count: 500, language: "sv", tableName: "synthetic_iot_readings" },
  },
  {
    id: "fruit-flower-identities",
    nameSv: "Namn utan personnamn",
    nameEn: "Non-personal synthetic names",
    descriptionSv: "Personposter där förnamn skapas från frukt och efternamn från blommor.",
    descriptionEn: "Person records using fruit for first names and flowers for last names.",
    category: "personal",
    tags: ["Integritet", "Testidentiteter", "Namnmaskering"],
    config: {
      count: 100,
      country: "SE",
      language: "sv",
      nameStyle: "fruit-flower",
      tableName: "synthetic_fruit_flower_people",
    },
  },
];

export function templateSize(preset: PresetTemplate) {
  const { count = 50, relational } = preset.config;
  if (!relational?.enabled) return { rows: count, tables: 1 };
  const orders = count * relational.ordersPerCustomer;
  return { rows: count + orders + orders * relational.transactionsPerOrder, tables: 3 };
}
