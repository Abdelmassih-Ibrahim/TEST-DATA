import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  BookOpen,
  Braces,
  ChevronsUpDown,
  CircleHelp,
  Database,
  FlaskConical,
  Globe2,
  LayoutDashboard,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PanelLeft,
  Settings,
  Sun,
  UserRound,
  WandSparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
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

const navigation = [
  { to: "/", sv: "Översikt", en: "Overview", icon: LayoutDashboard },
  { to: "/generate", sv: "Skapa data", en: "Generate data", icon: WandSparkles },
  { to: "/datasets", sv: "Mina dataset", en: "My datasets", icon: Database },
  { to: "/templates", sv: "Mallar", en: "Templates", icon: LayoutGrid },
  {
    to: "/test-intelligence",
    sv: "Test Intelligence",
    en: "Test Intelligence",
    icon: FlaskConical,
  },
  { to: "/api", sv: "API & integrationer", en: "API & integrations", icon: Braces },
  { to: "/docs", sv: "Dokumentation", en: "Documentation", icon: BookOpen },
  { to: "/settings", sv: "Inställningar", en: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { lang, setLang, theme, setTheme, t } = useAppPrefs();
  const { user, setAuthModalOpen, signOut } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState<CollaborationNotification[]>([]);
  const unreadCount = notifications.filter((item) => !item.read).length;

  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const refresh = () => setNotifications(loadNotifications());
    refresh();
    window.addEventListener("dataforge:notifications-updated", refresh);
    return () => window.removeEventListener("dataforge:notifications-updated", refresh);
  }, []);

  const navContent = (small: boolean) => {
    const row = cn(
      "relative flex h-11 w-full shrink-0 items-center gap-3.5 rounded-md px-3.5 text-[14px] font-medium text-sidebar-foreground/75 hover:text-foreground hover:bg-accent transition-colors",
      small && "justify-center px-0",
    );
    const navLink = ({ to, sv, en, icon: Icon }: (typeof navigation)[number]) => {
      const current = to === "/" ? pathname === "/" : pathname.startsWith(to);
      return (
        <Link
          key={to}
          to={to}
          title={small ? t(sv, en) : undefined}
          onClick={() => setMobileOpen(false)}
          aria-current={current ? "page" : undefined}
          className={cn(
            row,
            current &&
              "bg-sidebar-accent font-semibold text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
          )}
        >
          <Icon className="size-[18px] shrink-0" strokeWidth={1.85} />
          <span className={small ? "sr-only" : ""}>{t(sv, en)}</span>
        </Link>
      );
    };
    return (
      <div className="flex h-full flex-col overflow-y-auto bg-sidebar text-sidebar-foreground">
        <Link
          to="/"
          className={cn(
            "flex h-16 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-6",
            small && "justify-center px-0",
          )}
          onClick={() => setMobileOpen(false)}
        >
          <img src="/dataforge.svg" className="size-8 drop-shadow-sm" alt="" />
          <span
            className={small ? "sr-only" : "font-display text-[23px] font-bold tracking-[-0.055em]"}
          >
            DataForge
          </span>
        </Link>
        <nav
          className="workspace-nav flex flex-1 flex-col gap-1 px-3 pb-3 pt-7"
          aria-label={t("Huvudnavigering", "Primary navigation")}
        >
          <div className={small ? "sr-only" : "nav-caption"}>{t("Arbetsyta", "Workspace")}</div>
          {navigation.slice(0, 4).map(navLink)}
          <div className={small ? "my-3 border-t" : "nav-caption mt-7"}>
            {!small && t("Verktyg", "Tools")}
          </div>
          {navigation.slice(4, 7).map(navLink)}
          <div className="min-h-8 flex-1" />
          <button
            className={row}
            title={t("Snabbguide", "Quick guide")}
            onClick={() => {
              setMobileOpen(false);
              window.dispatchEvent(new Event("dataforge:open-onboarding"));
            }}
          >
            <CircleHelp className="size-[18px]" />
            <span className={small ? "sr-only" : ""}>{t("Snabbguide", "Quick guide")}</span>
          </button>
          {navLink(navigation[7])}
        </nav>
        <div className="border-t border-sidebar-border p-3">
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className={cn(row, "h-14", small ? "px-0" : "px-2")}
                  aria-label={t("Öppna konto", "Open account menu")}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-accent text-xs font-bold text-sidebar-accent-foreground">
                    {user.email?.slice(0, 2).toUpperCase() ?? "DF"}
                  </span>
                  {!small && (
                    <>
                      <span className="truncate text-foreground">{user.email}</span>
                      <ChevronsUpDown className="ml-auto size-4 shrink-0" />
                    </>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56">
                <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    setMobileOpen(false);
                    void signOut();
                  }}
                >
                  <LogOut />
                  {t("Logga ut", "Sign out")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <button
              className={cn(row, "h-14", small ? "px-0" : "px-2")}
              aria-label={t("Logga in", "Sign in")}
              onClick={() => {
                setMobileOpen(false);
                setAuthModalOpen(true);
              }}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-input bg-muted text-foreground">
                <UserRound className="size-[18px]" />
              </span>
              {!small && (
                <>
                  <span className="text-left">
                    <span className="block font-semibold text-foreground">
                      {t("Gäst", "Guest")}
                    </span>
                    <span className="block text-xs">{t("Logga in", "Sign in")}</span>
                  </span>
                  <LogIn className="ml-auto size-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {t("Hoppa till huvudinnehåll", "Skip to main content")}
      </a>
      <aside
        id="sidebar"
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 border-r lg:block",
          collapsed ? "w-[72px]" : "w-[228px] xl:w-[244px]",
        )}
      >
        {navContent(collapsed)}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-15 items-center gap-1 border-b bg-sidebar/95 px-1.5 backdrop-blur-md sm:h-16 sm:gap-2 sm:px-5 xl:px-7">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-11 shrink-0 lg:hidden [&_svg]:size-5"
                aria-label={t("Öppna meny", "Open menu")}
              >
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[270px] gap-0 p-0" aria-describedby={undefined}>
              <SheetTitle className="sr-only">
                {t("Huvudnavigering", "Primary navigation")}
              </SheetTitle>
              {navContent(false)}
            </SheetContent>
          </Sheet>
          <Button
            size="icon"
            variant="ghost"
            className="hidden shrink-0 text-muted-foreground lg:flex [&_svg]:size-[18px]"
            aria-controls="sidebar"
            aria-expanded={!collapsed}
            aria-label={t("Växla sidomeny", "Toggle sidebar")}
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeft />
          </Button>
          <div className="mx-1.5 hidden h-5 border-l lg:block" />
          <WorkspaceSwitcher />
          <div className="ml-auto flex shrink-0 items-center text-foreground/75 sm:gap-1 max-sm:[&>button]:size-11 max-sm:[&_svg]:size-[18px]">
            <GlobalCommandPalette />
            <Button
              size="icon"
              variant="ghost"
              className="hidden sm:inline-flex [&_svg]:size-[18px]"
              aria-label={
                theme === "dark" ? t("Ljust tema", "Light theme") : t("Mörkt tema", "Dark theme")
              }
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("Språk och utseende", "Language and appearance")}
                  className="[&_svg]:size-[18px]"
                >
                  <Globe2 />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>{t("Språk", "Language")}</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={lang}
                  onValueChange={(v) => setLang(v as typeof lang)}
                >
                  <DropdownMenuRadioItem value="sv">Svenska</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>{t("Utseende", "Appearance")}</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={theme}
                  onValueChange={(v) => setTheme(v as typeof theme)}
                >
                  <DropdownMenuRadioItem value="light">
                    <Sun />
                    {t("Ljust", "Light")}
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="dark">
                    <Moon />
                    {t("Mörkt", "Dark")}
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative [&_svg]:size-[18px]"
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
              <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-1rem)]">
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
          </div>
        </header>
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1512px] flex-1 px-4 py-6 sm:px-7 sm:py-8 xl:px-10 2xl:px-12"
        >
          {children}
        </main>
      </div>
      <AuthModal />
      <OnboardingDialog />
    </div>
  );
}
