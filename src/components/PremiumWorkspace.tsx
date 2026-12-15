import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Bug,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Dices,
  GitBranch,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace } from "@/lib/workspace-store";

export function PremiumDashboard() {
  const { t } = useAppPrefs();
  const { activeProject, localDatasets, localConfigs, dataset } = useWorkspace();
  const environmentLocked =
    (activeProject.environments ?? []).find((item) => item.key === activeProject.environment)
      ?.status === "locked";
  const nextAction = dataset
    ? {
        titleSv: "Kontrollera testdata",
        titleEn: "Validate test data",
        to: "/test-intelligence" as const,
      }
    : {
        titleSv: "Skapa ditt första dataset",
        titleEn: "Create your first dataset",
        to: "/generate" as const,
      };

  return (
    <section
      className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]"
      aria-label={t("Premiumöversikt", "Premium overview")}
    >
      <Card className="premium-panel overflow-hidden border-primary/15">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <Badge variant="secondary" className="gap-1.5">
                  <GitBranch className="h-3.5 w-3.5" />
                  {activeProject.name}
                </Badge>
                <Badge
                  variant={environmentLocked ? "outline" : "secondary"}
                  className={
                    environmentLocked
                      ? "border-warning text-warning"
                      : "border-success/30 text-success"
                  }
                >
                  {activeProject.environment}
                  {environmentLocked ? ` · ${t("låst", "locked")}` : ""}
                </Badge>
              </div>
              <CardTitle className="font-display text-xl">
                {t("Din QA-dag börjar här", "Your QA day starts here")}
              </CardTitle>
              <CardDescription className="mt-1">
                {t(
                  "Se nästa steg, arbetsstatus och releasehälsa i realtid.",
                  "See your next step, work status and release health at a glance.",
                )}
              </CardDescription>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: Database,
              label: t("Dataset", "Datasets"),
              value: localDatasets.length,
              detail: t("lokalt sparade", "saved locally"),
            },
            {
              icon: Dices,
              label: t("Konfigurationer", "Configurations"),
              value: localConfigs.length,
              detail: t("återanvändbara", "reusable"),
            },
            {
              icon: ClipboardCheck,
              label: t("Aktiv data", "Active data"),
              value: dataset ? dataset.validation.totalRows : 0,
              detail: t("syntetiska rader", "synthetic rows"),
            },
          ].map((item) => (
            <div
              key={item.label}
              className="premium-stat rounded-xl border border-border/70 bg-background/70 p-3"
            >
              <item.icon className="mb-3 h-4 w-4 text-primary" />
              <div className="font-display text-2xl font-semibold">{item.value}</div>
              <div className="mt-0.5 text-xs font-medium">{item.label}</div>
              <div className="mt-1 text-[11px] text-muted-foreground">{item.detail}</div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="premium-panel border-primary/15">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">
            {t("Rekommenderad nästa åtgärd", "Recommended next action")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              {dataset ? <ShieldCheck className="h-4 w-4" /> : <Dices className="h-4 w-4" />}
            </div>
            <div>
              <div className="font-medium">{t(nextAction.titleSv, nextAction.titleEn)}</div>
              <p className="mt-1 text-xs text-muted-foreground">
                {dataset
                  ? t(
                      "Kontrollera kvalitet, gränsvärden och relationer.",
                      "Check quality, boundaries and relationships.",
                    )
                  : t(
                      "Generera syntetiska rader innan du skapar testfall.",
                      "Generate synthetic rows before creating test cases.",
                    )}
              </p>
            </div>
          </div>
          <Button asChild className="w-full">
            <Link to={nextAction.to}>
              {t("Fortsätt", "Continue")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}

export function QATraceMap({ language }: { language: "sv" | "en" }) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  const stages = [
    { icon: Database, label: t("Data", "Data"), state: t("Syntetisk", "Synthetic") },
    { icon: ClipboardCheck, label: t("Testfall", "Test cases"), state: t("Skapade", "Created") },
    { icon: CheckCircle2, label: t("Körning", "Run"), state: t("Spårbar", "Traceable") },
    { icon: Bug, label: t("Defekter", "Defects"), state: t("Kopplade", "Linked") },
    { icon: ShieldCheck, label: t("Release", "Release"), state: t("Granskad", "Reviewed") },
  ];

  return (
    <Card className="premium-panel">
      <CardHeader className="pb-3">
        <CardTitle className="font-display text-base">
          {t("Spårbarhetskedja", "Traceability map")}
        </CardTitle>
        <CardDescription>
          {t("Från syntetisk data till releasebeslut.", "From synthetic data to release decision.")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid items-stretch gap-2 sm:grid-cols-5">
          {stages.map((stage, index) => (
            <div key={stage.label} className="relative">
              <div className="premium-stat flex h-full items-center gap-3 rounded-xl border border-border/70 p-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <stage.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium">{stage.label}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{stage.state}</div>
                </div>
              </div>
              {index < stages.length - 1 && (
                <ArrowRight className="absolute -right-2.5 top-1/2 z-10 hidden h-4 w-4 -translate-y-1/2 text-primary sm:block" />
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function PremiumReleasePanel({ language }: { language: "sv" | "en" }) {
  const t = (sv: string, en: string) => (language === "sv" ? sv : en);
  const score = 72;
  return (
    <Card className="premium-panel">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="font-display text-base">
              {t("Releasecenter", "Release command center")}
            </CardTitle>
            <CardDescription>
              {t("Aktuell releasehälsa och blockerare.", "Current release health and blockers.")}
            </CardDescription>
          </div>
          <Badge variant="secondary" className="gap-1.5 border-warning/30 text-warning">
            <TriangleAlert className="h-3.5 w-3.5" />
            {t("Bör granskas", "Review required")}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span>{t("Releaseberedskap", "Release readiness")}</span>
            <span className="font-display font-semibold">{score}%</span>
          </div>
          <Progress value={score} />
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            { label: t("Täckning", "Coverage"), value: "68%", ok: true },
            { label: t("Blockerare", "Blockers"), value: "2", ok: false },
            { label: t("Godkännanden", "Approvals"), value: "1/3", ok: false },
          ].map((item) => (
            <div key={item.label} className="rounded-lg border border-border/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{item.label}</span>
                {item.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                ) : (
                  <TriangleAlert className="h-3.5 w-3.5 text-warning" />
                )}
              </div>
              <div className="mt-1 font-display text-lg font-semibold">{item.value}</div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
