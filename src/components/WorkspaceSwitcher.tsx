import { useState } from "react";
import {
  Archive,
  Check,
  FolderKanban,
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

  const addProject = (event: React.FormEvent) => {
    event.preventDefault();
    const projectName = name.trim();
    if (!projectName) return;
    createProject(projectName);
    setName("");
    setCreateOpen(false);
    toast.success(t("Projekt skapat.", "Project created."));
  };

  return (
    <>
      <div className="flex min-w-0 items-center gap-1 border-l border-border/70 pl-2 sm:pl-3">
        <div className="hidden h-8 w-8 shrink-0 items-center justify-center bg-primary/10 text-primary sm:flex">
          <FolderKanban className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <Label htmlFor="active-project" className="sr-only">
            {t("Aktivt projekt", "Active project")}
          </Label>
          <Select value={activeProject.id} onValueChange={setActiveProject}>
            <SelectTrigger
              id="active-project"
              className="h-8 w-[92px] border-0 bg-transparent px-1 text-[11px] font-semibold shadow-none hover:bg-accent/70 focus:ring-0 sm:w-36 sm:px-2 sm:text-xs"
              aria-label={t("Välj projekt", "Select project")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                  {project.status === "archived" ? ` · ${t("arkiverat", "archived")}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Label htmlFor="active-environment" className="sr-only">
            {t("Aktiv miljö", "Active environment")}
          </Label>
          <Select
            value={activeProject.environment}
            onValueChange={(value) => setActiveEnvironment(value as WorkspaceEnvironment)}
          >
            <SelectTrigger
              id="active-environment"
              className="h-6 w-[92px] border-0 bg-transparent px-1 font-mono text-[9px] uppercase tracking-[0.08em] text-muted-foreground shadow-none hover:bg-accent/70 focus:ring-0 sm:w-36 sm:px-2"
              aria-label={t("Välj miljö", "Select environment")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ENVIRONMENTS.map((environment) => (
                <SelectItem key={environment.id} value={environment.id}>
                  {lang === "sv" ? environment.sv : environment.en}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <span
          className={`hidden h-2 w-2 shrink-0 sm:block ${environmentLocked ? "bg-warning" : "bg-success"}`}
          title={
            environmentLocked
              ? t("Miljön är låst", "Environment is locked")
              : t("Miljön är aktiv", "Environment is active")
          }
        />
        <Button
          variant="ghost"
          size="icon"
          className="hidden h-8 w-8 shrink-0 sm:inline-flex"
          onClick={() => setCreateOpen(true)}
          aria-label={t("Skapa projekt", "Create project")}
          title={t("Skapa projekt", "Create project")}
        >
          <Plus className="h-4 w-4" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              aria-label={t("Projektåtgärder", "Project actions")}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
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
                <Check className="h-4 w-4" />
                {t("Skapa projekt", "Create project")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
