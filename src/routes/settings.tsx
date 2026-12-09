import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { useAppPrefs } from "@/lib/i18n";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — DataForge" },
      { name: "description", content: "Manage language, appearance theme, and account session settings." },
      { property: "og:title", content: "Settings — DataForge" },
      { property: "og:description", content: "Manage language, appearance theme, and account session settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { lang, setLang, theme, setTheme, t } = useAppPrefs();
  const { user, setAuthModalOpen, signOut } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{t("Inställningar", "Settings")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("Anpassa språk, färgtema och konto.", "Customize language, appearance theme, and account.")}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base">{t("Språk", "Language")}</CardTitle>
            <CardDescription>{t("Välj gränssnittsspråk.", "Choose interface language.")}</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button variant={lang === "sv" ? "default" : "outline"} onClick={() => setLang("sv")}>
              Svenska
            </Button>
            <Button variant={lang === "en" ? "default" : "outline"} onClick={() => setLang("en")}>
              English
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base">{t("Utseende", "Appearance")}</CardTitle>
            <CardDescription>{t("Växla mellan ljust och mörkt tema.", "Switch between light and dark mode.")}</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button variant={theme === "light" ? "default" : "outline"} onClick={() => setTheme("light")}>
              {t("Ljust", "Light")}
            </Button>
            <Button variant={theme === "dark" ? "default" : "outline"} onClick={() => setTheme("dark")}>
              {t("Mörkt", "Dark")}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">{t("Introduktion", "Onboarding")}</CardTitle>
          <CardDescription>
            {t("Ändra din rekommenderade roll eller visa introduktionen igen.", "Change your recommended role or show the introduction again.")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={() => {
              window.localStorage.removeItem("dataforge:onboarding-complete");
              window.dispatchEvent(new Event("dataforge:open-onboarding"));
            }}
          >
            {t("Starta om introduktionen", "Restart onboarding")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">{t("Konto & Molnsynk", "Account & Cloud Sync")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">
            {user ? `${t("Inloggad som", "Signed in as")} ${user.email}` : t("Inte inloggad (lokalt läge).", "Not signed in (local mode).")}
          </div>
          {user ? (
            <Button variant="outline" onClick={() => void signOut()}>
              {t("Logga ut", "Sign out")}
            </Button>
          ) : (
            <Button onClick={() => setAuthModalOpen(true)}>{t("Logga in", "Sign in")}</Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
