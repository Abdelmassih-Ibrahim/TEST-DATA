import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAppPrefs } from "@/lib/i18n";

const ONBOARDING_KEY = "dataforge:onboarding-complete";

const ROLES = [
  { id: "qa", sv: "QA Engineer", en: "QA Engineer", descriptionSv: "Testdata, testfall och kvalitetssäkring.", descriptionEn: "Test data, test cases and quality assurance." },
  { id: "automation", sv: "Test Automation Engineer", en: "Test Automation Engineer", descriptionSv: "Fixtures, seed, API-kontrakt och pipelines.", descriptionEn: "Fixtures, seeds, API contracts and pipelines." },
  { id: "developer", sv: "Utvecklare", en: "Developer", descriptionSv: "Snabb testdata och API-testning.", descriptionEn: "Fast test data and API testing." },
  { id: "lead", sv: "Test Lead / QA Manager", en: "Test Lead / QA Manager", descriptionSv: "Överblick, teststrategi och rapportering.", descriptionEn: "Overview, test strategy and reporting." },
];

export function OnboardingDialog() {
  const { lang, t } = useAppPrefs();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    if (window.localStorage.getItem(ONBOARDING_KEY) !== "true") setOpen(true);
    const reopen = () => {
      setRole(window.localStorage.getItem("dataforge:onboarding-role"));
      setOpen(true);
    };
    window.addEventListener("dataforge:open-onboarding", reopen);
    return () => window.removeEventListener("dataforge:open-onboarding", reopen);
  }, []);

  const finish = () => {
    window.localStorage.setItem(ONBOARDING_KEY, "true");
    if (role) window.localStorage.setItem("dataforge:onboarding-role", role);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Sparkles className="h-5 w-5" /></div>
          <DialogTitle className="font-display text-xl">{t("Välkommen till DataForge", "Welcome to DataForge")}</DialogTitle>
          <DialogDescription>{t("Börja enkelt. Du kan alltid ändra inställningar och använda avancerade verktyg senare.", "Start simple. You can always change settings and use advanced tools later.")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <h3 className="mb-2 text-sm font-medium">{t("Vilken roll passar dig bäst?", "Which role fits you best?")}</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {ROLES.map((item) => {
                const selected = role === item.id;
                return (
                  <button key={item.id} type="button" onClick={() => setRole(item.id)} className={`rounded-lg border p-3 text-left transition-colors ${selected ? "border-primary bg-primary/5" : "border-border hover:bg-accent"}`} aria-pressed={selected}>
                    <span className="flex items-center justify-between gap-2 font-medium">{lang === "sv" ? item.sv : item.en}{selected && <CheckCircle2 className="h-4 w-4 text-primary" />}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{lang === "sv" ? item.descriptionSv : item.descriptionEn}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="rounded-lg bg-surface-subtle p-3 text-sm text-muted-foreground">
            {role === "automation"
              ? t("Rekommenderad start: skapa en seedad fixture, importera ett API-kontrakt och exportera ett testunderlag.", "Recommended start: create a seeded fixture, import an API contract and export test material.")
              : role === "developer"
                ? t("Rekommenderad start: välj en mall, generera ett litet dataset och testa ditt API lokalt.", "Recommended start: choose a template, generate a small dataset and test your API locally.")
                : role === "lead"
                  ? t("Rekommenderad start: öppna Test Intelligence, skapa ett scenario och följ kvaliteten i testflödet.", "Recommended start: open Test Intelligence, create a scenario and track quality across the test flow.")
                  : t("Rekommenderad start: välj en mall, generera ett litet dataset och validera resultatet i Test Intelligence.", "Recommended start: choose a template, generate a small dataset and validate it in Test Intelligence.")}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={finish}>{t("Hoppa över", "Skip")}</Button>
          <Button onClick={finish} disabled={!role}>{t("Börja använda DataForge", "Start using DataForge")}<ArrowRight className="ml-2 h-4 w-4" /></Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
