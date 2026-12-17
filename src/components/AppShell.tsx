import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  ChevronRight,
  ClipboardCheck,
  Code2,
  Database,
  Dices,
  FileText,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MoreHorizontal,
  Moon,
  Settings,
  Shapes,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AuthModal } from "@/components/AuthModal";
import { GlobalCommandPalette } from "@/components/GlobalCommandPalette";
import { OnboardingDialog } from "@/components/OnboardingDialog";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";
import { useAuth } from "@/lib/auth";
import { useAppPrefs } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { loadNotifications, markNotificationsRead } from "@/lib/collaboration";
import { Link as RouterLink } from "@tanstack/react-router";

const NAV_GROUPS = [
  {
    labelSv: "Kvalitetsnät",
    labelEn: "Quality grid",
    items: [
      { to: "/", labelSv: "Översikt", labelEn: "Overview", icon: LayoutDashboard },
      { to: "/generate", labelSv: "Skapa data", labelEn: "Create data", icon: Dices },
      { to: "/test-intelligence", labelSv: "Test Intelligence", labelEn: "Test Intelligence", icon: ClipboardCheck },
      { to: "/datasets", labelSv: "Data & livscykel", labelEn: "Data & lifecycle", icon: Database },
    ],
  },
  {
    labelSv: "Ingenjörsverktyg",
    labelEn: "Engineering",
    items: [
      { to: "/templates", labelSv: "Mallar", labelEn: "Templates", icon: Shapes },
      { to: "/api", labelSv: "API & CI", labelEn: "API & CI", icon: Code2 },
      { to: "/docs", labelSv: "Styrning", labelEn: "Governance", icon: FileText },
    ],
  },
  {
    labelSv: "Administration",
    labelEn: "Administration",
    items: [
      { to: "/settings", labelSv: "Arbetsyta", labelEn: "Workspace", icon: Settings },
    ],
  },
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
      <div className="flex items-center gap-3 border-b border-sidebar-border px-4 py-4">
        <div className="industrial-mark flex h-9 w-9 items-center justify-center text-primary-foreground">
          <Database className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="truncate font-display text-sm font-semibold uppercase tracking-[0.14em]">
            DataForge
          </div>
          <div className="mt-0.5 truncate font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
            {t("Industrial Intelligence", "Industrial Intelligence")}
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-5 p-3" aria-label={t("Huvudnavigering", "Primary navigation")}>
        {NAV_GROUPS.map((group) => (
          <div key={group.labelEn} className="space-y-1">
            <div className="px-2 pb-1 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {lang === "sv" ? group.labelSv : group.labelEn}
            </div>
            {group.items.map((item) => {
              const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "group flex items-center gap-2.5 border-l-2 px-2.5 py-2 text-sm font-medium transition-colors",
                    active
                      ? "border-primary bg-sidebar-accent text-sidebar-accent-foreground"
                      : "border-transparent text-muted-foreground hover:border-sidebar-border hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{lang === "sv" ? item.labelSv : item.labelEn}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="industrial-status flex items-start gap-2 p-2.5 text-[11px] text-muted-foreground">
          <span className="relative mt-1 h-2 w-2 shrink-0 rounded-full bg-success shadow-[0_0_12px_var(--success)]">
            <span className="absolute inset-0 animate-pulse rounded-full bg-success/40" />
          </span>
          <div>
            <div className="font-mono uppercase tracking-[0.12em] text-foreground/80">
              {t("Policy system", "Policy system")}
            </div>
            <div className="mt-1">{t("Syntetisk · verifierad", "Synthetic · verified")}</div>
          </div>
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
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border lg:block">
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
