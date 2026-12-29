import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Search,
  Eye,
  UsersRound,
  ShoppingBag,
  CreditCard,
  Braces,
  Building2,
  Cloud,
  FileCheck,
  HeartPulse,
  Headset,
  IdCard,
  Radio,
  ShieldCheck,
  Truck,
  History,
  SearchX,
} from "lucide-react";
import { SampleTable } from "@/components/TemplatePreview";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { PRESET_TEMPLATES, templateSize } from "@/lib/generator/templates";
import { GENERATOR_CATEGORIES, getGeneratorCategoryLabel } from "@/lib/generator/types";
import type { GeneratorCategory, PresetTemplate } from "@/lib/generator/types";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace } from "@/lib/workspace-store";

export const Route = createFileRoute("/templates")({
  head: () => ({
    meta: [
      { title: "Templates — DataForge" },
      {
        name: "description",
        content: `${PRESET_TEMPLATES.length} ready-to-use synthetic test data templates for software QA and development.`,
      },
      { property: "og:title", content: "Templates — DataForge" },
      {
        property: "og:description",
        content: `${PRESET_TEMPLATES.length} ready-to-use synthetic test data templates for software QA and development.`,
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TemplatesPage,
});

const icons = {
  personal: UsersRound,
  company: Building2,
  financial: CreditCard,
  ecommerce: ShoppingBag,
  hr: IdCard,
  technical: Braces,
  saas: Cloud,
  logistics: Truck,
  support: Headset,
  api_events: History,
  security: ShieldCheck,
  iot: Radio,
  healthcare: HeartPulse,
  insurance: FileCheck,
};
const colors = ["text-chart-1", "text-chart-2", "text-chart-3", "text-chart-4", "text-chart-5"];
const CAT_FILTERS: Array<{ id: "all" | GeneratorCategory; sv: string; en: string }> = [
  { id: "all", sv: "Alla datatyper", en: "All data types" },
  ...GENERATOR_CATEGORIES.filter((item) =>
    PRESET_TEMPLATES.some((preset) => preset.category === item.id),
  ),
];

function TemplatesPage() {
  const { lang, t } = useAppPrefs();
  const { loadPartialConfig } = useWorkspace();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<PresetTemplate | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | GeneratorCategory>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PRESET_TEMPLATES.filter((tpl) => {
      if (category !== "all" && tpl.category !== category) return false;
      if (!q) return true;
      return (
        getGeneratorCategoryLabel(tpl.category, lang).toLowerCase().includes(q) ||
        tpl.nameSv.toLowerCase().includes(q) ||
        tpl.nameEn.toLowerCase().includes(q) ||
        tpl.descriptionSv.toLowerCase().includes(q) ||
        tpl.descriptionEn.toLowerCase().includes(q) ||
        tpl.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [query, category, lang]);

  const handleUseTemplate = (tpl: PresetTemplate) => {
    loadPartialConfig(tpl.category, tpl.config);
    void navigate({ to: "/generate" });
  };

  return (
    <div className="route-view space-y-6">
      <header>
        <h1>{t("Mallar", "Templates")}</h1>
        <p className="text-sm text-muted-foreground">
          {t(
            "Granska exempeldata och öppna en mall i generatorn för att anpassa den.",
            "Preview sample data and open a template in the generator to customize it.",
          )}
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t("Sök mallar", "Search templates")}
            placeholder={t("Sök mallar…", "Search templates…")}
            className="bg-card pl-10"
          />
        </div>
        <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
          <SelectTrigger aria-label={t("Datatyp", "Data type")} className="w-48 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CAT_FILTERS.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item[lang]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span role="status" className="ml-auto text-[13px] text-muted-foreground">
          {filtered.length} {t("av", "of")} {PRESET_TEMPLATES.length} {t("mallar", "templates")}
        </span>
      </div>
      {!filtered.length && (
        <div className="flex flex-col items-center gap-4 rounded-lg border bg-card p-10">
          <SearchX className="size-8 text-muted-foreground" />
          <h2 className="text-lg font-semibold">
            {t("Inga mallar matchar sökningen", "No matching templates")}
          </h2>
          <Button
            variant="outline"
            onClick={() => {
              setCategory("all");
              setQuery("");
            }}
          >
            {t("Rensa filter", "Clear filters")}
          </Button>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((tpl) => {
          const Icon = icons[tpl.category];
          const color = colors[PRESET_TEMPLATES.indexOf(tpl) % colors.length];
          const { rows, tables } = templateSize(tpl);
          return (
            <article
              key={tpl.id}
              className="flex min-w-0 flex-col rounded-lg border bg-card p-5 transition-colors hover:border-muted-foreground/50"
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <span
                  className={`grid size-10 place-items-center rounded-lg bg-current/10 ${color}`}
                >
                  <Icon className="size-5" />
                </span>
                <span className="text-xs text-muted-foreground">
                  {rows} {t("rader", "rows")} · {tables}{" "}
                  {tables === 1 ? t("tabell", "table") : t("tabeller", "tables")}
                </span>
              </div>
              <h2 className="text-[17px] font-semibold">{t(tpl.nameSv, tpl.nameEn)}</h2>
              <p className="mt-1.5 mb-6 flex-1 text-[13px] leading-relaxed text-muted-foreground">
                {t(tpl.descriptionSv, tpl.descriptionEn)}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-1 border-t pt-4">
                <Button
                  variant="ghost"
                  size="sm"
                  className="px-1 text-muted-foreground"
                  onClick={() => setPreview(tpl)}
                >
                  <Eye />
                  {t("Granska", "Preview")}
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleUseTemplate(tpl)}>
                  {t("Använd mall", "Use template")} <ArrowRight />
                </Button>
              </div>
            </article>
          );
        })}
      </div>
      <Dialog
        open={!!preview}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
      >
        <DialogContent className="max-w-5xl grid-cols-[minmax(0,1fr)] p-3 sm:p-6">
          {preview && (
            <>
              <DialogHeader className="p-2 pr-7 text-left">
                <DialogTitle>{t(preview.nameSv, preview.nameEn)}</DialogTitle>
                <DialogDescription>
                  {t(preview.descriptionSv, preview.descriptionEn)}
                </DialogDescription>
              </DialogHeader>
              <SampleTable key={preview.id} preset={preview} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
