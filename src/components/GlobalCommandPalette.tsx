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
import { PRESET_TEMPLATES } from "@/lib/generator/templates";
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
  const { localDatasets, localConfigs, loadPartialConfig } = useWorkspace();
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
      ...localDatasets.map((item) => ({
        id: `dataset-${item.id}`,
        label: item.name,
        config: item.config,
        detail: `${item.record_count.toLocaleString()} ${t("rader", "rows")} · ${t("dataset", "dataset")}`,
      })),
      ...localConfigs.map((item) => ({
        id: `config-${item.id}`,
        label: item.name,
        config: item.config,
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
        className="h-9 w-9 shrink-0 justify-center gap-2 border-0 bg-transparent px-2 font-normal text-muted-foreground min-[900px]:mr-3 min-[900px]:w-52 min-[900px]:justify-between min-[900px]:border min-[900px]:border-input/75 min-[900px]:bg-background min-[900px]:px-3 xl:w-72"
        onClick={() => setOpen(true)}
        aria-label={t("Öppna kommandopalett", "Open command palette")}
        aria-keyshortcuts="Control+K Meta+K"
        title={t("Sök och navigera (Ctrl/⌘ K)", "Search and navigate (Ctrl/⌘ K)")}
      >
        <span className="inline-flex items-center gap-2">
          <Search className="h-3.5 w-3.5" />
          <span className="hidden text-[13px] min-[900px]:inline">
            {t("Sök i DataForge…", "Search DataForge…")}
          </span>
        </span>
        <kbd className="pointer-events-none hidden rounded-sm border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] min-[900px]:inline-flex">
          Ctrl K
        </kbd>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={t("Sök i DataForge", "Search DataForge")}
      >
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
                  value={item.id}
                  keywords={[item.label, item.detail]}
                  onSelect={() => {
                    loadPartialConfig(item.config.category, item.config);
                    goTo("/generate");
                  }}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4 text-success" />
                  <span>{item.label}</span>
                  <span className="ml-2 truncate text-xs text-muted-foreground">{item.detail}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandGroup heading={t("Mallar", "Templates")}>
            {PRESET_TEMPLATES.map((template) => (
              <CommandItem
                key={template.id}
                value={template.id}
                keywords={[template.nameSv, template.nameEn, ...template.tags]}
                onSelect={() => {
                  loadPartialConfig(template.category, template.config);
                  goTo("/generate");
                }}
              >
                <FileStack className="mr-2 size-4" />
                {t(template.nameSv, template.nameEn)}
              </CommandItem>
            ))}
          </CommandGroup>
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
