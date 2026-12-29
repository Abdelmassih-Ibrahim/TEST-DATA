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
  Languages,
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
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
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
import {
  loadNotifications,
  markNotificationsRead,
  type CollaborationNotification,
} from "@/lib/collaboration";
import { Link as RouterLink } from "@tanstack/react-router";

const NAV_GROUPS = [
  {
    labelSv: "Kvalitetsnät",
    labelEn: "Quality grid",
    items: [
      { to: "/", labelSv: "Översikt", labelEn: "Overview", icon: LayoutDashboard },
      { to: "/generate", labelSv: "Skapa data", labelEn: "Create data", icon: Dices },
      {
        to: "/test-intelligence",
        labelSv: "Test Intelligence",
        labelEn: "Test Intelligence",
        icon: ClipboardCheck,
      },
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
    items: [{ to: "/settings", labelSv: "Arbetsyta", labelEn: "Workspace", icon: Settings }],
  },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { lang, setLang, theme, setTheme, t } = useAppPrefs();
  const { user, setAuthModalOpen, signOut } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState<CollaborationNotification[]>([]);
  const unreadCount = notifications.filter((item) => !item.read).length;
  const currentPage = NAV_GROUPS.map((group) => group.items).flat().find((item) =>
    item.to === "/" ? pathname === "/" : pathname.startsWith(item.to),
  );
  const initials = user?.email?.slice(0, 2).toUpperCase() ?? "DF";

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
        <header className="sticky top-0 z-20 flex min-h-14 items-center justify-between gap-2 border-b border-border/80 bg-background/90 px-3 py-2 backdrop-blur-xl sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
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
            <nav
              aria-label={t("Brödsmulor", "Breadcrumb")}
              className="hidden min-w-0 items-center gap-2 sm:flex"
            >
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                {currentPage
                  ? lang === "sv"
                    ? NAV_GROUPS.find((group) =>
                        group.items.some((item) => item.to === currentPage.to),
                      )?.labelSv
                    : NAV_GROUPS.find((group) =>
                        group.items.some((item) => item.to === currentPage.to),
                      )?.labelEn
                  : t("Arbetsyta", "Workspace")}
              </span>
              <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/60" />
              <span className="truncate font-display text-sm font-semibold text-foreground">
                {currentPage
                  ? lang === "sv"
                    ? currentPage.labelSv
                    : currentPage.labelEn
                  : pathname.split("/").filter(Boolean).at(-1)}
              </span>
            </nav>
            <span className="font-display text-sm font-semibold sm:hidden">
              {currentPage
                ? lang === "sv"
                  ? currentPage.labelSv
                  : currentPage.labelEn
                : "DataForge"}
            </span>
          </div>

          <div className="flex min-w-0 items-center justify-end gap-1.5 sm:gap-2">
            <WorkspaceSwitcher />
            <GlobalCommandPalette />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative"
                  aria-label={
                    unreadCount
                      ? t(`${unreadCount} olästa notiser`, `${unreadCount} unread notifications`)
                      : t("Notiser", "Notifications")
                  }
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-signal ring-2 ring-background" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuLabel className="flex items-center justify-between">
                  <span>{t("Notiser", "Notifications")}</span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {unreadCount} {t("olästa", "unread")}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {notifications.length === 0 ? (
                  <div className="px-2 py-5 text-center text-xs text-muted-foreground">
                    {t("Inga notiser ännu.", "No notifications yet.")}
                  </div>
                ) : (
                  notifications.slice(0, 5).map((notification) => (
                    <div
                      key={notification.id}
                      className="flex gap-2.5 border-b border-border/60 px-2 py-2.5 last:border-0"
                    >
                      <span
                        className={cn(
                          "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                          notification.read ? "bg-muted-foreground/30" : "bg-signal",
                        )}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium">{notification.title}</div>
                        <div className="line-clamp-2 text-[11px] leading-4 text-muted-foreground">
                          {notification.detail}
                        </div>
                        <div className="mt-1 font-mono text-[9px] text-muted-foreground/80">
                          {new Date(notification.createdAt).toLocaleString(
                            lang === "sv" ? "sv-SE" : "en-US",
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
                {unreadCount > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => {
                        markNotificationsRead();
                        setNotifications(loadNotifications());
                        window.dispatchEvent(new Event("dataforge:notifications-updated"));
                      }}
                    >
                      {t("Markera alla som lästa", "Mark all as read")}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              asChild
              size="sm"
              className="hidden h-9 w-9 shrink-0 px-0 sm:inline-flex xl:h-9 xl:w-auto xl:px-3"
              title={t("Skapa syntetisk testdata", "Create synthetic test data")}
            >
              <Link to="/generate">
                <Dices className="mr-1.5 h-3.5 w-3.5" />
                <span className="sr-only xl:not-sr-only">
                  {t("Generera data", "Generate Data")}
                </span>
              </Link>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("Språk och utseende", "Language and appearance")}
                >
                  <Languages className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>{t("Språk", "Language")}</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={lang}
                  onValueChange={(value) => setLang(value as typeof lang)}
                >
                  <DropdownMenuRadioItem value="sv">Svenska</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>{t("Utseende", "Appearance")}</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={theme}
                  onValueChange={(value) => setTheme(value as typeof theme)}
                >
                  <DropdownMenuRadioItem value="light">
                    <Sun className="h-4 w-4" />
                    {t("Ljust", "Light")}
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="dark">
                    <Moon className="h-4 w-4" />
                    {t("Mörkt", "Dark")}
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="h-9 gap-2 px-1.5"
                    aria-label={t("Öppna konto", "Open account menu")}
                  >
                    <Avatar className="h-7 w-7 rounded-sm">
                      <AvatarFallback className="rounded-sm bg-primary/15 font-mono text-[10px] text-primary">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden max-w-32 truncate text-xs font-medium lg:inline">
                      {user.email}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel className="font-normal">
                    <div className="text-xs font-medium">{user.email}</div>
                    <div className="mt-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                      {t("Inloggad användare", "Signed-in user")}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <RouterLink to="/settings">
                      <Settings className="h-4 w-4" />
                      {t("Arbetsyteinställningar", "Workspace settings")}
                    </RouterLink>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void signOut()}>
                    <LogOut className="h-4 w-4" />
                    {t("Logga ut", "Sign out")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="h-9 w-9 px-0 xl:w-auto xl:px-3"
                onClick={() => setAuthModalOpen(true)}
                aria-label={t("Logga in", "Sign in")}
              >
                <LogIn className="mr-0 h-3.5 w-3.5 xl:mr-1.5" />
                <span className="sr-only xl:not-sr-only">{t("Logga in", "Sign in")}</span>
              </Button>
            )}
          </div>
        </header>

        <main
          id="main-content"
          className="app-main mx-auto w-full max-w-[1600px] flex-1 px-3 py-5 sm:px-6 sm:py-7 xl:px-8"
        >
          {children}
        </main>
      </div>
      <AuthModal />
      <OnboardingDialog />
    </div>
  );
}
