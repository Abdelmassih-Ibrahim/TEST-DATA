import { createDefaultConfig } from "./defaults";
import type { DataLanguage, GeneratorConfig } from "./types";

export interface ScenarioEntity {
  tableName: string;
  label: string;
  purpose: string;
  fields: string[];
}

export interface ScenarioRelationship {
  source: string;
  target: string;
  sourceField: string;
  targetField: string;
  cardinality: "one-to-many";
}

export interface ScenarioTestCandidate {
  title: string;
  description: string;
  preconditions: string;
  steps: string[];
  expectedResults: string;
}

export interface ScenarioForgeModel {
  prompt: string;
  config: GeneratorConfig;
  entities: ScenarioEntity[];
  relationships: ScenarioRelationship[];
  requirements: string[];
  expectedConditions: string[];
  edgeCases: string[];
  limitations: string[];
  candidates: ScenarioTestCandidate[];
}

function requestedCount(prompt: string, noun: RegExp, fallback: number): number {
  const match = prompt.match(new RegExp(`\\b(\\d{1,2})\\s+${noun.source}`, "i"));
  if (!match) return fallback;
  return Math.max(1, Math.min(20, Number.parseInt(match[1]!, 10)));
}

export function forgeBusinessScenario(
  input: string,
  language: DataLanguage,
): ScenarioForgeModel | null {
  const prompt = input.trim().replace(/\s+/g, " ");
  if (!prompt) return null;

  const sv = language === "sv";
  const customerCount = requestedCount(prompt, /(?:customers?|kunder?)/, 1);
  const orderCount =
    requestedCount(prompt, /(?:orders?|purchases?|ordrar?|köp)/, 0) ||
    (/(another|one more|ytterligare|ännu ett|en till).{0,30}(purchase|order|köp|order)/i.test(
      prompt,
    )
      ? 2
      : 1);
  const config = createDefaultConfig("ecommerce");
  config.count = customerCount;
  config.relational = {
    enabled: true,
    ordersPerCustomer: Math.max(1, Math.min(10, orderCount)),
    transactionsPerOrder: 1,
  };

  const limitations: string[] = [];
  if (
    !/(customer|customers|kund|kunder|order|orders|purchase|purchases|köp|product|products|produkt)/i.test(
      prompt,
    )
  ) {
    limitations.push(
      sv
        ? "Den första versionen använder e-handelsmodellen. Prompten matchade inte tydligt en kund-, order- eller produktresa; granska entiteterna innan generering."
        : "The first version uses the e-commerce model. The prompt did not clearly match a customer, order or product journey; review the entities before generating.",
    );
  }
  if (/(refund|återbetal|refundera)/i.test(prompt)) {
    limitations.push(
      sv
        ? "Återbetalningar, inklusive delåterbetalningar, är inte separata händelser i den nuvarande motorn. Betalningstransaktionerna delar i stället orderns totalsumma."
        : "Refunds, including partial refunds, are not separate events in the current engine. Payment transactions instead split the order total.",
    );
  }
  if (/(cancel|cancell|avbryt|avbeställ)/i.test(prompt)) {
    limitations.push(
      sv
        ? "Avbokningsflöden modelleras inte som egna orderhändelser i den nuvarande motorn."
        : "Cancellation flows are not modeled as distinct order events by the current engine.",
    );
  }
  if (/(products?|produkter?)/i.test(prompt)) {
    limitations.push(
      sv
        ? "Produkter är fält på orderraden, inte separata produktposter. Antal och produktval slumpas inom motorns intervall."
        : "Products are fields on an order row, not separate product records. Quantity and product choice are randomized within engine limits.",
    );
  }
  if (
    /(partial|delvis|partiell)/i.test(prompt) &&
    !limitations.some((item) => /refund|återbetal/i.test(item))
  ) {
    limitations.push(
      sv
        ? "Delvisa tillstånd representeras inte som fristående händelser i den nuvarande modellen."
        : "Partial states are not represented as standalone events in the current model.",
    );
  }

  const entities: ScenarioEntity[] = [
    {
      tableName: "synthetic_customers",
      label: sv ? "Kunder" : "Customers",
      purpose: sv
        ? "En syntetisk kundpost per konfigurerad kund."
        : "One synthetic customer row per configured customer.",
      fields: ["customer_id", "full_name", "email", "city", "country"],
    },
    {
      tableName: "synthetic_orders",
      label: sv ? "Ordrar" : "Orders",
      purpose: sv
        ? "Orderhändelser med produkt, kvantitet, totalsumma och leveransstatus."
        : "Order events with product, quantity, total and delivery status.",
      fields: [
        "order_id",
        "customer_id",
        "product_name",
        "quantity",
        "order_total",
        "delivery_status",
        "order_date",
      ],
    },
    {
      tableName: "synthetic_transactions",
      label: sv ? "Transaktioner" : "Transactions",
      purpose: sv
        ? "Betalningsrader som länkar tillbaka till både order och kund."
        : "Payment rows that link back to both the order and customer.",
      fields: [
        "transaction_id",
        "order_id",
        "customer_id",
        "amount",
        "currency",
        "payment_method",
        "payment_status",
      ],
    },
  ];

  const relationships: ScenarioRelationship[] = [
    {
      source: "synthetic_orders",
      target: "synthetic_customers",
      sourceField: "customer_id",
      targetField: "customer_id",
      cardinality: "one-to-many",
    },
    {
      source: "synthetic_transactions",
      target: "synthetic_orders",
      sourceField: "order_id",
      targetField: "order_id",
      cardinality: "one-to-many",
    },
    {
      source: "synthetic_transactions",
      target: "synthetic_customers",
      sourceField: "customer_id",
      targetField: "customer_id",
      cardinality: "one-to-many",
    },
  ];

  const requirements = [
    sv
      ? `${customerCount} kund${customerCount === 1 ? "" : "er"} genereras.`
      : `${customerCount} customer${customerCount === 1 ? "" : "s"} will be generated.`,
    sv
      ? `${config.relational.ordersPerCustomer} order per kund konfigureras.`
      : `${config.relational.ordersPerCustomer} order${config.relational.ordersPerCustomer === 1 ? "" : "s"} per customer will be configured.`,
    sv
      ? "Varje order ska ha en syntetisk kundnyckel."
      : "Each order must carry a synthetic customer key.",
    sv
      ? "Varje transaktion ska referera till en befintlig order och kund."
      : "Each transaction must reference an existing order and customer.",
  ];

  const expectedConditions = [
    sv
      ? "Primärnycklarna är unika i respektive tabell."
      : "Primary keys are unique within each table.",
    sv
      ? "Alla främmande nycklar pekar på befintliga poster."
      : "All foreign keys resolve to existing records.",
    sv
      ? "Kundens order och betalningssummor kan granskas i separata tabeller."
      : "Customer orders and payment amounts can be inspected across separate tables.",
    sv
      ? "E-postadresser använder reserverade testdomäner."
      : "Email addresses use reserved test domains.",
  ];

  const edgeCases = [
    sv ? "Order utan kundreferens." : "Order with a missing customer reference.",
    sv ? "Två ordrar med samma order-ID." : "Two orders with the same order ID.",
    sv ? "Transaktion som pekar på en saknad order." : "Transaction referencing a missing order.",
    sv
      ? "Tomma obligatoriska värden eller ogiltiga format."
      : "Missing required values or invalid formats.",
  ];

  if (/(refund|återbetal|refundera)/i.test(prompt)) {
    edgeCases.unshift(
      sv
        ? "Återbetalning större än betalt belopp (kräver egen refund-modell)."
        : "Refund greater than the captured amount (requires a dedicated refund model).",
    );
  }
  if (/(cancel|cancell|avbryt|avbeställ)/i.test(prompt)) {
    edgeCases.unshift(
      sv
        ? "Avbokning efter betalning (kräver orderhändelser som motorn inte skapar ännu)."
        : "Cancellation after payment (requires order events the engine does not yet create).",
    );
  }

  const candidates: ScenarioTestCandidate[] = [
    {
      title: sv
        ? "Kundens ordrar har giltiga relationer"
        : "Customer orders resolve to valid records",
      description: sv
        ? "Verifiera att orderraderna är kopplade till den avsedda kunden."
        : "Verify that generated order rows link to the intended customer.",
      preconditions: sv
        ? "Ett relationellt e-handelsdataset har genererats."
        : "A relational e-commerce dataset has been generated.",
      steps: [
        sv ? "Öppna Data Universe." : "Open Data Universe.",
        sv ? "Inspektera synthetic_orders.customer_id." : "Inspect synthetic_orders.customer_id.",
        sv ? "Kör referensintegritetskontrollen." : "Run the referential integrity check.",
      ],
      expectedResults: sv
        ? "Varje orderkundnyckel finns i synthetic_customers och kontrollen visar noll föräldralösa referenser."
        : "Every order customer key exists in synthetic_customers and the check reports zero orphan references.",
    },
    {
      title: sv
        ? "Transaktioner pekar på order och kund"
        : "Transactions resolve to orders and customers",
      description: sv
        ? "Verifiera båda främmande nycklarna för varje betalningsrad."
        : "Verify both foreign keys for every payment row.",
      preconditions: sv
        ? "Ett dataset med kunder, ordrar och transaktioner finns."
        : "A dataset with customers, orders and transactions is available.",
      steps: [
        sv
          ? "Välj synthetic_transactions i Data Universe."
          : "Select synthetic_transactions in Data Universe.",
        sv
          ? "Granska relationerna för order_id och customer_id."
          : "Inspect the order_id and customer_id relationships.",
        sv ? "Verifiera referens- och nyckelkontrollerna." : "Verify the reference and key checks.",
      ],
      expectedResults: sv
        ? "Varje transaktion har en unik transaktionsnyckel och refererar till befintlig order och kund."
        : "Each transaction has a unique transaction key and references an existing order and customer.",
    },
    {
      title: sv ? "Ogiltig orderreferens flaggas" : "Invalid order reference is detected",
      description: sv
        ? "Kontrollera att kvalitetsgrinden upptäcker en avsiktligt bruten relation."
        : "Confirm the quality gate detects an intentionally broken relationship.",
      preconditions: sv
        ? "Chaos Engine har injicerat en bruten främmande nyckel."
        : "Chaos Engine has injected a broken foreign key.",
      steps: [
        sv
          ? "Generera med Brutna relationer aktiverat."
          : "Generate with Broken relationships enabled.",
        sv
          ? "Öppna Data Universe och relationen till synthetic_orders."
          : "Open Data Universe and the relationship to synthetic_orders.",
        sv ? "Granska antalet föräldralösa referenser." : "Review the orphan reference count.",
      ],
      expectedResults: sv
        ? "Relationen markeras som underkänd och minst en föräldralös referens redovisas."
        : "The relationship is marked as failed and at least one orphan reference is reported.",
    },
  ];

  return {
    prompt,
    config,
    entities,
    relationships,
    requirements,
    expectedConditions,
    edgeCases,
    limitations,
    candidates,
  };
}
