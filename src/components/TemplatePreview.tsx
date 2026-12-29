import type { PresetTemplate } from "@/lib/generator/types";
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
import { ColumnScrollButtons, ColumnViewport } from "@/components/ColumnScroll";
import { useColumnScroll } from "@/hooks/use-column-scroll";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createDefaultConfig } from "@/lib/generator/defaults";
import { generateDataset } from "@/lib/generator/engine";
import { PRESET_TEMPLATES, templateSize } from "@/lib/generator/templates";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace } from "@/lib/workspace-store";

const featured = [
  {
    id: "se-customer-db",
    short: { sv: "Kunder", en: "Customers" },
    icon: UsersRound,
    color: "text-chart-1",
    sv: "Svensk kunddatabas",
    en: "Swedish customers",
    table: 0,
    fields: ["synthetic_id", "first_name", "last_name", "email", "city", "age"],
  },
  {
    id: "ecommerce-sandbox",
    short: { sv: "E-handel", en: "Shop" },
    icon: ShoppingBag,
    color: "text-chart-2",
    sv: "E-handel",
    en: "E-commerce",
    table: 1,
    fields: ["order_id", "customer_id", "product_name", "quantity", "order_total", "order_date"],
  },
  {
    id: "banking-transactions",
    short: { sv: "Bank", en: "Banking" },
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
  const [selected, setSelected] = useState(featured[0]);
  if (!selected) return null;
  return (
    <section aria-labelledby="template-heading" className="space-y-3 sm:space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="template-heading" className="text-xl sm:text-[22px] font-semibold tracking-tight">
          {t("Utforska mallar", "Explore templates")}
        </h2>
        <Link
          to="/templates"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-sidebar-accent-foreground hover:underline underline-offset-4"
        >
          {t("Alla mallar", "All templates")} <ArrowRight className="size-4" />
        </Link>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="grid grid-cols-3 divide-x border-b bg-surface-subtle">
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
                className={cn(
                  "template-choice relative flex min-w-0 flex-col items-center justify-center gap-1.5 px-1 py-3 transition-colors focus-visible:-outline-offset-2 sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-4 sm:text-left xl:px-5",
                  active ? "bg-sidebar-accent" : "hover:bg-accent/70",
                )}
              >
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-lg sm:size-10 sm:bg-current/10",
                    color,
                  )}
                >
                  <Icon className="size-5 sm:size-[21px]" strokeWidth={1.85} />
                </span>
                <span className="min-w-0">
                  <span className="hidden text-[15px] font-semibold tracking-tight sm:block">
                    {item[lang]}
                  </span>
                  <span className="block text-[13px] font-semibold sm:hidden">
                    {item.short[lang]}
                  </span>
                  <span className="mt-1 hidden items-center gap-1.5 text-[13px] text-muted-foreground sm:flex">
                    {rows} {t("rader", "rows")} <span aria-hidden>·</span> {tables}{" "}
                    {tables === 1 ? t("tabell", "table") : t("tabeller", "tables")}
                  </span>
                </span>
                {active && (
                  <span className="ml-auto hidden size-[18px] shrink-0 place-items-center rounded-full bg-signal text-signal-foreground xl:grid">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <SampleTable
          key={selected.id}
          preset={selected.preset}
          initialTable={selected.table}
          columns={selected.fields}
        />
      </div>
    </section>
  );
}

export function SampleTable({
  preset,
  initialTable = 0,
  columns,
}: {
  preset: PresetTemplate;
  initialTable?: number;
  columns?: string[];
}) {
  const { t } = useAppPrefs();
  const { loadPartialConfig } = useWorkspace();
  const navigate = useNavigate();
  const [seed, setSeed] = useState(preset.config.seed ?? 202601);
  const [index, setIndex] = useState(initialTable);
  const { tables, config: settings } = useMemo(
    () =>
      generateDataset({
        ...createDefaultConfig(preset.category),
        ...preset.config,
        randomization: "deterministic",
        seed,
      }),
    [preset, seed],
  );
  const table = tables[index]!;
  const scroll = useColumnScroll(index);
  const fields = columns
    ? columns.flatMap((key) => table.columns.filter((col) => col.key === key))
    : table.columns;
  const rows = table.rows.slice(0, 5);
  const name =
    tables.length > 1 ? t(table.labelSv, table.labelEn) : t(preset.nameSv, preset.nameEn);
  return (
    <div
      id="sample-data"
      className={cn("min-w-0 overflow-hidden bg-card", !columns && "rounded-lg border")}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-5">
        <h3 className="hidden items-center gap-2.5 font-sans text-[15px] font-semibold tracking-tight sm:flex">
          <Table2 className="size-[17px] text-muted-foreground" />
          {t("Förhandsvisning", "Preview")}
        </h3>
        <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full max-sm:justify-between sm:gap-2">
          <ColumnScrollButtons scroll={scroll} />
          <Button
            size="sm"
            variant="ghost"
            aria-label={t("Nytt exempel", "New sample")}
            title={t("Nytt exempel", "New sample")}
            className="group font-medium text-muted-foreground max-sm:size-10 max-sm:px-0"
            onClick={() => setSeed((prev) => prev + 1)}
          >
            <RefreshCw className="size-4 motion-safe:transition-transform motion-safe:group-hover:rotate-90" />
            <span className="hidden md:inline">{t("Nytt exempel", "New sample")}</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="max-sm:h-10 max-sm:px-2"
            onClick={() => {
              loadPartialConfig(settings.category, settings);
              void navigate({ to: "/generate" });
            }}
          >
            {t("Använd mall", "Use template")} <ArrowRight />
          </Button>
        </div>
      </div>
      {tables.length > 1 && !columns && (
        <div className="flex flex-wrap gap-2 px-4 pb-4">
          {tables.map((item, i) => (
            <Button
              key={item.name}
              size="sm"
              variant={i === index ? "secondary" : "ghost"}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              {t(item.labelSv, item.labelEn)} ({item.rows.length})
            </Button>
          ))}
        </div>
      )}
      <ColumnViewport scroll={scroll} label={t("Exempeldata", "Sample data")}>
        <table className="w-full text-sm" aria-label={name}>
          <TableHeader>
            <TableRow className="border-t">
              {fields.map(({ key, type }) => (
                <TableHead
                  scope="col"
                  key={key}
                  className={cn(
                    "h-10 whitespace-nowrap bg-muted px-3 text-xs normal-case tracking-normal sm:px-5",
                    (type === "currency" || type === "number") && "text-right",
                  )}
                >
                  {key}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, i) => (
              <TableRow key={i} className="even:bg-surface-subtle/45 hover:bg-accent/70">
                {fields.map(({ key, type }) => (
                  <TableCell
                    key={key}
                    className={cn(
                      "h-11 whitespace-nowrap px-3 sm:px-5",
                      type === "id" && "font-mono text-[13px] text-chart-2",
                      type === "email" && "text-muted-foreground",
                      (type === "currency" || type === "number") && "text-right tabular-nums",
                    )}
                  >
                    {row[key] == null ? (
                      <span className="rounded bg-warning/10 px-1 font-mono text-xs text-warning">
                        NULL
                      </span>
                    ) : (
                      String(row[key])
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </table>
      </ColumnViewport>
      <div
        className="flex items-center gap-2 border-t px-3 sm:px-5 py-3 text-xs text-muted-foreground"
        aria-live="polite"
      >
        <Database className="size-3.5" />
        {name} ·{" "}
        {t(
          `Visar ${rows.length} av ${table.rows.length} rader`,
          `Showing ${rows.length} of ${table.rows.length} rows`,
        )}
        <span className="ml-auto hidden font-mono sm:inline">Seed {seed}</span>
      </div>
    </div>
  );
}
