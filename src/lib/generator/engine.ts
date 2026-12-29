import {
  COMPANY_PREFIXES,
  COMPANY_SIZES,
  COMPANY_SUFFIXES,
  COUNTRY_META,
  CREDIT_RISK,
  DELIVERY_STATUSES,
  DEPARTMENTS,
  EMPLOYMENT_STATUS,
  INDUSTRIES,
  MARITAL_STATUS,
  OCCUPATIONS,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PRODUCTS,
  RESERVED_DOMAINS,
} from "./pools";
import { makePersonName } from "./names";
import { dateBetween, intBetween, pick } from "./random";
import { buildScenarioRow } from "./scenario-generators";
import { GENERATOR_VERSION, CONFIG_VERSION } from "./types";
import type {
  ChaosConfig,
  GeneratedDataset,
  GeneratedTable,
  GeneratorConfig,
  ValidationSummary,
} from "./types";
import { applyChaos, DEFAULT_CHAOS_CONFIG, inspectDataset } from "./quality";

// A fixed reference keeps ages and birth dates stable when replayed in another year.
const AGE_REFERENCE_YEAR = 2026;

type Row = Record<string, string | number | boolean | null>;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function slugify(val: string): string {
  return val
    .toLowerCase()
    .replace(/å|ä/g, "a")
    .replace(/ö|ø/g, "o")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

function pickGender(rng: () => number, cfg: GeneratorConfig): "female" | "male" | "nonbinary" {
  if (cfg.genderMode === "female" || cfg.genderMode === "male" || cfg.genderMode === "nonbinary") {
    return cfg.genderMode;
  }
  if (cfg.genderMode === "random") {
    return pick(rng, ["female", "male", "nonbinary"] as const);
  }
  const { female, male, nonbinary } = cfg.genderDistribution;
  const total = Math.max(1, female + male + nonbinary);
  const roll = rng() * total;
  if (roll < female) return "female";
  if (roll < female + male) return "male";
  return "nonbinary";
}

function genderLabel(g: "female" | "male" | "nonbinary", lang: "sv" | "en"): string {
  if (lang === "sv") return g === "female" ? "Kvinna" : g === "male" ? "Man" : "Icke-binär";
  return g === "female" ? "Female" : g === "male" ? "Male" : "Non-binary";
}

function testPhoneNumber(rng: () => number, country: GeneratorConfig["country"]): string {
  if (country === "US") {
    return `+1 202-555-01${String(intBetween(rng, 0, 99)).padStart(2, "0")}`;
  }
  if (country === "GB") {
    return `+44 7700 900${String(intBetween(rng, 0, 999)).padStart(3, "0")}`;
  }
  return `TEST-${country}-${String(intBetween(rng, 1, 999999)).padStart(6, "0")}`;
}

function buildRow(rng: () => number, cfg: GeneratorConfig, index: number): Row {
  const meta = COUNTRY_META[cfg.country];
  const lang = cfg.language;
  const g = pickGender(rng, cfg);
  const { first, last } = makePersonName(rng, g, cfg.language, cfg.nameStyle);
  const domain = pick(rng, RESERVED_DOMAINS);
  const city = pick(rng, meta.cities);
  const street = `${pick(rng, meta.streets)} ${intBetween(rng, 1, 148)}`;
  const postal = meta.postalFormat(intBetween(rng, 10, 9999));
  const phone = testPhoneNumber(rng, cfg.country);

  if (cfg.category === "personal") {
    const age = intBetween(rng, Math.max(0, cfg.ageMin), Math.min(110, cfg.ageMax));
    const birthYear = AGE_REFERENCE_YEAR - age;
    const month = String(intBetween(rng, 1, 12)).padStart(2, "0");
    const day = String(intBetween(rng, 1, 28)).padStart(2, "0");
    return {
      synthetic_id: `SYN-PER-${String(index + 1).padStart(5, "0")}`,
      gender: genderLabel(g, lang),
      first_name: first,
      last_name: last,
      age,
      date_of_birth: `${birthYear}-${month}-${day}`,
      country: lang === "sv" ? meta.nameSv : meta.nameEn,
      nationality: lang === "sv" ? meta.nationalitySv : meta.nationalityEn,
      language: lang === "sv" ? "Svenska" : "English",
      city,
      postal_code: postal,
      street_address: street,
      email: `${slugify(first)}.${slugify(last)}.${index + 1}@${domain}`,
      phone,
      occupation: pick(rng, OCCUPATIONS[lang]),
      marital_status: pick(rng, MARITAL_STATUS[lang]),
    };
  }

  if (cfg.category === "company") {
    const companyName = `${pick(rng, COMPANY_PREFIXES)} ${pick(rng, COMPANY_SUFFIXES)}`;
    const size = pick(rng, COMPANY_SIZES);
    const employees =
      size === "1-10"
        ? intBetween(rng, 2, 10)
        : size === "11-50"
          ? intBetween(rng, 11, 50)
          : size === "51-250"
            ? intBetween(rng, 51, 250)
            : size === "251-1000"
              ? intBetween(rng, 251, 980)
              : intBetween(rng, 1001, 4500);
    return {
      synthetic_org_id: `SYN-ORG-${intBetween(rng, 1000, 9999)}-${String(index + 1).padStart(4, "0")}`,
      company_name: companyName,
      industry: pick(rng, INDUSTRIES[lang]),
      company_size: size,
      employees,
      annual_revenue: intBetween(
        rng,
        Math.max(100000, cfg.numMin * 100),
        Math.max(5000000, cfg.numMax * 200),
      ),
      country: lang === "sv" ? meta.nameSv : meta.nameEn,
      city,
      contact_person: `${first} ${last}`,
      website: `https://${slugify(companyName)}.${domain}`,
    };
  }

  if (cfg.category === "financial") {
    return {
      transaction_id: `SYN-TXN-${String(index + 1).padStart(6, "0")}`,
      bank_account_test_id: `SYN-${cfg.country}00-TEST-${intBetween(rng, 1000, 9999)}-${intBetween(rng, 1000, 9999)}`,
      transaction_date: dateBetween(rng, cfg.dateStart, cfg.dateEnd),
      amount: Number((rng() * (cfg.numMax - cfg.numMin) + cfg.numMin).toFixed(2)),
      currency: meta.currency,
      invoice_number: `SYN-INV-2026-${String(10000 + index)}`,
      payment_status: pick(rng, PAYMENT_STATUSES),
      customer_balance: Number((rng() * 120000 - 5000).toFixed(2)),
      credit_risk_category: pick(rng, CREDIT_RISK),
    };
  }

  if (cfg.category === "ecommerce") {
    const prod = pick(rng, PRODUCTS[lang]);
    const qty = intBetween(rng, 1, 5);
    const delivery = pick(rng, DELIVERY_STATUSES);
    return {
      order_id: `SYN-ORD-${String(index + 1).padStart(5, "0")}`,
      customer_id: `SYN-CUS-${String(intBetween(rng, 1, Math.max(10, Math.floor(cfg.count / 2)))).padStart(4, "0")}`,
      customer_name: `${first} ${last}`,
      product_name: prod.name,
      product_category: prod.category,
      quantity: qty,
      order_total: prod.price * qty,
      shipping_address: `${street}, ${postal} ${city}`,
      delivery_status: delivery,
      payment_method: pick(rng, PAYMENT_METHODS),
      returned: delivery === "returned",
      cart_id: `SYN-CRT-${intBetween(rng, 10000, 99999)}`,
    };
  }

  if (cfg.category === "hr") {
    const mgr = makePersonName(
      rng,
      pick(rng, ["female", "male", "nonbinary"] as const),
      cfg.language,
      cfg.nameStyle,
    );
    return {
      employee_id: `SYN-EMP-${String(index + 1).padStart(4, "0")}`,
      full_name: `${first} ${last}`,
      department: pick(rng, DEPARTMENTS[lang]),
      job_title: pick(rng, OCCUPATIONS[lang]),
      monthly_salary: intBetween(rng, Math.max(28000, cfg.numMin), Math.max(85000, cfg.numMax)),
      employment_date: dateBetween(rng, cfg.dateStart, cfg.dateEnd),
      manager_name: `${mgr.first} ${mgr.last}`,
      org_level: pick(rng, ["IC1", "IC2", "IC3", "Lead", "Manager", "Director"]),
      employment_status: pick(rng, EMPLOYMENT_STATUS[lang]),
    };
  }

  const scenarioRow = buildScenarioRow(rng, cfg, index);
  if (scenarioRow) return scenarioRow;
  if (cfg.category !== "technical") {
    throw new Error(`No row generator is registered for category "${cfg.category}".`);
  }

  const method = pick(rng, ["GET", "POST", "PUT", "PATCH", "DELETE"] as const);
  const status = pick(rng, [200, 200, 201, 204, 400, 404, 422, 500] as const);
  const endpoint = pick(rng, [
    "/api/v1/customers",
    "/api/v1/orders",
    "/api/v1/invoices",
    "/api/v1/inventory",
    "/api/v1/events",
  ]);
  const uuid = `syn-${intBetween(rng, 1000, 9999)}-${intBetween(rng, 1000, 9999)}-${String(index + 1).padStart(4, "0")}`;
  return {
    record_uuid: uuid,
    endpoint,
    http_method: method,
    status_code: status,
    latency_ms: intBetween(rng, 12, 640),
    request_payload: JSON.stringify({ synthetic: true, traceId: uuid, locale: lang }),
    response_payload: JSON.stringify({ ok: status < 400, synthetic: true, code: status }),
    timestamp: `${dateBetween(rng, cfg.dateStart, cfg.dateEnd)}T${String(intBetween(rng, 0, 23)).padStart(2, "0")}:${String(intBetween(rng, 0, 59)).padStart(2, "0")}:00Z`,
  };
}

function buildRelationalTables(rng: () => number, cfg: GeneratorConfig): GeneratedTable[] {
  const meta = COUNTRY_META[cfg.country];
  const lang = cfg.language;
  const customerCount = Math.max(1, Math.min(5000, Math.floor(cfg.count || 1)));
  const customers: Row[] = [];
  const orders: Row[] = [];
  const transactions: Row[] = [];

  for (let i = 0; i < customerCount; i++) {
    const g = pickGender(rng, cfg);
    const { first, last } = makePersonName(rng, g, cfg.language, cfg.nameStyle);
    const city = pick(rng, meta.cities);
    const cid = `SYN-CUS-${String(i + 1).padStart(5, "0")}`;
    customers.push({
      customer_id: cid,
      full_name: `${first} ${last}`,
      email: `${slugify(first)}.${slugify(last)}.${i + 1}@${pick(rng, RESERVED_DOMAINS)}`,
      city,
      country: lang === "sv" ? meta.nameSv : meta.nameEn,
    });

    const orderCount = Math.max(1, Math.min(cfg.relational.ordersPerCustomer, 10));
    for (let o = 0; o < orderCount; o++) {
      const prod = pick(rng, PRODUCTS[lang]);
      const qty = intBetween(rng, 1, 4);
      const oid = `SYN-ORD-${String(orders.length + 1).padStart(5, "0")}`;
      const total = prod.price * qty;
      orders.push({
        order_id: oid,
        customer_id: cid,
        product_name: prod.name,
        quantity: qty,
        order_total: total,
        delivery_status: pick(rng, DELIVERY_STATUSES),
        order_date: dateBetween(rng, cfg.dateStart, cfg.dateEnd),
      });

      const txnCount = Math.max(1, Math.min(cfg.relational.transactionsPerOrder, 5));
      const splitAmount = Number((total / txnCount).toFixed(2));
      for (let tx = 0; tx < txnCount; tx++) {
        const amount =
          tx === txnCount - 1
            ? Number((total - splitAmount * (txnCount - 1)).toFixed(2))
            : splitAmount;
        transactions.push({
          transaction_id: `SYN-TXN-${String(transactions.length + 1).padStart(6, "0")}`,
          order_id: oid,
          customer_id: cid,
          amount,
          currency: meta.currency,
          payment_method: pick(rng, PAYMENT_METHODS),
          payment_status: pick(rng, PAYMENT_STATUSES),
        });
      }
    }
  }

  return [
    {
      name: "synthetic_customers",
      labelSv: "Kunder",
      labelEn: "Customers",
      columns: [
        { key: "customer_id", label: "customer_id", type: "id", required: true },
        { key: "full_name", label: "full_name", type: "string", required: true },
        { key: "email", label: "email", type: "email", required: true },
        { key: "city", label: "city", type: "string", required: true },
        { key: "country", label: "country", type: "string", required: true },
      ],
      rows: customers,
      primaryKey: ["customer_id"],
    },
    {
      name: "synthetic_orders",
      labelSv: "Ordrar (kopplade)",
      labelEn: "Orders (linked)",
      columns: [
        { key: "order_id", label: "order_id", type: "id", required: true },
        { key: "customer_id", label: "customer_id", type: "id", required: true },
        { key: "product_name", label: "product_name", type: "string", required: true },
        { key: "quantity", label: "quantity", type: "number", required: true },
        { key: "order_total", label: "order_total", type: "currency", required: true },
        { key: "delivery_status", label: "delivery_status", type: "string", required: true },
        { key: "order_date", label: "order_date", type: "date", required: true },
      ],
      rows: orders,
      primaryKey: ["order_id"],
      foreignKeys: [
        {
          column: "customer_id",
          referencedTable: "synthetic_customers",
          referencedColumn: "customer_id",
        },
      ],
    },
    {
      name: "synthetic_transactions",
      labelSv: "Transaktioner (kopplade)",
      labelEn: "Transactions (linked)",
      columns: [
        { key: "transaction_id", label: "transaction_id", type: "id", required: true },
        { key: "order_id", label: "order_id", type: "id", required: true },
        { key: "customer_id", label: "customer_id", type: "id", required: true },
        { key: "amount", label: "amount", type: "currency", required: true },
        { key: "currency", label: "currency", type: "string", required: true },
        { key: "payment_method", label: "payment_method", type: "string", required: true },
        { key: "payment_status", label: "payment_status", type: "string", required: true },
      ],
      rows: transactions,
      primaryKey: ["transaction_id"],
      foreignKeys: [
        {
          column: "order_id",
          referencedTable: "synthetic_orders",
          referencedColumn: "order_id",
        },
        {
          column: "customer_id",
          referencedTable: "synthetic_customers",
          referencedColumn: "customer_id",
        },
      ],
    },
  ];
}

export function generateDataset(
  input: GeneratorConfig,
  chaos: ChaosConfig = input.chaos ?? DEFAULT_CHAOS_CONFIG,
): GeneratedDataset {
  // Save the seed actually used by both the row generator and the anomaly injector.
  // Keep the editable input unchanged so a new random run still generates new rows.
  const seed =
    input.randomization === "deterministic"
      ? input.seed || 202601
      : 1 + Math.floor(Math.random() * 99_999_999);
  const safeCount = Math.max(1, Math.min(5000, Math.floor(input.count || 1)));
  const cfg: GeneratorConfig = {
    ...input,
    seed,
    count: safeCount,
    randomization: "deterministic",
    generatorVersion: GENERATOR_VERSION,
    configVersion: CONFIG_VERSION,
  };
  const rng = mulberry32(seed);

  const enabledFields = cfg.fields.filter((f) => f.enabled);
  const activeFields = enabledFields.length > 0 ? enabledFields : cfg.fields.slice(0, 3);

  const rawColumns = [
    ...activeFields.map((f) => ({
      key: (f.customName?.trim() || f.key).replace(/\s+/g, "_"),
      sourceKey: f.key,
      label: f.customName?.trim() || (cfg.language === "sv" ? f.labelSv : f.labelEn),
      type: f.type,
      required: f.required,
    })),
    ...cfg.customFields
      .filter((cf) => cf.name.trim().length > 0)
      .map((cf) => ({
        key: cf.name.trim().replace(/\s+/g, "_"),
        sourceKey: `__custom_${cf.id}`,
        label: cf.name.trim(),
        type: "string" as const,
        required: false,
      })),
  ];
  const usedColumnKeys = new Map<string, number>();
  const columns = rawColumns.map((column) => {
    const baseKey = column.key.replace(/[^a-zA-Z0-9_]/g, "_").replace(/^_+|_+$/g, "") || "field";
    const safeBase = /^[a-zA-Z_]/.test(baseKey) ? baseKey : `field_${baseKey}`;
    const occurrence = (usedColumnKeys.get(safeBase) ?? 0) + 1;
    usedColumnKeys.set(safeBase, occurrence);
    return { ...column, key: occurrence === 1 ? safeBase : `${safeBase}_${occurrence}` };
  });

  let duplicateRows = 0;
  const rows: Row[] = [];

  for (let i = 0; i < safeCount; i++) {
    if (i > 0 && cfg.duplicatePercentage > 0 && rng() * 100 < cfg.duplicatePercentage) {
      const prev = rows[Math.floor(rng() * rows.length)]!;
      rows.push({ ...prev });
      duplicateRows++;
      continue;
    }
    const raw = buildRow(rng, cfg, i);
    const mapped: Row = {};
    for (const col of columns) {
      if (col.sourceKey.startsWith("__custom_")) {
        const cf = cfg.customFields.find((c) => `__custom_${c.id}` === col.sourceKey);
        const vals = cf?.values.filter(Boolean) ?? [];
        mapped[col.key] = vals.length > 0 ? pick(rng, vals) : "SYN-VAL";
        continue;
      }
      const shouldNull =
        !col.required && cfg.nullPercentage > 0 && rng() * 100 < cfg.nullPercentage;
      if (shouldNull) {
        mapped[col.key] = null;
      } else {
        mapped[col.key] = raw[col.sourceKey] ?? null;
      }
    }
    rows.push(mapped);
  }

  const primaryTable: GeneratedTable = {
    name: cfg.tableName?.trim() || `synthetic_${cfg.category}`,
    labelSv: "Huvudtabell",
    labelEn: "Primary table",
    columns: columns.map(({ key, label, type, required, sourceKey }) => ({
      key,
      label,
      type,
      required,
      ...(sourceKey === "date_of_birth"
        ? {
            dateRange: {
              start: `${AGE_REFERENCE_YEAR - cfg.ageMax}-01-01`,
              end: `${AGE_REFERENCE_YEAR - cfg.ageMin}-12-31`,
            },
          }
        : {}),
    })),
    rows,
  };

  const generatedTables =
    cfg.relational.enabled && (cfg.category === "ecommerce" || cfg.category === "personal")
      ? buildRelationalTables(rng, cfg)
      : [primaryTable];
  const chaosResult = applyChaos(generatedTables, cfg, chaos);
  const tables = chaosResult.tables;
  cfg.chaos = { intensity: chaosResult.intensity, enabled: chaosResult.enabled };

  const totalRows = tables.reduce((acc, t) => acc + t.rows.length, 0);
  const pnrPattern = /\b\d{6}[-+]\d{4}\b/;
  let noRealPersonalIds = true;
  let reservedDomainsOnly = true;

  for (const t of tables) {
    for (const r of t.rows) {
      for (const [k, v] of Object.entries(r)) {
        if (typeof v !== "string") continue;
        if (pnrPattern.test(v)) noRealPersonalIds = false;
        if (k.includes("email") && v.includes("@")) {
          const dom = v.split("@")[1] ?? "";
          if (!RESERVED_DOMAINS.includes(dom as (typeof RESERVED_DOMAINS)[number])) {
            reservedDomainsOnly = false;
          }
        }
      }
    }
  }

  const validation: ValidationSummary = {
    syntheticVerified: noRealPersonalIds && reservedDomainsOnly,
    reservedDomainsOnly,
    noRealPersonalIds,
    totalRows,
    nullCells: tables.reduce(
      (total, table) =>
        total +
        table.rows.reduce(
          (rowTotal, row) => rowTotal + Object.values(row).filter((value) => value === null).length,
          0,
        ),
      0,
    ),
    duplicateRows: tables.length === 1 ? duplicateRows : 0,
    warnings: [
      ...(cfg.nullPercentage > 30 ? ["High null percentage (>30%) configured"] : []),
      ...(cfg.duplicatePercentage > 20 ? ["High duplicate rate (>20%) configured"] : []),
      ...chaosResult.outcomes
        .filter((outcome) => outcome.affected > 0)
        .map(
          (outcome) => `${outcome.affected} controlled ${outcome.anomaly} anomaly changes applied`,
        ),
    ],
  };

  return {
    id: `ds_${Date.now()}_${Math.floor(rng() * 9999)}`,
    category: cfg.category,
    generatedAt: new Date().toISOString(),
    tables,
    validation,
    integrity: inspectDataset(tables, cfg),
    chaos: {
      intensity: chaosResult.intensity,
      enabled: chaosResult.enabled,
      outcomes: chaosResult.outcomes,
    },
    config: cfg,
  };
}
