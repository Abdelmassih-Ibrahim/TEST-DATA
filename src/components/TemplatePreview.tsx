import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  CreditCard,
  Database,
  RefreshCw,
  ShoppingBag,
  Table2,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createDefaultConfig } from "@/lib/generator/defaults";
import { generateDataset } from "@/lib/generator/engine";
import { PRESET_TEMPLATES, templateSize } from "@/lib/generator/templates";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace } from "@/lib/workspace-store";

const featured = [
  {
    id: "se-customer-db",
    icon: UsersRound,
    color: "text-chart-1",
    sv: "Svensk kunddatabas",
    en: "Swedish customers",
    table: 0,
    fields: ["synthetic_id", "first_name", "last_name", "email", "city", "age"],
  },
  {
    id: "ecommerce-sandbox",
    icon: ShoppingBag,
    color: "text-chart-2",
    sv: "E-handel",
    en: "E-commerce",
    table: 1,
    fields: ["order_id", "customer_id", "product_name", "quantity", "order_total", "order_date"],
  },
  {
    id: "banking-transactions",
    icon: CreditCard,
    color: "text-chart-3",
    sv: "Banktransaktioner",
    en: "Bank transactions",
    table: 0,
    fields: ["transaction_id", "transaction_date", "amount", "currency", "payment_status"],
  },
].flatMap((item) => {
  const preset = PRESET_TEMPLATES.find((preset) => preset.id === item.id);
  return preset ? [{ ...item, preset }] : [];
});

export function TemplatePreview() {
  const { lang, t } = useAppPrefs();
  const { loadPartialConfig } = useWorkspace();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(featured[0]);
  const [seed, setSeed] = useState(202601);
  const preview = useMemo(() => {
    if (!selected) return;
    const { category, config } = selected.preset;
    const settings = {
      ...createDefaultConfig(category),
      ...config,
      randomization: "deterministic" as const,
      seed,
    };
    const table = generateDataset(settings).tables[selected.table];
    return table && { table, settings };
  }, [selected, seed]);

  if (!selected || !preview) return null;
  const { table, settings } = preview;
  const name = selected[lang];
  return (
    <section aria-labelledby="template-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="template-heading" className="text-xl font-semibold tracking-tight">
          {t("Utforska mallar", "Explore templates")}
        </h2>
        <Link
          to="/templates"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
        >
          {t("Alla mallar", "All templates")} <ArrowRight className="size-4" />
        </Link>
      </div>
      <div className="grid gap-2 sm:grid-cols-3 sm:gap-4">
        {featured.map((item) => {
          const { icon: Icon, color, preset } = item;
          const { rows, tables } = templateSize(preset);
          const active = selected.id === item.id;
          return (
            <button
              key={item.id}
              aria-pressed={active}
              aria-controls="sample-data"
              onClick={() => setSelected(item)}
              className={`template-choice group relative flex min-w-0 items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors sm:flex-col sm:items-start sm:py-5 xl:flex-row xl:items-center xl:gap-4 xl:px-5 ${active ? "border-primary/75 bg-primary/[.045]" : "border-border bg-card hover:border-muted-foreground/60"}`}
            >
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-lg bg-current/10 xl:size-11 ${color}`}
              >
                <Icon className="size-[21px]" strokeWidth={1.8} />
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold tracking-tight">{item[lang]}</span>
                <span className="mt-1 flex items-center gap-2 text-[13px] text-muted-foreground">
                  {rows} {t("rader", "rows")} <span aria-hidden>·</span> {tables}{" "}
                  {tables === 1 ? t("tabell", "table") : t("tabeller", "tables")}
                </span>
              </span>
              <span
                className={`ml-auto grid size-[17px] shrink-0 place-items-center rounded-full border sm:absolute sm:top-4 sm:right-4 xl:static ${active ? "border-signal bg-signal text-signal-foreground" : "border-input group-hover:border-muted-foreground"}`}
              >
                {active && <Check className="size-3" strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>
      <div id="sample-data" className="overflow-hidden rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
          <h3 className="flex items-center gap-2.5 font-sans text-[15px] font-semibold tracking-tight">
            <Table2 className="size-[17px] text-muted-foreground" />
            {t("Förhandsvisning", "Preview")}
            <span className="rounded-md border bg-muted/50 px-2 py-0.5 font-mono text-[11px] font-normal text-muted-foreground">
              {t("Exempeldata", "Sample data")}
            </span>
          </h3>
          <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-between">
            <Button
              size="sm"
              variant="ghost"
              className="text-[13px] font-medium text-muted-foreground"
              onClick={() => setSeed((prev) => prev + 1)}
            >
              <RefreshCw className="size-4" />
              {t("Nytt exempel", "New sample")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-[13px]"
              onClick={() => {
                loadPartialConfig(settings.category, settings);
                void navigate({ to: "/generate" });
              }}
            >
              {t("Använd mall", "Use template")} <ArrowRight />
            </Button>
          </div>
        </div>
        <Table aria-label={name}>
          <TableHeader>
            <TableRow className="border-t">
              {selected.fields.map((field) => (
                <TableHead
                  key={field}
                  className="h-10 bg-surface-subtle px-5 text-xs font-normal normal-case tracking-normal"
                >
                  {field}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.rows.slice(0, 5).map((row, i) => (
              <TableRow key={i}>
                {selected.fields.map((field, j) => (
                  <TableCell
                    key={field}
                    className={`h-11 whitespace-nowrap px-5 ${j === 0 ? "font-mono text-xs text-chart-2" : field === "email" ? "text-muted-foreground" : ""}`}
                  >
                    {row[field] == null ? (
                      <span className="font-mono text-xs text-warning">NULL</span>
                    ) : (
                      String(row[field])
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div
          className="flex items-center gap-2 border-t px-5 py-3 text-xs text-muted-foreground"
          aria-live="polite"
        >
          <Database className="size-3.5" />
          {name} ·{" "}
          {t(`Visar 5 av ${table.rows.length} rader`, `Showing 5 of ${table.rows.length} rows`)}
          <span className="ml-auto hidden font-mono sm:inline">Seed {seed}</span>
        </div>
      </div>
    </section>
  );
}
