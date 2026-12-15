import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  ClipboardCheck,
  Database,
  Dices,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { AuthModal } from "@/components/AuthModal";
import { GlobalCommandPalette } from "@/components/GlobalCommandPalette";
import { OnboardingDialog } from "@/components/OnboardingDialog";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";
import { useAuth } from "@/lib/auth";
import { useAppPrefs } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { loadNotifications, markNotificationsRead } from "@/lib/collaboration";

const NAV_ITEMS = [
  { to: "/", labelSv: "Hem", labelEn: "Home", icon: LayoutDashboard },
  { to: "/generate", labelSv: "Skapa data", labelEn: "Create data", icon: Dices },
  { to: "/test-intelligence", labelSv: "Testa", labelEn: "Test", icon: ClipboardCheck },
  { to: "/datasets", labelSv: "Mina data", labelEn: "My data", icon: Database },
  { to: "/settings", labelSv: "Inställningar", labelEn: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { lang, setLang, theme, setTheme, t } = useAppPrefs();
  const { user, setAuthModalOpen, signOut } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState(loadNotifications);

  useEffect(() => {
    const refresh = () => setNotifications(loadNotifications());
    refresh();
    window.addEventListener("dataforge:notifications-updated", refresh);
    return () => window.removeEventListener("dataforge:notifications-updated", refresh);
  }, []);

  const navContent = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2.5 border-b border-sidebar-border px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Database className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="truncate font-display text-sm font-semibold tracking-tight">
            DataForge
          </div>
          <div className="truncate text-[11px] text-muted-foreground">
            {t("Syntetisk testdata", "Synthetic Test Data")}
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-2.5">
        {NAV_ITEMS.map((item) => {
          const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{lang === "sv" ? item.labelSv : item.labelEn}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-start gap-2 rounded-md bg-surface-subtle p-2.5 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
          <span>
            {t(
              "100 % fiktiv syntetisk testdata. Inga riktiga personuppgifter.",
              "100% fictional synthetic data. Zero real PII.",
            )}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {t("Hoppa till huvudinnehåll", "Skip to main content")}
      </a>
      <aside className="hidden w-60 shrink-0 border-r border-sidebar-border lg:block">
        {navContent}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-border bg-background/95 px-4 backdrop-blur">
          <div className="flex items-center gap-2">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  aria-label={t("Öppna meny", "Open menu")}
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                {navContent}
              </SheetContent>
            </Sheet>
            <span className="font-display text-sm font-semibold lg:hidden">DataForge</span>
          </div>

          <div className="flex items-center gap-2">
            <WorkspaceSwitcher />
            <GlobalCommandPalette />
            <Button
              variant="outline"
              size="icon"
              className="relative"
              onClick={() => {
                markNotificationsRead();
                setNotifications(loadNotifications());
                window.dispatchEvent(new Event("dataforge:notifications-updated"));
              }}
              aria-label={t("Notiser", "Notifications")}
              title={
                notifications.filter((item) => !item.read).length
                  ? t(
                      `${notifications.filter((item) => !item.read).length} olästa notiser`,
                      `${notifications.filter((item) => !item.read).length} unread notifications`,
                    )
                  : t("Inga olästa notiser", "No unread notifications")
              }
            >
              <Bell className="h-4 w-4" />
              {notifications.filter((item) => !item.read).length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive" />
              )}
            </Button>
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link to="/generate">
                <Dices className="mr-1.5 h-3.5 w-3.5" />
                {t("Generera data", "Generate Data")}
              </Link>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setLang(lang === "sv" ? "en" : "sv")}
              aria-label={t("Byt språk", "Switch language")}
            >
              {lang === "sv" ? "SV" : "EN"}
            </Button>

            <Button
              variant="outline"
              size="icon"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              aria-label={t("Byt tema", "Toggle theme")}
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </Button>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden max-w-36 truncate text-xs text-muted-foreground md:inline">
                  {user.email}
                </span>
                <Button variant="outline" size="sm" onClick={() => void signOut()}>
                  <LogOut className="mr-1.5 h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t("Logga ut", "Sign out")}</span>
                </Button>
              </div>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setAuthModalOpen(true)}>
                <LogIn className="mr-1.5 h-3.5 w-3.5" />
                {t("Logga in", "Sign in")}
              </Button>
            )}
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
      <AuthModal />
      <OnboardingDialog />
    </div>
  );
}
