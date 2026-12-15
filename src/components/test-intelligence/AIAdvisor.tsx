import { AlertTriangle, CheckCircle2, Lightbulb, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { TestCase } from "@/lib/test-intelligence/core";
import type { GeneratedDataset } from "@/lib/generator/types";

interface Props {
  language: "sv" | "en";
  dataset: GeneratedDataset | null;
  testCases: TestCase[];
}

export default function AIAdvisor({ language, dataset, testCases }: Props) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  const missingDataset = !dataset;
  const missingCases = testCases.length === 0;
  const suggestions = [
    missingDataset
      ? t(
          "Generera ett syntetiskt dataset innan du analyserar datakvalitet.",
          "Generate a synthetic dataset before analyzing data quality.",
        )
      : t(
          "Kontrollera datakvalitet och identifiera avvikande rader.",
          "Check data quality and identify anomalous rows.",
        ),
    missingCases
      ? t(
          "Skapa avvikande, gräns- och negativa testfall.",
          "Create edge, boundary and negative test cases.",
        )
      : t(
          `${testCases.length} testfall finns. Kontrollera täckning mot viktiga fält.`,
          `${testCases.length} test cases exist. Check coverage against important fields.`,
        ),
    dataset
      ? t(
          "Skapa ett körningspaket för att bevara testdata, seed och bevis.",
          "Create a run package to preserve test data, seed and evidence.",
        )
      : t(
          "Jämför resultaten först när ett dataset och testfall är på plats.",
          "Compare results after a dataset and test cases are in place.",
        ),
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lightbulb className="h-4 w-4 text-primary" />
            {t("AI-assistentens rekommendationer", "AI assistant recommendations")}
          </CardTitle>
          <CardDescription>
            {t(
              "Lokala, transparanta förslag baserade på ditt aktuella dataset och testfall.",
              "Local, transparent suggestions based on your current dataset and test cases.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {suggestions.map((suggestion, index) => (
            <div
              key={suggestion}
              className="flex items-start gap-2 rounded-md border border-border p-3 text-sm"
            >
              {index === 0 && missingDataset ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
              )}
              <span>{suggestion}</span>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-success" />
            {t("Säkerhet & kontroll", "Safety & control")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Badge variant="outline">{t("Inga data skickas", "No data sent")}</Badge>
          <p className="text-sm text-muted-foreground">
            {t(
              "Förslagen är vägledande och ersätter inte mänsklig granskning eller ett slutligt releasebeslut.",
              "Suggestions are guidance and do not replace human review or a final release decision.",
            )}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
