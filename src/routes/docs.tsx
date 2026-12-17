import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppPrefs } from "@/lib/i18n";

export const Route = createFileRoute("/docs")({
  head: () => ({
    meta: [
      { title: "Documentation — DataForge" },
      {
        name: "description",
        content:
          "Privacy, GDPR-conscious usage guidelines, synthetic ID guarantees, and export format reference.",
      },
      { property: "og:title", content: "Documentation — DataForge" },
      {
        property: "og:description",
        content:
          "Privacy, GDPR-conscious usage guidelines, synthetic ID guarantees, and export format reference.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DocsPage,
});

function DocsPage() {
  const { t } = useAppPrefs();

  return (
    <div className="route-view space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {t("Dokumentation & Integritet", "Documentation & Privacy")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t(
            "Så garanterar DataForge att all testdata förblir 100 % syntetisk.",
            "How DataForge ensures all test data remains 100% synthetic.",
          )}
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-success" />
          <CardTitle className="font-display text-base">
            {t("Integritets- och GDPR-vägledning", "Privacy & GDPR Guidance")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            {t(
              "DataForge genererar enbart fiktiva poster utifrån inbyggda namn- och produktlistor. Inga riktiga personnummer, bankkonton eller aktiva e-postadresser används.",
              "DataForge generates purely fictional records from built-in pools. No real national IDs, bank accounts, or live email addresses are ever used.",
            )}
          </p>
          <p>
            {t(
              "Alla genererade e-postadresser använder RFC 2606-reserverade domäner (.example, .test) och alla identifierare bär prefixet SYN-. Observera att syntetisk data inte automatiskt ersätter er egen GDPR-bedömning i varje användningsfall.",
              "All generated emails use RFC 2606 reserved domains (.example, .test) and all IDs carry the SYN- prefix. Note that synthetic data does not automatically guarantee GDPR compliance in every possible use case.",
            )}
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base">
              {t("Stödda exportformat", "Supported export formats")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm text-muted-foreground">
            <div>
              <strong className="text-foreground">CSV</strong> —{" "}
              {t("Kommaseparerad med RFC 4180-escaping", "Comma-separated with RFC 4180 escaping")}
            </div>
            <div>
              <strong className="text-foreground">JSON & API JSON</strong> —{" "}
              {t(
                "Rå array eller med synthetic-metadata",
                "Raw array or wrapped with synthetic metadata",
              )}
            </div>
            <div>
              <strong className="text-foreground">XML</strong> —{" "}
              {t(
                'UTF-8 XML-dokument med synthetic="true"',
                'UTF-8 XML document with synthetic="true"',
              )}
            </div>
            <div>
              <strong className="text-foreground">SQL</strong> —{" "}
              {t(
                "Körbar fil för SQL Server, PostgreSQL, MySQL eller SQLite; skapar tabellen och lägger in raderna",
                "Runnable file for SQL Server, PostgreSQL, MySQL, or SQLite; creates the table and inserts rows",
              )}
            </div>
            <div>
              <strong className="text-foreground">XLSX</strong> —{" "}
              {t(
                "Excel-arbetsbok med stöd för flera relationella blad",
                "Excel workbook supporting multi-sheet relational tables",
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base">
              {t("Deterministisk seed & CI/CD", "Deterministic seeds & CI/CD")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              {t(
                "Välj läget Deterministisk och ange en numerisk seed för att få exakt samma syntetiska rader vid varje testkörning i Playwright, Vitest eller staging.",
                "Select Deterministic mode and supply a numeric seed to produce identical synthetic rows across every test run in Playwright, Vitest, or staging.",
              )}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
