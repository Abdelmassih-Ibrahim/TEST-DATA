import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

const CAT_FILTERS: Array<{ id: "all" | GeneratorCategory; sv: string; en: string }> = [
  { id: "all", sv: "Alla", en: "All" },
  ...GENERATOR_CATEGORIES,
];

function TemplatesPage() {
  const { lang, t } = useAppPrefs();
  const { loadPartialConfig } = useWorkspace();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | GeneratorCategory>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PRESET_TEMPLATES.filter((tpl) => {
      if (category !== "all" && tpl.category !== category) return false;
      if (!q) return true;
      return (
        tpl.nameSv.toLowerCase().includes(q) ||
        tpl.nameEn.toLowerCase().includes(q) ||
        tpl.descriptionSv.toLowerCase().includes(q) ||
        tpl.descriptionEn.toLowerCase().includes(q) ||
        tpl.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  const handleUseTemplate = (tpl: PresetTemplate) => {
    loadPartialConfig(tpl.category, tpl.config);
    void navigate({ to: "/generate" });
  };

  return (
    <div className="route-view space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {t("Förkonfigurerade mallar", "Preset Templates")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t(
            `${PRESET_TEMPLATES.length} färdiga scenarier för QA, staging och systemtest.`,
            `${PRESET_TEMPLATES.length} ready-to-use scenarios for QA, staging, and system testing.`,
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CAT_FILTERS.map((f) => (
            <Button
              key={f.id}
              size="sm"
              variant={category === f.id ? "default" : "outline"}
              onClick={() => setCategory(f.id)}
            >
              {lang === "sv" ? f.sv : f.en}
            </Button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Sök mall...", "Search templates...")}
            className="pl-8"
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((tpl) => (
          <Card key={tpl.id} className="flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary">{getGeneratorCategoryLabel(tpl.category, lang)}</Badge>
                <span className="font-mono text-xs text-muted-foreground">
                  {templateSize(tpl).rows} {t("rader", "rows")}
                </span>
              </div>
              <CardTitle className="pt-2 font-display text-base">
                {lang === "sv" ? tpl.nameSv : tpl.nameEn}
              </CardTitle>
              <CardDescription>
                {lang === "sv" ? tpl.descriptionSv : tpl.descriptionEn}
              </CardDescription>
            </CardHeader>
            <CardContent className="pb-3">
              <div className="flex flex-wrap gap-1.5">
                {tpl.tags.map((tag) => (
                  <Badge key={tag} variant="outline" className="text-[11px]">
                    {tag}
                  </Badge>
                ))}
              </div>
            </CardContent>
            <CardFooter>
              <Button className="w-full" variant="outline" onClick={() => handleUseTemplate(tpl)}>
                {t("Använd mall", "Use template")}
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
