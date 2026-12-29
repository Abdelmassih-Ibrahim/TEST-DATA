import { useState } from "react";
import { Download, GitBranch, Play, Zap } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generateDataset } from "@/lib/generator/engine";
import { useWorkspace } from "@/lib/workspace-store";

export default function AutomationCenter({ language }: { language: "sv" | "en" }) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  const { config, readOnly, addLocalDataset } = useWorkspace();
  const [batchSize, setBatchSize] = useState("3");
  const [rowsPerDataset, setRowsPerDataset] = useState(String(config.count));
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(0);
  const runBatch = () => {
    const total = Number(batchSize);
    const rows = Number(rowsPerDataset);
    if (
      !Number.isInteger(total) ||
      total < 1 ||
      total > 20 ||
      !Number.isInteger(rows) ||
      rows < 1 ||
      rows > 5000
    ) {
      toast.error(
        t("Välj 1–20 dataset och 1–5 000 rader.", "Choose 1–20 datasets and 1–5,000 rows."),
      );
      return;
    }
    setRunning(true);
    setCompleted(0);
    window.setTimeout(() => {
      for (let index = 0; index < total; index += 1) {
        const generated = generateDataset({
          ...config,
          count: rows,
          randomization: "deterministic",
          seed: ((config.seed - 1 + index) % 99999999) + 1,
        });
        const recordCount = generated.tables.reduce((sum, table) => sum + table.rows.length, 0);
        if (
          !addLocalDataset({
            id: `batch_${generated.id}`,
            name: `Batch ${index + 1} · ${config.tableName}`,
            category: config.category,
            record_count: recordCount,
            format: "preview",
            config: generated.config,
            created_at: generated.generatedAt,
            chaos: generated.chaos,
          })
        ) {
          setRunning(false);
          return;
        }
        setCompleted(index + 1);
      }
      setRunning(false);
      toast.success(t(`${total} dataset skapade.`, `${total} datasets generated.`));
    }, 0);
  };
  const downloadWorkflow = () => {
    const yaml = `name: DataForge QA fixture\non:\n  workflow_dispatch:\n  push:\n    branches: [main]\njobs:\n  generate-fixtures:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - name: Generate DataForge fixtures\n        run: npm run build\n      - name: Run tests\n        run: npm test -- --run\n`;
    const url = URL.createObjectURL(new Blob([yaml], { type: "text/yaml;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "dataforge-qa.yml";
    anchor.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Zap className="h-4 w-4 text-primary" />
            {t("Batchgenerering", "Batch generation")}
          </CardTitle>
          <CardDescription>
            {t(
              "Skapa flera seedade dataset från samma konfiguration.",
              "Create multiple seeded datasets from the same configuration.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="batch-size">{t("Antal dataset", "Dataset count")}</Label>
              <Input
                id="batch-size"
                type="number"
                min="1"
                max="20"
                value={batchSize}
                onChange={(event) => setBatchSize(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="batch-rows">{t("Rader per dataset", "Rows per dataset")}</Label>
              <Input
                id="batch-rows"
                type="number"
                min="1"
                max="5000"
                value={rowsPerDataset}
                onChange={(event) => setRowsPerDataset(event.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={runBatch} disabled={running || readOnly}>
              <Play className="mr-1.5 h-4 w-4" />
              {running
                ? t(`Genererar ${completed}...`, `Generating ${completed}...`)
                : t("Kör batch", "Run batch")}
            </Button>
            {completed > 0 && (
              <Badge variant="secondary">
                {completed} {t("klara", "completed")}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {t(
              "Varje dataset får ett deterministiskt seed och sparas i lokal historik.",
              "Each dataset receives a deterministic seed and is saved to local history.",
            )}
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GitBranch className="h-4 w-4 text-primary" />
            {t("CI/CD-underlag", "CI/CD material")}
          </CardTitle>
          <CardDescription>
            {t(
              "Ladda ner en GitHub Actions-workflow för bygg och test.",
              "Download a GitHub Actions workflow for build and test.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <pre className="overflow-x-auto rounded-md bg-surface-subtle p-3 text-xs">{`name: DataForge QA fixture\non: workflow_dispatch\njobs: build-and-test`}</pre>
          <Button variant="outline" onClick={downloadWorkflow}>
            <Download className="mr-1.5 h-4 w-4" />
            {t("Ladda ner workflow", "Download workflow")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
