import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWorkspace } from "@/lib/workspace-store";
import { loadBugReports } from "@/lib/test-intelligence/workflows";

type QAState = {
  activePlanId?: string;
  cases?: Array<{
    id: string;
    planId: string;
    title: string;
    priority: string;
    status?: string;
    requirementIds?: string[];
  }>;
  requirements?: Array<{ id: string; title: string }>;
  runs?: Array<{
    planId: string;
    status: string;
    createdAt: string;
    results: Array<{ caseId: string; status: string }>;
  }>;
};
type Transition = { from: string; to: string };

export default function QAReadinessTools({ language }: { language: "sv" | "en" }) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  const { activeProject } = useWorkspace();
  const [importance, setImportance] = useState("3");
  const [changeRisk, setChangeRisk] = useState("3");
  const [complexity, setComplexity] = useState("3");
  const [from, setFrom] = useState("Draft");
  const [to, setTo] = useState("Pending");
  const [transitions, setTransitions] = useState<Transition[]>([]);
  const [qa, setQa] = useState<QAState | null>(null);
  const [openBugs, setOpenBugs] = useState(0);

  useEffect(() => {
    const refresh = () => {
      try {
        setQa(
          JSON.parse(
            window.localStorage.getItem(
              `dataforge:qa:${activeProject.id}:${activeProject.environment}`,
            ) ?? "null",
          ) as QAState | null,
        );
      } catch {
        setQa(null);
      }
      try {
        setOpenBugs(
          loadBugReports().filter(
            (bug) =>
              bug.status === "open" || bug.status === "in_progress" || bug.status === "retest",
          ).length,
        );
      } catch {
        setOpenBugs(0);
      }
    };
    refresh();
    window.addEventListener("dataforge:qa-updated", refresh);
    window.addEventListener("dataforge:bugs-updated", refresh);
    return () => {
      window.removeEventListener("dataforge:qa-updated", refresh);
      window.removeEventListener("dataforge:bugs-updated", refresh);
    };
  }, [activeProject.id, activeProject.environment]);

  const cases = (qa?.cases ?? []).filter(
    (item) =>
      item.planId === qa?.activePlanId && item.status !== "deprecated" && item.status !== "draft",
  );
  const recentResults = useMemo(() => {
    const results = new Map<string, string>();
    for (const run of [...(qa?.runs ?? [])]
      .filter((item) => item.planId === qa?.activePlanId && item.status === "completed")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      for (const result of run.results)
        if (!results.has(result.caseId)) results.set(result.caseId, result.status);
    }
    return results;
  }, [qa]);
  const requirements = qa?.requirements ?? [];
  const uncovered = requirements.filter(
    (requirement) => !cases.some((item) => item.requirementIds?.includes(requirement.id)),
  );
  const passed = cases.filter((item) => recentResults.get(item.id) === "passed").length;
  const failed = cases.filter((item) => recentResults.get(item.id) === "failed").length;
  const blocked = cases.filter((item) => recentResults.get(item.id) === "blocked").length;
  const notRun = cases.filter((item) => !recentResults.has(item.id)).length;
  const criticalNotPassed = cases.filter(
    (item) =>
      ["critical", "high"].includes(item.priority) && recentResults.get(item.id) !== "passed",
  ).length;
  const criteria = [
    {
      label: t("Testfall finns", "Test cases exist"),
      ok: cases.length > 0,
      detail: String(cases.length),
    },
    {
      label: t(
        "Alla aktiva testfall har godkänt senaste resultat",
        "All active cases passed their latest result",
      ),
      ok: cases.length > 0 && passed === cases.length,
      detail: `${passed}/${cases.length}`,
    },
    {
      label: t(
        "Inga kritiska/höga testfall misslyckade eller okörda",
        "No critical/high cases failed or unrun",
      ),
      ok: criticalNotPassed === 0,
      detail: String(criticalNotPassed),
    },
    {
      label: t("Inga blockerade eller okörda fall", "No blocked or unrun cases"),
      ok: blocked === 0 && notRun === 0,
      detail: `${blocked} ${t("blockerade", "blocked")}, ${notRun} ${t("okörda", "not run")}`,
    },
    {
      label: t("Alla krav har testfall", "All requirements have test cases"),
      ok: requirements.length > 0 && uncovered.length === 0,
      detail: `${uncovered.length} ${t("otäckta", "uncovered")}`,
    },
    { label: t("Inga öppna buggar", "No open bugs"), ok: openBugs === 0, detail: String(openBugs) },
  ];
  const readiness = Math.round((criteria.filter((item) => item.ok).length / criteria.length) * 100);
  const riskScore = Number(importance) * Number(changeRisk) * Number(complexity);
  const riskLevel =
    riskScore >= 60 ? "critical" : riskScore >= 30 ? "high" : riskScore >= 12 ? "medium" : "low";

  return (
    <Tabs defaultValue="readiness" className="space-y-4">
      <TabsList className="flex-wrap">
        <TabsTrigger value="readiness">
          {t("Är vi redo för release?", "Are we ready for release?")}
        </TabsTrigger>
        <TabsTrigger value="risk">{t("Riskbaserad testning", "Risk-based testing")}</TabsTrigger>
        <TabsTrigger value="states">{t("Statusövergångar", "Status transitions")}</TabsTrigger>
      </TabsList>
      <TabsContent value="readiness">
        <Card>
          <CardHeader>
            <CardTitle>{t("Releaseberedskap", "Release readiness")}</CardTitle>
            <CardDescription>
              {t(
                "Beräknas från sparade krav, körningsresultat och buggrapporter för aktivt projekt och miljö.",
                "Calculated from saved requirements, run results and bug reports for the active project and environment.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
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
                <span className="font-mono text-xs text-muted-foreground">{criterion.detail}</span>
              </div>
            ))}
            <div className="flex items-center justify-between rounded-lg bg-surface-subtle p-4">
              <span className="flex items-center gap-2 font-medium">
                <ShieldCheck className="h-5 w-5 text-primary" />
                {t("Releasepoäng", "Release readiness score")}
              </span>
              <span className="font-display text-2xl font-semibold">{readiness}%</span>
            </div>
            {uncovered.length > 0 && (
              <div className="text-xs text-muted-foreground">
                {t("Otäckta krav", "Uncovered requirements")}:{" "}
                {uncovered.map((item) => `${item.id} ${item.title}`).join(" · ")}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {t(
                `Senaste resultat: ${passed} godkända, ${failed} misslyckade, ${blocked} blockerade, ${notRun} ej körda.`,
                `Latest results: ${passed} passed, ${failed} failed, ${blocked} blocked, ${notRun} not run.`,
              )}
            </p>
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="risk">
        <Card>
          <CardHeader>
            <CardTitle>
              {t("Risk-Based Testing Assistant", "Risk-Based Testing Assistant")}
            </CardTitle>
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
            <CardTitle>{t("State Transition Testing", "State Transition Testing")}</CardTitle>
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
