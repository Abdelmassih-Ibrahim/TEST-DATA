import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Command as CommandIcon,
  Database,
  Dices,
  FileStack,
  KeyRound,
  LayoutDashboard,
  Search,
  Settings,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace } from "@/lib/workspace-store";

type PaletteItem = {
  id: string;
  labelSv: string;
  labelEn: string;
  keywords: string;
  icon: typeof LayoutDashboard;
  to: string;
};

const NAVIGATION_ITEMS: PaletteItem[] = [
  {
    id: "dashboard",
    labelSv: "Översikt",
    labelEn: "Dashboard",
    keywords: "home overview",
    icon: LayoutDashboard,
    to: "/",
  },
  {
    id: "generate",
    labelSv: "Generera data",
    labelEn: "Generate data",
    keywords: "generator synthetic data",
    icon: Dices,
    to: "/generate",
  },
  {
    id: "intelligence",
    labelSv: "Test Intelligence",
    labelEn: "Test Intelligence",
    keywords: "qa test cases scenarios bugs",
    icon: ClipboardCheck,
    to: "/test-intelligence",
  },
  {
    id: "templates",
    labelSv: "Mallar",
    labelEn: "Templates",
    keywords: "preset recipes",
    icon: FileStack,
    to: "/templates",
  },
  {
    id: "datasets",
    labelSv: "Mina dataset",
    labelEn: "My datasets",
    keywords: "saved configurations history",
    icon: Database,
    to: "/datasets",
  },
  {
    id: "api",
    labelSv: "API och integrationer",
    labelEn: "API and integrations",
    keywords: "keys endpoint",
    icon: KeyRound,
    to: "/api",
  },
  {
    id: "docs",
    labelSv: "Dokumentation",
    labelEn: "Documentation",
    keywords: "help guide",
    icon: BookOpen,
    to: "/docs",
  },
  {
    id: "settings",
    labelSv: "Inställningar",
    labelEn: "Settings",
    keywords: "preferences account",
    icon: Settings,
    to: "/settings",
  },
];

export function GlobalCommandPalette() {
  const { lang, t } = useAppPrefs();
  const { localDatasets, localConfigs } = useWorkspace();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const savedItems = useMemo(
    () => [
      ...localDatasets.slice(0, 10).map((item) => ({
        id: `dataset-${item.id}`,
        label: item.name,
        detail: `${item.record_count.toLocaleString()} ${t("rader", "rows")} · ${t("dataset", "dataset")}`,
      })),
      ...localConfigs.slice(0, 10).map((item) => ({
        id: `config-${item.id}`,
        label: item.name,
        detail: `${t("konfiguration", "configuration")} · ${item.category}`,
      })),
    ],
    [localConfigs, localDatasets, t],
  );

  const goTo = (to: string) => {
    setOpen(false);
    void navigate({ to });
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="h-9 min-w-0 justify-center gap-2 px-2 text-muted-foreground sm:min-w-44 sm:justify-between sm:px-3"
        onClick={() => setOpen(true)}
        aria-label={t("Öppna kommandopalett", "Open command palette")}
        aria-keyshortcuts="Control+K Meta+K"
        title={t("Sök och navigera (Ctrl/⌘ K)", "Search and navigate (Ctrl/⌘ K)")}
      >
        <span className="inline-flex items-center gap-2">
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {t("Sök eller gå till...", "Search or go to...")}
          </span>
        </span>
        <kbd className="pointer-events-none hidden rounded-sm border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] sm:inline-flex">
          Ctrl K
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder={t(
            "Sök funktioner, dataset och konfigurationer...",
            "Search features, datasets and configurations...",
          )}
        />
        <CommandList>
          <CommandEmpty>{t("Inga matchningar hittades.", "No matches found.")}</CommandEmpty>
          <CommandGroup heading={t("Navigera", "Navigate")}>
            {NAVIGATION_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <CommandItem
                  key={item.id}
                  value={`${item.labelSv} ${item.labelEn} ${item.keywords}`}
                  onSelect={() => goTo(item.to)}
                >
                  <Icon className="mr-2 h-4 w-4" />
                  <span>{lang === "sv" ? item.labelSv : item.labelEn}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
          {savedItems.length > 0 && (
            <CommandGroup heading={t("Sparat lokalt", "Saved locally")}>
              {savedItems.map((item) => (
                <CommandItem
                  key={item.id}
                  value={`${item.label} ${item.detail}`}
                  onSelect={() => goTo("/datasets")}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4 text-success" />
                  <span>{item.label}</span>
                  <span className="ml-2 truncate text-xs text-muted-foreground">{item.detail}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandGroup heading={t("Snabbkommandon", "Quick actions")}>
            <CommandItem onSelect={() => goTo("/generate")}>
              <CommandIcon className="mr-2 h-4 w-4" />
              {t("Skapa syntetisk testdata", "Create synthetic test data")}
            </CommandItem>
            <CommandItem onSelect={() => goTo("/test-intelligence")}>
              <ClipboardCheck className="mr-2 h-4 w-4" />
              {t("Öppna Test Intelligence", "Open Test Intelligence")}
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
