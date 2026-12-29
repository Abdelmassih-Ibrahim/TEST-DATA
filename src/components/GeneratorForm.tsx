import { useState, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GENERATOR_CATEGORIES } from "@/lib/generator/types";
import type {
  CountryCode,
  DataComplexity,
  GeneratorCategory,
  GeneratorConfig,
  GenderMode,
  RandomizationLevel,
} from "@/lib/generator/types";
import { useAppPrefs } from "@/lib/i18n";

const COUNTRIES: Array<{ code: CountryCode; label: string }> = [
  { code: "SE", label: "Sverige (SE)" },
  { code: "NO", label: "Norge (NO)" },
  { code: "DK", label: "Danmark (DK)" },
  { code: "FI", label: "Finland (FI)" },
  { code: "DE", label: "Tyskland (DE)" },
  { code: "GB", label: "Storbritannien (GB)" },
  { code: "US", label: "USA (US)" },
];

interface Props {
  children: ReactNode;
  config: GeneratorConfig;
  onChange: (next: GeneratorConfig | ((prev: GeneratorConfig) => GeneratorConfig)) => void;
  onCategoryChange: (cat: GeneratorCategory) => void;
}

export function GeneratorForm({ config, onChange, onCategoryChange, children }: Props) {
  const { lang, t } = useAppPrefs();
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldVals, setNewFieldVals] = useState("");

  const clampInt = (raw: string, min: number, max: number, fallback: number) => {
    const n = Number.parseInt(raw, 10);
    if (Number.isNaN(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };

  const addCustomField = () => {
    const name = newFieldName.trim();
    if (!name) return;
    const values = newFieldVals
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    onChange((prev) => ({
      ...prev,
      customFields: [...prev.customFields, { id: `cf_${Date.now()}`, name, values }],
    }));
    setNewFieldName("");
    setNewFieldVals("");
  };
  const supportsPersonNames = ["personal", "company", "ecommerce", "hr", "support"].includes(
    config.category,
  );

  return (
    <Card>
      <CardContent className="space-y-5 p-4 sm:p-5">
        <div className="space-y-3">
          <Label htmlFor="generator-category" className="step-heading">
            <span>1</span> {t("Datatyp", "Data type")}
          </Label>
          <Select
            value={config.category}
            onValueChange={(value) => onCategoryChange(value as GeneratorCategory)}
          >
            <SelectTrigger id="generator-category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GENERATOR_CATEGORIES.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {lang === "sv" ? category.sv : category.en}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Tabs defaultValue="basic" className="border-t pt-5">
          <h2 className="step-heading mb-3">
            <span>2</span>
            {t("Inställningar", "Settings")}
          </h2>
          <TabsList className="grid w-full grid-cols-3 [&_button]:px-1 [&_button]:text-[13px]">
            <TabsTrigger value="basic">{t("Allmänt", "Basics")}</TabsTrigger>
            <TabsTrigger value="fields">{t("Fält", "Fields")}</TabsTrigger>
            <TabsTrigger value="advanced">{t("Avancerat", "Advanced")}</TabsTrigger>
          </TabsList>
          <TabsContent value="basic" className="space-y-3 pt-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="gen-count">
                  {config.relational.enabled
                    ? t("Antal kunder", "Customers")
                    : t("Antal rader", "Rows")}
                </Label>
                <Input
                  id="gen-count"
                  type="number"
                  min={1}
                  max={5000}
                  value={config.count || ""}
                  placeholder="1–5 000"
                  onChange={(e) => onChange((p) => ({ ...p, count: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="gen-table">
                  {config.relational.enabled
                    ? t("Datasetnamn", "Dataset name")
                    : t("Tabellnamn", "Table name")}
                </Label>
                <Input
                  id="gen-table"
                  value={config.tableName}
                  onChange={(e) => onChange((p) => ({ ...p, tableName: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="gen-country">{t("Land", "Country")}</Label>
                <Select
                  value={config.country}
                  onValueChange={(v) => onChange((p) => ({ ...p, country: v as CountryCode }))}
                >
                  <SelectTrigger id="gen-country">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTRIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="gen-language">{t("Dataspråk", "Data language")}</Label>
                <Select
                  value={config.language}
                  onValueChange={(v) => onChange((p) => ({ ...p, language: v as "sv" | "en" }))}
                >
                  <SelectTrigger id="gen-language">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sv">Svenska</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {supportsPersonNames && (
              <div className="space-y-1">
                <Label htmlFor="gen-nameStyle">{t("Namnstil", "Name style")}</Label>
                <Select
                  value={config.nameStyle}
                  onValueChange={(value) =>
                    onChange((p) => ({
                      ...p,
                      nameStyle: value === "fruit-flower" ? "fruit-flower" : "standard",
                    }))
                  }
                >
                  <SelectTrigger id="gen-nameStyle">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="standard">{t("Fiktiva namn", "Fictional names")}</SelectItem>
                    <SelectItem value="fruit-flower">
                      {t("Frukt och blommor", "Fruit and flowers")}
                    </SelectItem>
                  </SelectContent>
                </Select>
                {config.nameStyle === "fruit-flower" && (
                  <p className="text-xs text-muted-foreground">
                    {t(
                      "Exempel på syntetiskt namn är Äpple Tulpan.",
                      "An example of a synthetic name is Apple Tulip.",
                    )}
                  </p>
                )}
              </div>
            )}

            {(config.category === "ecommerce" || config.category === "personal") && (
              <div className="space-y-2 rounded-md border border-border bg-surface-subtle p-3">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="rel-switch">
                    {t(
                      "Koppla kunder, order och betalningar",
                      "Link customers, orders and payments",
                    )}
                  </Label>
                  <Switch
                    id="rel-switch"
                    checked={config.relational.enabled}
                    onCheckedChange={(checked) =>
                      onChange((p) => ({ ...p, relational: { ...p.relational, enabled: checked } }))
                    }
                  />
                </div>
                {config.relational.enabled && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="space-y-1">
                      <Label className="text-xs">{t("Ordrar / kund", "Orders / customer")}</Label>
                      <Input
                        type="number"
                        min={1}
                        max={10}
                        value={config.relational.ordersPerCustomer}
                        onChange={(e) =>
                          onChange((p) => ({
                            ...p,
                            relational: {
                              ...p.relational,
                              ordersPerCustomer: clampInt(e.target.value, 1, 10, 2),
                            },
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">
                        {t("Transaktioner / order", "Txns / order")}
                      </Label>
                      <Input
                        type="number"
                        min={1}
                        max={5}
                        value={config.relational.transactionsPerOrder}
                        onChange={(e) =>
                          onChange((p) => ({
                            ...p,
                            relational: {
                              ...p.relational,
                              transactionsPerOrder: clampInt(e.target.value, 1, 5, 1),
                            },
                          }))
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="advanced" className="space-y-3 pt-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{t("Datakomplexitet", "Data complexity")}</Label>
                <Select
                  value={config.complexity}
                  onValueChange={(value) => {
                    const complexity = value as DataComplexity;
                    onChange((p) => ({
                      ...p,
                      complexity,
                      fields: p.fields.map((field) => ({
                        ...field,
                        enabled: complexity === "basic" ? field.required : true,
                      })),
                      relational:
                        complexity === "enterprise" &&
                        (p.category === "personal" || p.category === "ecommerce")
                          ? { ...p.relational, enabled: true }
                          : p.relational,
                    }));
                  }}
                >
                  <SelectTrigger aria-label={t("Datakomplexitet", "Data complexity")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="basic">
                      {t("Basic — endast obligatoriska fält", "Basic — required fields only")}
                    </SelectItem>
                    <SelectItem value="standard">
                      {t("Standard — alla fält", "Standard — all fields")}
                    </SelectItem>
                    <SelectItem value="enterprise">
                      {t("Enterprise — fält och relationer", "Enterprise — fields and relations")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="gen-genderMode">{t("Könsfördelning", "Gender mode")}</Label>
                <Select
                  value={config.genderMode}
                  onValueChange={(v) => onChange((p) => ({ ...p, genderMode: v as GenderMode }))}
                >
                  <SelectTrigger id="gen-genderMode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="custom">{t("Anpassad (%)", "Custom (%)")}</SelectItem>
                    <SelectItem value="random">{t("Slumpad", "Random")}</SelectItem>
                    <SelectItem value="female">{t("Endast kvinna", "Female only")}</SelectItem>
                    <SelectItem value="male">{t("Endast man", "Male only")}</SelectItem>
                    <SelectItem value="nonbinary">
                      {t("Endast icke-binär", "Non-binary only")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="gen-randomization">{t("Slumpningsläge", "Randomization")}</Label>
                <Select
                  value={config.randomization}
                  onValueChange={(v) =>
                    onChange((p) => ({ ...p, randomization: v as RandomizationLevel }))
                  }
                >
                  <SelectTrigger id="gen-randomization">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="balanced">{t("Balanserad", "Balanced")}</SelectItem>
                    <SelectItem value="deterministic">
                      {t("Deterministisk (seed)", "Deterministic (seed)")}
                    </SelectItem>
                    <SelectItem value="high">{t("Hög variation", "High variation")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {config.genderMode === "custom" && (
              <div className="grid grid-cols-3 gap-2">
                {(["female", "male", "nonbinary"] as const).map((g) => (
                  <div key={g} className="space-y-1">
                    <Label className="text-xs">
                      {g === "female"
                        ? t("Kvinna %", "Female %")
                        : g === "male"
                          ? t("Man %", "Male %")
                          : t("Icke-binär %", "Non-binary %")}
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={config.genderDistribution[g]}
                      onChange={(e) =>
                        onChange((p) => ({
                          ...p,
                          genderDistribution: {
                            ...p.genderDistribution,
                            [g]: clampInt(e.target.value, 0, 100, 0),
                          },
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="gen-ageMin" className="text-xs">
                  {t("Min ålder", "Min age")}
                </Label>
                <Input
                  id="gen-ageMin"
                  type="number"
                  min={0}
                  max={100}
                  value={config.ageMin}
                  onChange={(e) =>
                    onChange((p) => ({ ...p, ageMin: clampInt(e.target.value, 0, 100, 18) }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="gen-ageMax" className="text-xs">
                  {t("Max ålder", "Max age")}
                </Label>
                <Input
                  id="gen-ageMax"
                  type="number"
                  min={0}
                  max={110}
                  value={config.ageMax}
                  onChange={(e) =>
                    onChange((p) => ({ ...p, ageMax: clampInt(e.target.value, 0, 110, 70) }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="gen-nullPercentage" className="text-xs">
                  NULL %
                </Label>
                <Input
                  id="gen-nullPercentage"
                  type="number"
                  min={0}
                  max={80}
                  disabled={config.relational.enabled}
                  value={config.nullPercentage}
                  onChange={(e) =>
                    onChange((p) => ({ ...p, nullPercentage: clampInt(e.target.value, 0, 80, 0) }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="gen-duplicatePercentage" className="text-xs">
                  {t("Dubblett %", "Duplicate %")}
                </Label>
                <Input
                  id="gen-duplicatePercentage"
                  type="number"
                  min={0}
                  max={50}
                  disabled={config.relational.enabled}
                  value={config.duplicatePercentage}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      duplicatePercentage: clampInt(e.target.value, 0, 50, 0),
                    }))
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="gen-dateStart" className="text-xs">
                  {t("Startdatum", "Start date")}
                </Label>
                <Input
                  id="gen-dateStart"
                  type="date"
                  value={config.dateStart}
                  onChange={(e) => onChange((p) => ({ ...p, dateStart: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="gen-dateEnd" className="text-xs">
                  {t("Slutdatum", "End date")}
                </Label>
                <Input
                  id="gen-dateEnd"
                  type="date"
                  value={config.dateEnd}
                  onChange={(e) => onChange((p) => ({ ...p, dateEnd: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="gen-numMin" className="text-xs">
                  {t("Min belopp", "Min number")}
                </Label>
                <Input
                  id="gen-numMin"
                  type="number"
                  value={config.numMin}
                  onChange={(e) =>
                    onChange((p) => ({ ...p, numMin: clampInt(e.target.value, 0, 10000000, 0) }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="gen-numMax" className="text-xs">
                  {t("Max belopp", "Max number")}
                </Label>
                <Input
                  id="gen-numMax"
                  type="number"
                  value={config.numMax}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      numMax: clampInt(e.target.value, 1, 10000000, 50000),
                    }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Seed</Label>
                <Input
                  type="number"
                  aria-label="Seed"
                  min={1}
                  max={99999999}
                  value={config.seed || ""}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      seed: Number(e.target.value),
                      randomization: "deterministic",
                    }))
                  }
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="fields" className="space-y-3 pt-3">
            {config.relational.enabled ? (
              <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
                {t(
                  "Kopplade tabeller har fasta fält. Stäng av kopplingen under Allmänt för att ändra fälten.",
                  "Linked tables have fixed fields. Turn off linking in Basics to edit fields.",
                )}
              </p>
            ) : (
              <>
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {config.fields.map((field, idx) => (
                    <div
                      key={field.key}
                      className="flex items-center gap-2 rounded border border-border px-2.5 py-1.5"
                    >
                      <Checkbox
                        aria-label={t(`Visa fältet ${field.key}`, `Include field ${field.key}`)}
                        checked={field.enabled}
                        onCheckedChange={(checked) =>
                          onChange((p) => ({
                            ...p,
                            fields: p.fields.map((f, i) =>
                              i === idx ? { ...f, enabled: checked === true } : f,
                            ),
                          }))
                        }
                      />
                      <Input
                        aria-label={t(
                          `Kolumnnamn för ${field.key}`,
                          `Column name for ${field.key}`,
                        )}
                        value={field.customName ?? field.key}
                        onChange={(e) =>
                          onChange((p) => ({
                            ...p,
                            fields: p.fields.map((f, i) =>
                              i === idx ? { ...f, customName: e.target.value } : f,
                            ),
                          }))
                        }
                        className="h-7 font-mono text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 shrink-0 px-1.5 text-[10px]"
                        aria-label={t(
                          `Ändra obligatorisk status för ${field.key}`,
                          `Change required status for ${field.key}`,
                        )}
                        title={t(
                          "Avgör om fältet kan innehålla NULL",
                          "Controls whether this field can contain NULL",
                        )}
                        onClick={() =>
                          onChange((p) => ({
                            ...p,
                            fields: p.fields.map((f, i) =>
                              i === idx ? { ...f, required: !f.required } : f,
                            ),
                          }))
                        }
                      >
                        {field.required ? t("Krävs", "Required") : t("Valfritt", "Optional")}
                      </Button>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {field.type}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 border-t border-border pt-3">
                  <Label className="text-xs">{t("Egna fält", "Custom fields")}</Label>
                  {config.customFields.map((cf) => (
                    <div
                      key={cf.id}
                      className="flex items-center justify-between gap-2 rounded bg-surface-subtle px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate font-mono">
                        {cf.name}: {cf.values.join(", ") || "SYN-VAL"}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        aria-label={t(`Ta bort fältet ${cf.name}`, `Remove field ${cf.name}`)}
                        onClick={() =>
                          onChange((p) => ({
                            ...p,
                            customFields: p.customFields.filter((x) => x.id !== cf.id),
                          }))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                  <div className="grid gap-2">
                    <Input
                      placeholder={t("Fältnamn", "Field name")}
                      value={newFieldName}
                      onChange={(e) => setNewFieldName(e.target.value)}
                    />
                    <Input
                      placeholder={t("Värden (komma)", "Values (comma)")}
                      value={newFieldVals}
                      onChange={(e) => setNewFieldVals(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!newFieldName.trim()}
                      onClick={addCustomField}
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      {t("Lägg till", "Add")}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>
        {children}
      </CardContent>
    </Card>
  );
}
