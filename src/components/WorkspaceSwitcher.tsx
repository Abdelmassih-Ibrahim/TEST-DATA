import { useState } from "react";
import {
  Archive,
  ChevronDown,
  FolderClosed,
  Lock,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppPrefs } from "@/lib/i18n";
import { useWorkspace, type WorkspaceEnvironment } from "@/lib/workspace-store";

const ENVIRONMENTS: Array<{ id: WorkspaceEnvironment; sv: string; en: string }> = [
  { id: "development", sv: "Utveckling", en: "Development" },
  { id: "testing", sv: "Test", en: "Testing" },
  { id: "qa", sv: "QA", en: "QA" },
  { id: "staging", sv: "Staging", en: "Staging" },
  { id: "pre-production", sv: "Pre-production", en: "Pre-production" },
  { id: "custom", sv: "Anpassad", en: "Custom" },
];

export function WorkspaceSwitcher() {
  const { lang, t } = useAppPrefs();
  const {
    projects,
    activeProject,
    createProject,
    setActiveProject,
    setActiveEnvironment,
    archiveProject,
    restoreProject,
    lockActiveEnvironment,
    unlockActiveEnvironment,
  } = useWorkspace();
  const [name, setName] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const currentEnvironment = (activeProject.environments ?? []).find(
    (item) => item.key === activeProject.environment,
  );
  const environmentLocked = currentEnvironment?.status === "locked";

  const environmentLabel = ENVIRONMENTS.find((item) => item.id === activeProject.environment)?.[
    lang
  ];
  const locked = environmentLocked || activeProject.status === "archived";
  const indicator = locked ? (
    <Lock aria-label={t("Låst", "Locked")} className="size-3 text-warning" />
  ) : (
    <i className="size-[7px] shrink-0 rounded-full bg-success" />
  );
  const changeEnvironment = (value: string) => setActiveEnvironment(value as WorkspaceEnvironment);
  const projectLabel = (project: typeof activeProject) =>
    project.name + (project.status === "archived" ? ` · ${t("arkiverat", "archived")}` : "");

  const addProject = (event: React.FormEvent) => {
    event.preventDefault();
    const projectName = name.trim();
    if (!projectName) return;
    if (!createProject(projectName)) return;
    setName("");
    setCreateOpen(false);
    toast.success(t("Projekt skapat.", "Project created."));
  };

  return (
    <>
      <div className="flex min-w-0 items-center gap-2">
        <FolderClosed className="hidden size-[17px] shrink-0 text-muted-foreground sm:block" />
        <Select value={activeProject.id} onValueChange={setActiveProject}>
          <SelectTrigger
            id="active-project"
            className="hidden h-9 w-auto min-w-0 max-w-56 border-0 bg-transparent px-2 font-semibold hover:bg-accent sm:flex"
            aria-label={t("Välj projekt", "Select project")}
          >
            <SelectValue>{activeProject.name}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {projectLabel(project)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={activeProject.environment} onValueChange={changeEnvironment}>
          <SelectTrigger
            id="active-environment"
            className="hidden h-8 w-auto shrink-0 gap-2 rounded-full bg-card px-3 text-[13px] font-medium hover:bg-accent sm:flex"
            aria-label={t("Välj miljö", "Select environment")}
          >
            {indicator}
            <SelectValue>{environmentLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {ENVIRONMENTS.map((environment) => (
              <SelectItem key={environment.id} value={environment.id}>
                {environment[lang]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-12 min-w-0 items-center justify-between gap-1 rounded-md px-1 text-left hover:bg-accent sm:size-9 sm:justify-center sm:px-0"
            >
              <span className="min-w-0 sm:hidden">
                <span className="block truncate text-sm font-semibold">{activeProject.name}</span>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {indicator}
                  {environmentLabel}
                </span>
              </span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground sm:hidden" />
              <MoreHorizontal aria-hidden className="hidden size-4 sm:inline" />
              <span className="sr-only max-sm:hidden">
                {t("Projektåtgärder", "Project actions")}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            sideOffset={8}
            className="w-72 max-w-[calc(100vw-1rem)] rounded-lg p-1.5 sm:w-56 max-sm:[&_[role^=menuitem]]:min-h-11"
          >
            <div className="sm:hidden">
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                {t("Välj projekt", "Select project")}
              </DropdownMenuLabel>
              <DropdownMenuRadioGroup value={activeProject.id} onValueChange={setActiveProject}>
                {projects.map((project) => (
                  <DropdownMenuRadioItem
                    key={project.id}
                    value={project.id}
                    className="break-all data-[state=checked]:bg-sidebar-accent data-[state=checked]:text-sidebar-accent-foreground"
                  >
                    {projectLabel(project)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                {t("Välj miljö", "Select environment")}
              </DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={activeProject.environment}
                onValueChange={changeEnvironment}
                className="grid grid-cols-2 gap-1"
              >
                {ENVIRONMENTS.map((environment) => (
                  <DropdownMenuRadioItem
                    key={environment.id}
                    value={environment.id}
                    className="text-[13px] data-[state=checked]:bg-sidebar-accent data-[state=checked]:text-sidebar-accent-foreground"
                  >
                    {environment[lang]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
            </div>
            <DropdownMenuItem onSelect={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              {t("Skapa projekt", "Create project")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {activeProject.status === "archived" ? (
              <DropdownMenuItem onSelect={() => restoreProject(activeProject.id)}>
                <RotateCcw className="h-4 w-4" />
                {t("Återställ projekt", "Restore project")}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => archiveProject(activeProject.id)}>
                <Archive className="h-4 w-4" />
                {t("Arkivera projekt", "Archive project")}
              </DropdownMenuItem>
            )}
            {environmentLocked ? (
              <DropdownMenuItem onSelect={unlockActiveEnvironment}>
                <Unlock className="h-4 w-4" />
                {t("Lås upp aktiv miljö", "Unlock active environment")}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={lockActiveEnvironment}>
                <Lock className="h-4 w-4" />
                {t("Lås aktiv miljö", "Lock active environment")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Skapa projekt", "Create project")}</DialogTitle>
            <DialogDescription>
              {t(
                "Ett projekt samlar data, testflöden och miljöer.",
                "A project brings together data, test workflows and environments.",
              )}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={addProject} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-project-name">{t("Projektnamn", "Project name")}</Label>
              <Input
                autoFocus
                id="new-project-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t("t.ex. Betalningar", "e.g. Payments")}
                required
                maxLength={60}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                {t("Avbryt", "Cancel")}
              </Button>
              <Button type="submit" disabled={!name.trim()}>
                <Plus className="h-4 w-4" />
                {t("Skapa projekt", "Create project")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
