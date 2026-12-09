import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, FileCheck2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type ManagedCase = {
  id: string;
  title: string;
  priority: "low" | "medium" | "high" | "critical";
  status: "untested" | "passed" | "failed" | "blocked";
};
type Transition = { from: string; to: string; valid: boolean };

export default function QAReadinessTools({
  language,
  cases,
}: {
  language: "sv" | "en";
  cases: ManagedCase[];
}) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  const [importance, setImportance] = useState("3");
  const [changeRisk, setChangeRisk] = useState("3");
  const [complexity, setComplexity] = useState("3");
  const [from, setFrom] = useState("Draft");
  const [to, setTo] = useState("Pending");
  const [transitions, setTransitions] = useState<Transition[]>([]);
  const [requirements, setRequirements] = useState<
    Array<{ id: string; title: string; caseId: string }>
  >([]);
  const [requirementTitle, setRequirementTitle] = useState("");
  const [evidence, setEvidence] = useState<string[]>([]);
  const riskScore = Number(importance) * Number(changeRisk) * Number(complexity);
  const riskLevel =
    riskScore >= 60 ? "critical" : riskScore >= 30 ? "high" : riskScore >= 12 ? "medium" : "low";
  const readiness = useMemo(() => {
    const total = cases.length;
    const passed = cases.filter((testCase) => testCase.status === "passed").length;
    const criticalFailures = cases.filter(
      (testCase) =>
        (testCase.priority === "critical" || testCase.priority === "high") &&
        testCase.status !== "passed",
    ).length;
    return {
      total,
      passed,
      criticalFailures,
      score: total === 0 ? 0 : Math.round((passed / total) * 100),
    };
  }, [cases]);
  const addTransition = () => {
    if (!from.trim() || !to.trim()) return;
    setTransitions([{ from: from.trim(), to: to.trim(), valid: true }, ...transitions]);
  };
  const addRequirement = () => {
    if (!requirementTitle.trim() || cases.length === 0) return;
    setRequirements([
      ...requirements,
      {
        id: `REQ-${requirements.length + 1}`,
        title: requirementTitle.trim(),
        caseId: cases[requirements.length % cases.length].id,
      },
    ]);
    setRequirementTitle("");
  };
  const addEvidence = () =>
    setEvidence([
      ...evidence,
      `${t("Testunderlag", "Test evidence")} ${evidence.length + 1} · ${new Date().toLocaleString()}`,
    ]);

  return (
    <Tabs defaultValue="risk" className="space-y-4">
      <TabsList className="flex-wrap">
        <TabsTrigger value="risk">{t("Riskbaserad testning", "Risk-based testing")}</TabsTrigger>
        <TabsTrigger value="states">{t("State transitions", "State transitions")}</TabsTrigger>
        <TabsTrigger value="readiness">{t("Release readiness", "Release readiness")}</TabsTrigger>
        <TabsTrigger value="traceability">{t("Spårbarhet", "Traceability")}</TabsTrigger>
      </TabsList>
      <TabsContent value="risk">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("Risk-Based Testing Assistant", "Risk-Based Testing Assistant")}
            </CardTitle>
            <CardDescription>
              {t(
                "Prioritera testning utifrån observerbara riskfaktorer.",
                "Prioritize testing from observable risk factors.",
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
                    onChange={(event) => (setter as (value: string) => void)(event.target.value)}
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
              <span className="text-xs text-muted-foreground">
                {t(
                  "Högre poäng kräver tidigare och bredare testning.",
                  "Higher scores require earlier and broader testing.",
                )}
              </span>
            </div>
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="states">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("State Transition Testing", "State Transition Testing")}
            </CardTitle>
            <CardDescription>
              {t(
                "Dokumentera giltiga och ogiltiga övergångar i ett flöde.",
                "Document valid and invalid transitions in a flow.",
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
              <Button onClick={addTransition}>{t("Lägg till", "Add")}</Button>
            </div>
            {transitions.length === 0 ? (
              <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                {t("Lägg till en övergång för att börja.", "Add a transition to begin.")}
              </p>
            ) : (
              <div className="space-y-2">
                {transitions.map((transition, index) => (
                  <div
                    key={`${transition.from}-${transition.to}-${index}`}
                    className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                  >
                    <span className="font-mono">
                      {transition.from} → {transition.to}
                    </span>
                    <Badge variant="outline">{t("Giltig", "Valid")}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="readiness">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("Release Readiness", "Release Readiness")}
            </CardTitle>
            <CardDescription>
              {t(
                "En transparent kontroll av testunderlaget före release.",
                "A transparent check of test evidence before release.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ReadinessRow
              label={t("Testfall finns", "Test cases exist")}
              ok={readiness.total > 0}
              detail={`${readiness.total}`}
            />
            <ReadinessRow
              label={t("Alla testfall godkända", "All test cases passed")}
              ok={readiness.total > 0 && readiness.passed === readiness.total}
              detail={`${readiness.passed}/${readiness.total}`}
            />
            <ReadinessRow
              label={t(
                "Inga kritiska testfall blockerade eller misslyckade",
                "No critical test cases blocked or failed",
              )}
              ok={readiness.criticalFailures === 0}
              detail={`${readiness.criticalFailures}`}
            />
            <div className="mt-4 flex items-center justify-between rounded-lg bg-surface-subtle p-4">
              <span className="font-medium">{t("Readiness score", "Readiness score")}</span>
              <span className="font-display text-2xl font-semibold">{readiness.score}%</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {t(
                "Poängen bygger enbart på sparade testfall och deras aktuella status.",
                "The score uses only saved test cases and their current status.",
              )}
            </p>
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="traceability">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t("Kravspårbarhet", "Requirements traceability")}
              </CardTitle>
              <CardDescription>
                {t(
                  "Koppla krav till konkreta testfall.",
                  "Connect requirements to concrete test cases.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={requirementTitle}
                  onChange={(event) => setRequirementTitle(event.target.value)}
                  placeholder={t(
                    "Krav: användaren kan återställa lösenord",
                    "Requirement: user can reset password",
                  )}
                />
                <Button
                  onClick={addRequirement}
                  disabled={!requirementTitle.trim() || cases.length === 0}
                >
                  {t("Koppla", "Link")}
                </Button>
              </div>
              {requirements.length === 0 ? (
                <p className="rounded-md border border-dashed p-5 text-center text-sm text-muted-foreground">
                  {cases.length === 0
                    ? t("Skapa testfall först.", "Create test cases first.")
                    : t("Inga krav kopplade ännu.", "No requirements linked yet.")}
                </p>
              ) : (
                requirements.map((requirement) => (
                  <div
                    key={requirement.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm"
                  >
                    <span className="truncate">
                      <span className="mr-2 font-mono text-xs text-muted-foreground">
                        {requirement.id}
                      </span>
                      {requirement.title}
                    </span>
                    <Badge variant="outline">{requirement.caseId}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t("Regression impact", "Regression impact")}
              </CardTitle>
              <CardDescription>
                {t(
                  "Testfall som kan påverkas av krav- eller datamodelländringar.",
                  "Cases potentially affected by requirement or data model changes.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {requirements.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("Koppla ett krav för att se påverkan.", "Link a requirement to see impact.")}
                </p>
              ) : (
                requirements.map((requirement) => (
                  <div
                    key={`${requirement.id}-impact`}
                    className="flex items-center gap-2 rounded-md border border-warning/30 bg-warning/5 px-3 py-2 text-sm"
                  >
                    <AlertTriangle className="h-4 w-4 text-warning" />
                    {requirement.caseId}
                    <span className="text-muted-foreground">
                      {t("bör köras igen", "should be rerun")}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">{t("Test evidence", "Test evidence")}</CardTitle>
              <CardDescription>
                {t("Dokumentera underlag från testkörningar.", "Document evidence from test runs.")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button variant="outline" onClick={addEvidence}>
                <FileCheck2 className="mr-1.5 h-4 w-4" />
                {t("Lägg till evidenspost", "Add evidence entry")}
              </Button>
              {evidence.length > 0 &&
                evidence.map((item) => (
                  <div key={item} className="rounded-md border border-border px-3 py-2 text-sm">
                    {item}
                  </div>
                ))}
            </CardContent>
          </Card>
        </div>
      </TabsContent>
    </Tabs>
  );
}

function ReadinessRow({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
      <span className="flex items-center gap-2">
        {ok ? (
          <CheckCircle2 className="h-4 w-4 text-success" />
        ) : (
          <AlertTriangle className="h-4 w-4 text-warning" />
        )}
        {label}
      </span>
      <span className="font-mono text-xs text-muted-foreground">{detail}</span>
    </div>
  );
}
