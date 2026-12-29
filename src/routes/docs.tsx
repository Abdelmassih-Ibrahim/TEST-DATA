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
        content: "Learn how DataForge generates test data, repeats a run and exports tables.",
      },
      { property: "og:title", content: "Documentation — DataForge" },
      {
        property: "og:description",
        content: "Learn how DataForge generates test data, repeats a run and exports tables.",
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
            "Så skapar du fiktiva testdata, upprepar en körning och exporterar tabeller.",
            "Learn how to generate fictional test data, repeat a run and export tables.",
          )}
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-success" />
          <CardTitle className="font-display text-base">
            {t("Kontrollera dina testdata", "Check your test data")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            {t(
              "DataForge skapar fiktiva poster från bland annat inbyggda namn- och produktlistor. Ett skapat namn kan av en slump matcha en verklig person.",
              "DataForge creates fictional records using built-in lists of names and products. A generated name can match a real person by chance.",
            )}
          </p>
          <p>
            {t(
              "Generatorn använder adresser som slutar på .example eller .test. Använd fiktiva värden även när du fyller i egna uppgifter. Granska tabellen innan du delar den.",
              "The generator uses email addresses ending in .example or .test. Use fictional values when adding your own data. Review the table before sharing it.",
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
                "Körbar fil för SQL Server, PostgreSQL, MySQL eller SQLite som skapar tabellen och lägger in raderna",
                "Runnable file for SQL Server, PostgreSQL, MySQL, or SQLite that creates the table and inserts rows",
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
              {t("Upprepa en körning", "Repeat a run")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              {t(
                "Öppna en körning i Mina dataset. Nya poster sparar startvärdet (seed) och inställningarna för testfel. Med samma inställningar och generatorversion kan du skapa samma rader igen. Äldre poster kan sakna startvärdet.",
                "Open a run in My Datasets. New entries store the seed and error settings. Use the same settings and generator version to recreate the rows. Older entries may lack the seed.",
              )}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
