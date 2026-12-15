import { useState } from "react";
import { Archive, FolderKanban, Lock, Plus, RotateCcw, Unlock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

  const addProject = () => {
    if (!name.trim()) return;
    createProject(name);
    setName("");
    toast.success(t("Projekt skapat.", "Project created."));
  };

  return (
    <div className="hidden items-center gap-2 xl:flex">
      <div className="flex items-center gap-1.5 rounded-md border border-border bg-surface-subtle px-2 py-1">
        <FolderKanban className="h-3.5 w-3.5 text-primary" />
        <Select value={activeProject.id} onValueChange={setActiveProject}>
          <SelectTrigger className="h-7 w-36 border-0 bg-transparent px-1 text-xs shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="h-4 w-px bg-border" />
        <Select
          value={activeProject.environment}
          onValueChange={(value) => setActiveEnvironment(value as WorkspaceEnvironment)}
        >
          <SelectTrigger className="h-7 w-28 border-0 bg-transparent px-1 text-xs shadow-none">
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
        {activeProject.status === "archived" ? (
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() => restoreProject(activeProject.id)}
            aria-label={t("Återställ projekt", "Restore project")}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() => archiveProject(activeProject.id)}
            aria-label={t("Arkivera projekt", "Archive project")}
          >
            <Archive className="h-3.5 w-3.5" />
          </Button>
        )}
        {(activeProject.environments ?? []).find((item) => item.key === activeProject.environment)
          ?.status === "locked" ? (
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={unlockActiveEnvironment}
            aria-label={t("Lås upp miljö", "Unlock environment")}
          >
            <Unlock className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={lockActiveEnvironment}
            aria-label={t("Lås miljö", "Lock environment")}
          >
            <Lock className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
      <div className="flex items-center gap-1">
        <Label htmlFor="new-project" className="sr-only">
          {t("Nytt projekt", "New project")}
        </Label>
        <Input
          id="new-project"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") addProject();
          }}
          placeholder={t("Nytt projekt", "New project")}
          className="h-8 w-28 text-xs"
        />
        <Button
          size="icon"
          variant="outline"
          className="h-8 w-8"
          onClick={addProject}
          disabled={!name.trim()}
          aria-label={t("Skapa projekt", "Create project")}
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
