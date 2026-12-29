import { useState } from "react";
import { Archive, FolderClosed, Lock, MoreHorizontal, Plus, RotateCcw, Unlock } from "lucide-react";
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
    if (!createProject(projectName)) return;
    setName("");
    setCreateOpen(false);
    toast.success(t("Projekt skapat.", "Project created."));
  };

  return (
    <>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 sm:flex sm:gap-2">
        <FolderClosed className="hidden size-[17px] shrink-0 text-muted-foreground sm:block" />
        <Select value={activeProject.id} onValueChange={setActiveProject}>
          <SelectTrigger
            id="active-project"
            className="h-7 w-auto min-w-0 max-w-full sm:h-9 border-0 bg-transparent px-1 text-[13px] font-semibold hover:bg-accent sm:max-w-56 sm:px-2 sm:text-sm"
            aria-label={t("Välj projekt", "Select project")}
          >
            <SelectValue>{activeProject.name}</SelectValue>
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
        <span className="hidden text-muted-foreground/50 sm:inline">/</span>
        <Select
          value={activeProject.environment}
          onValueChange={(v) => setActiveEnvironment(v as WorkspaceEnvironment)}
        >
          <SelectTrigger
            id="active-environment"
            className="col-start-1 row-start-2 h-6 w-auto max-w-full justify-self-start sm:h-8 gap-1.5 border-0 bg-transparent px-1.5 text-xs hover:bg-accent sm:px-2 sm:text-[13px]"
            aria-label={t("Välj miljö", "Select environment")}
          >
            {environmentLocked || activeProject.status === "archived" ? (
              <Lock aria-label={t("Låst", "Locked")} className="size-3 text-warning" />
            ) : (
              <i className="size-[7px] shrink-0 rounded-full bg-success" />
            )}
            <SelectValue>
              {ENVIRONMENTS.find((item) => item.id === activeProject.environment)?.[lang]}
            </SelectValue>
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
            <Button
              variant="ghost"
              size="icon"
              className="col-start-2 row-span-2 row-start-1 h-8 w-8 shrink-0"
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
