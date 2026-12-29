import { useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PlanSummary } from "@/lib/test-intelligence/plan-summary";
import AutomationCenter from "./AutomationCenter";

type Transition = { from: string; to: string };

export default function QAReadinessTools({
  language,
  summary,
  onManage,
}: {
  language: "sv" | "en";
  summary: PlanSummary;
  onManage: () => void;
}) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  const [importance, setImportance] = useState("3");
  const [changeRisk, setChangeRisk] = useState("3");
  const [complexity, setComplexity] = useState("3");
  const [from, setFrom] = useState("Draft");
  const [to, setTo] = useState("Pending");
  const [transitions, setTransitions] = useState<Transition[]>([]);
  const {
    total,
    passed,
    failed,
    blocked,
    notRun,
    openBugs,
    missingBugs,
    criticalNotPassed,
    uncovered,
    requirements,
    hasResults,
    running,
  } = summary;
  const criteria = [
    {
      label: t("Testfall finns", "Test cases exist"),
      ok: total > 0,
      detail: String(total),
    },
    {
      label: t(
        "Senaste resultatet är godkänt för alla aktiva testfall",
        "All active cases passed their latest result",
      ),
      ok: total > 0 && passed === total,
      detail: `${passed}/${total}`,
    },
    {
      label: t(
        "Inga kritiska/höga testfall misslyckade eller okörda",
        "No critical/high cases failed or unrun",
      ),
      ok: total > 0 && criticalNotPassed === 0,
      detail: String(criticalNotPassed),
    },
    {
      label: t("Inga blockerade eller okörda fall", "No blocked or unrun cases"),
      ok: total > 0 && blocked === 0 && notRun === 0,
      detail: `${blocked} ${t("blockerade", "blocked")}, ${notRun} ${t("okörda", "not run")}`,
    },
    {
      label: t("Alla krav har testfall", "All requirements have test cases"),
      ok: requirements.length > 0 && uncovered.length === 0,
      detail: `${uncovered.length} ${t("otäckta", "uncovered")}`,
    },
    {
      label: t("Inga öppna eller saknade kopplade felrapporter", "No open or missing linked bugs"),
      ok: openBugs === 0 && missingBugs === 0,
      detail: String(openBugs + missingBugs),
    },
    {
      label: t("Inga pågående körningar", "No runs in progress"),
      ok: !running,
      detail: running ? t("Pågår", "Running") : "—",
    },
  ];
  const fulfilled = criteria.filter((item) => item.ok).length;
  const riskScore = Number(importance) * Number(changeRisk) * Number(complexity);
  const riskLevel =
    riskScore >= 60 ? "critical" : riskScore >= 30 ? "high" : riskScore >= 12 ? "medium" : "low";

  return (
    <Tabs defaultValue="readiness" className="space-y-4">
      <TabsList className="flex w-full flex-wrap [&_button]:text-[13px]">
        <TabsTrigger value="readiness">{t("Releasekontroll", "Release checks")}</TabsTrigger>
        <TabsTrigger value="risk">{t("Riskanalys", "Risk analysis")}</TabsTrigger>
        <TabsTrigger value="states">{t("Statusbyten", "State transitions")}</TabsTrigger>
        <TabsTrigger value="automation">{t("Automation", "Automation")}</TabsTrigger>
      </TabsList>
      <TabsContent value="automation">
        <AutomationCenter language={language} />
      </TabsContent>
      <TabsContent value="readiness">
        <Card>
          <CardHeader>
            <CardTitle>{t("Releaseberedskap", "Release readiness")}</CardTitle>
            <CardDescription>
              {t(
                "Senaste avslutade resultat per aktivt testfall, krav och kopplade felrapporter i den valda testplanen.",
                "Latest completed result for each active test case, requirements and linked bugs in the selected plan.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!hasResults ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm">
                <p>
                  {total
                    ? t("Det saknas avslutade testresultat.", "No completed results yet.")
                    : t(
                        "Lägg till testfall i en testplan för att bedöma en release.",
                        "Add cases to a test plan before reviewing a release.",
                      )}
                </p>
                <Button onClick={onManage} size="sm">
                  {t("Hantera tester", "Manage tests")} <ArrowRight />
                </Button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-subtle p-4">
                  <span className="flex items-center gap-2 font-medium">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    {t("Uppfyllda kriterier", "Criteria met")}
                  </span>
                  <span className="font-display text-2xl font-semibold">
                    {fulfilled} / {criteria.length}
                  </span>
                </div>
                {criteria.map((criterion) => (
                  <div
                    key={criterion.label}
                    className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"
                  >
                    <span className="flex items-center gap-2">
                      {criterion.ok ? (
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-warning" />
                      )}
                      {criterion.label}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {criterion.detail}
                    </span>
                  </div>
                ))}
                {uncovered.length > 0 && (
                  <div className="text-xs text-muted-foreground">
                    {t("Otäckta krav", "Uncovered requirements")}:{" "}
                    {uncovered.map((item) => `${item.id} ${item.title}`).join(" · ")}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  {t(
                    `Godkända ${passed} · Misslyckade ${failed} · Blockerade ${blocked} · Ej körda ${notRun}`,
                    `Latest results: ${passed} passed, ${failed} failed, ${blocked} blocked, ${notRun} not run.`,
                  )}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="risk">
        <Card>
          <CardHeader>
            <CardTitle>{t("Riskbaserad testning", "Risk-based testing")}</CardTitle>
            <CardDescription>
              {t(
                "Prioritera testning utifrån affärsvikt, förändringsrisk och komplexitet.",
                "Prioritize testing by business impact, change risk and complexity.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ["importance", t("Affärsvikt", "Business impact"), importance, setImportance],
                ["change", t("Förändringsrisk", "Change risk"), changeRisk, setChangeRisk],
                ["complexity", t("Komplexitet", "Complexity"), complexity, setComplexity],
              ].map(([id, label, value, setter]) => (
                <div key={id as string} className="space-y-1">
                  <Label htmlFor={id as string}>{label as string} (1–5)</Label>
                  <Input
                    id={id as string}
                    type="number"
                    min="1"
                    max="5"
                    value={value as string}
                    onChange={(event) =>
                      (setter as (value: string) => void)(
                        String(Math.min(5, Math.max(1, Number(event.target.value) || 1))),
                      )
                    }
                  />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-surface-subtle p-4">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <span className="text-sm">
                {t("Riskpoäng", "Risk score")}: <strong>{riskScore}</strong>
              </span>
              <Badge
                variant={
                  riskLevel === "critical" || riskLevel === "high" ? "destructive" : "secondary"
                }
              >
                {riskLevel}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="states">
        <Card>
          <CardHeader>
            <CardTitle>{t("Testa statusbyten", "State transition testing")}</CardTitle>
            <CardDescription>
              {t(
                "Dokumentera tillåtna och otillåtna statusövergångar som testscenarier.",
                "Document valid and invalid state transitions as test scenarios.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto]">
              <Input
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                aria-label={t("Från-status", "From state")}
              />
              <ArrowRight className="hidden self-center sm:block" />
              <Input
                value={to}
                onChange={(event) => setTo(event.target.value)}
                aria-label={t("Till-status", "To state")}
              />
              <Button
                onClick={() => {
                  if (from.trim() && to.trim())
                    setTransitions([{ from: from.trim(), to: to.trim() }, ...transitions]);
                }}
              >
                {t("Lägg till", "Add")}
              </Button>
            </div>
            {transitions.length ? (
              <div className="space-y-2">
                {transitions.map((item, index) => (
                  <div
                    key={`${item.from}-${item.to}-${index}`}
                    className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                  >
                    <span className="font-mono">
                      {item.from} → {item.to}
                    </span>
                    <Badge variant="outline">{t("Scenariokandidat", "Scenario candidate")}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                {t("Lägg till en övergång för att börja.", "Add a transition to begin.")}
              </p>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
