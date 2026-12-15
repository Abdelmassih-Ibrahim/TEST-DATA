import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Dices,
  PlugZap,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppPrefs } from "@/lib/i18n";

const ONBOARDING_KEY = "dataforge:onboarding-complete";

type GoalId = "generate" | "qa" | "api" | "saved";
type GoalRoute = "/generate" | "/test-intelligence" | "/api" | "/datasets";

const GOALS: Array<{
  id: GoalId;
  route: GoalRoute;
  sv: string;
  en: string;
  descriptionSv: string;
  descriptionEn: string;
  icon: typeof Dices;
}> = [
  {
    id: "generate",
    route: "/generate",
    sv: "Skapa testdata",
    en: "Create test data",
    descriptionSv: "Generera ett dataset som du kan exportera.",
    descriptionEn: "Generate a dataset that you can export.",
    icon: Dices,
  },
  {
    id: "qa",
    route: "/test-intelligence",
    sv: "Planera eller köra test",
    en: "Plan or run tests",
    descriptionSv: "Skapa testfall och följ deras resultat.",
    descriptionEn: "Create test cases and track their results.",
    icon: ClipboardCheck,
  },
  {
    id: "api",
    route: "/api",
    sv: "Använd API:et",
    en: "Use the API",
    descriptionSv: "Hitta en nyckel och se ett enkelt exempel.",
    descriptionEn: "Find a key and view a simple example.",
    icon: PlugZap,
  },
  {
    id: "saved",
    route: "/datasets",
    sv: "Fortsätt med sparat",
    en: "Continue saved work",
    descriptionSv: "Öppna ett tidigare dataset eller en mall.",
    descriptionEn: "Open a previous dataset or template.",
    icon: Database,
  },
];

export function OnboardingDialog() {
  const { lang, t } = useAppPrefs();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<GoalId | null>(null);

  useEffect(() => {
    if (window.localStorage.getItem(ONBOARDING_KEY) !== "true") setOpen(true);
    const reopen = () => {
      const savedGoal = window.localStorage.getItem("dataforge:onboarding-role");
      setGoal(GOALS.some((item) => item.id === savedGoal) ? (savedGoal as GoalId) : null);
      setStep(0);
      setOpen(true);
    };
    window.addEventListener("dataforge:open-onboarding", reopen);
    return () => window.removeEventListener("dataforge:open-onboarding", reopen);
  }, []);

  const close = () => {
    window.localStorage.setItem(ONBOARDING_KEY, "true");
    setOpen(false);
  };

  const finish = () => {
    if (goal) window.localStorage.setItem("dataforge:onboarding-role", goal);
    close();
    const selected = GOALS.find((item) => item.id === goal);
    if (selected) void navigate({ to: selected.route });
  };

  const selectedGoal = GOALS.find((item) => item.id === goal);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
        else setOpen(true);
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="h-5 w-5" />
          </div>
          <DialogTitle className="font-display text-xl">
            {t("Välkommen till DataForge", "Welcome to DataForge")}
          </DialogTitle>
          <DialogDescription>
            {t(`Steg ${step + 1} av 3`, `Step ${step + 1} of 3`)}
          </DialogDescription>
        </DialogHeader>

        {step === 0 && (
          <div className="space-y-3 py-2">
            <h3 className="text-sm font-medium">
              {t("Vad vill du göra först?", "What would you like to do first?")}
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {GOALS.map((item) => {
                const selected = goal === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setGoal(item.id)}
                    className={`rounded-lg border p-3 text-left transition-colors ${selected ? "border-primary bg-primary/5" : "border-border hover:bg-accent"}`}
                    aria-pressed={selected}
                  >
                    <span className="flex items-center justify-between gap-2 font-medium">
                      <span className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-primary" />
                        {lang === "sv" ? item.sv : item.en}
                      </span>
                      {selected && <CheckCircle2 className="h-4 w-4 text-primary" />}
                    </span>
                    <span className="mt-1 block pl-6 text-xs text-muted-foreground">
                      {lang === "sv" ? item.descriptionSv : item.descriptionEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3 py-2">
            <h3 className="text-sm font-medium">
              {t("Så gör du på tre enkla steg", "Do it in three simple steps")}
            </h3>
            <ol className="space-y-2">
              {(selectedGoal?.id === "generate"
                ? [
                    t("Välj vad datan ska handla om.", "Choose what the data should represent."),
                    t(
                      "Välj antal rader och ev. land.",
                      "Choose the number of rows and optionally a country.",
                    ),
                    t(
                      "Tryck Generera och exportera resultatet.",
                      "Click Generate, then export the result.",
                    ),
                  ]
                : selectedGoal?.id === "qa"
                  ? [
                      t("Öppna Test Intelligence.", "Open Test Intelligence."),
                      t(
                        "Välj ett verktyg eller skapa testfall.",
                        "Choose a tool or create test cases.",
                      ),
                      t(
                        "Markera resultat när du kör testen.",
                        "Mark the results as you run the tests.",
                      ),
                    ]
                  : selectedGoal?.id === "api"
                    ? [
                        t("Öppna API-sidan.", "Open the API page."),
                        t("Skapa eller kopiera en API-nyckel.", "Create or copy an API key."),
                        t(
                          "Kör kopierade exempel mot ditt projekt.",
                          "Run the copied examples against your project.",
                        ),
                      ]
                    : [
                        t("Öppna Mina dataset.", "Open My Datasets."),
                        t(
                          "Välj ett tidigare dataset eller konfiguration.",
                          "Choose a previous dataset or configuration.",
                        ),
                        t("Öppna det igen eller exportera det.", "Open or export it again."),
                      ]
              ).map((text, index) => (
                <li
                  key={text}
                  className="flex items-start gap-3 rounded-lg bg-surface-subtle p-3 text-sm"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {index + 1}
                  </span>
                  <span className="pt-0.5">{text}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {step === 2 && (
          <div className="rounded-xl border border-success/30 bg-success/5 px-5 py-6 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-success" />
            <h3 className="mt-3 font-display text-lg font-semibold">
              {t("Nu är du redo", "You are ready")}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(
                "Avancerade val finns kvar, men du behöver inte använda dem.",
                "Advanced options are still available, but you do not need them.",
              )}
            </p>
          </div>
        )}

        <div className="flex justify-between gap-2">
          <Button variant="ghost" onClick={close}>
            {t("Hoppa över", "Skip")}
          </Button>
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="outline" onClick={() => setStep((value) => value - 1)}>
                {t("Tillbaka", "Back")}
              </Button>
            )}
            {step < 2 ? (
              <Button onClick={() => setStep((value) => value + 1)} disabled={step === 0 && !goal}>
                {t("Nästa", "Next")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={finish}>
                {t("Öppna mitt startsteg", "Open my starting step")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
