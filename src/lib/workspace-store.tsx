import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useAppPrefs } from "@/lib/i18n";
import { createDefaultConfig } from "@/lib/generator/defaults";
import { generateDataset } from "@/lib/generator/engine";
import type {
  ChaosConfig,
  ChaosReport,
  GeneratedDataset,
  GeneratorCategory,
  GeneratorConfig,
} from "@/lib/generator/types";

export interface LocalDatasetRecord {
  id: string;
  name: string;
  category: GeneratorCategory;
  record_count: number;
  format: string;
  config: GeneratorConfig;
  created_at: string;
  updated_at?: string;
  lifecycle?: "draft" | "generated" | "validated" | "assigned" | "used" | "archived";
  project_id?: string;
  environment?: WorkspaceEnvironment;
  chaos?: ChaosReport | undefined;
}

export interface LocalConfigRecord {
  project_id?: string;
  environment?: WorkspaceEnvironment;
  id: string;
  name: string;
  category: GeneratorCategory;
  favorite: boolean;
  config: GeneratorConfig;
  created_at: string;
  updated_at: string;
}

export type WorkspaceEnvironment =
  "development" | "testing" | "qa" | "staging" | "pre-production" | "custom";

export interface LocalProjectRecord {
  id: string;
  name: string;
  description: string;
  environment: WorkspaceEnvironment;
  organizationId?: string;
  status?: "active" | "archived";
  environments?: Array<{
    id: string;
    name: string;
    key: WorkspaceEnvironment;
    status: "active" | "locked" | "archived";
  }>;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceActivity {
  id: string;
  type: "dataset_generated" | "dataset_updated" | "project_created" | "config_saved";
  title: string;
  detail: string;
  created_at: string;
  project_id: string;
  environment: WorkspaceEnvironment;
}

interface WorkspaceContextValue {
  isHydrated: boolean;
  config: GeneratorConfig;
  setConfig: (next: GeneratorConfig | ((prev: GeneratorConfig) => GeneratorConfig)) => void;
  applyCategory: (category: GeneratorCategory) => void;
  loadPartialConfig: (category: GeneratorCategory, partial: Partial<GeneratorConfig>) => void;
  dataset: GeneratedDataset | null;
  datasetStale: boolean;
  readOnly: boolean;
  runGenerate: (override?: GeneratorConfig, chaos?: ChaosConfig) => GeneratedDataset;
  localDatasets: LocalDatasetRecord[];
  addLocalDataset: (record: LocalDatasetRecord) => boolean;
  deleteLocalDataset: (id: string) => boolean;
  localConfigs: LocalConfigRecord[];
  saveLocalConfig: (
    name: string,
    cfg: GeneratorConfig,
    favorite?: boolean,
  ) => LocalConfigRecord | null;
  toggleLocalFavorite: (id: string) => void;
  deleteLocalConfig: (id: string) => boolean;
  projects: LocalProjectRecord[];
  activeProject: LocalProjectRecord;
  createProject: (name: string, description?: string) => LocalProjectRecord | null;
  setActiveProject: (id: string) => void;
  setActiveEnvironment: (environment: WorkspaceEnvironment) => void;
  archiveProject: (id: string) => void;
  restoreProject: (id: string) => void;
  lockActiveEnvironment: () => void;
  unlockActiveEnvironment: () => void;
  activityLog: WorkspaceActivity[];
  updateDatasetLifecycle: (
    id: string,
    lifecycle: NonNullable<LocalDatasetRecord["lifecycle"]>,
  ) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);
const LOCAL_DATASETS_KEY = "dataforge:local_datasets";
const LOCAL_CONFIGS_KEY = "dataforge:local_configs";
const LOCAL_PROJECTS_KEY = "dataforge:local_projects";
const ACTIVE_PROJECT_KEY = "dataforge:active_project";
const ACTIVITY_KEY = "dataforge:activity";

const DEFAULT_PROJECT: LocalProjectRecord = {
  id: "local-default-project",
  name: "My QA Workspace",
  description: "Default local DataForge workspace",
  environment: "testing",
  status: "active",
  environments: [
    { id: "env-development", name: "Development", key: "development", status: "active" },
    { id: "env-testing", name: "Testing", key: "testing", status: "active" },
    { id: "env-staging", name: "Staging", key: "staging", status: "active" },
  ],
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

// Read the current value on every write. Multiple batch operations can finish before
// React renders again, and another tab may have appended its own records.
function readList<T>(key: string, initial: T[]): T[] {
  const raw = window.localStorage.getItem(key);
  if (!raw) return initial;
  const items: unknown = JSON.parse(raw);
  if (!Array.isArray(items) || items.some((item) => !item || typeof item !== "object"))
    throw new Error("Invalid workspace records");
  return items as T[];
}

function useStoredList<T>(key: string, initial: T[] = []) {
  const { t } = useAppPrefs();
  const [fallback] = useState(initial);
  const [items, setItems] = useState(initial);
  useEffect(() => {
    function refresh(event?: StorageEvent) {
      if (event?.key && event.key !== key) return;
      try {
        setItems(readList(key, fallback));
      } catch {
        toast.error(
          t("Kunde inte läsa sparade uppgifter i webbläsaren.", "Could not load browser data."),
        );
      }
    }
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [key, fallback, t]);
  const update = (change: (current: T[]) => T[]) => {
    try {
      const updated = change(readList(key, fallback));
      window.localStorage.setItem(key, JSON.stringify(updated));
      setItems(updated);
      return true;
    } catch {
      toast.error(
        t(
          "Ändringen kunde inte sparas. Kontrollera webbläsarens lagringsutrymme.",
          "Changes could not be saved. Check your browser storage.",
        ),
      );
      return false;
    }
  };
  return [items, update] as const;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { t } = useAppPrefs();
  const [allDatasets, persistDatasets] = useStoredList<LocalDatasetRecord>(LOCAL_DATASETS_KEY);
  const [allConfigs, persistConfigs] = useStoredList<LocalConfigRecord>(LOCAL_CONFIGS_KEY);
  const [projects, updateProjects] = useStoredList<LocalProjectRecord>(LOCAL_PROJECTS_KEY, [
    DEFAULT_PROJECT,
  ]);
  const [activityLog, persistActivity] = useStoredList<WorkspaceActivity>(ACTIVITY_KEY);
  const [activeProjectId, setActiveProjectId] = useState(DEFAULT_PROJECT.id);
  const [isHydrated, setIsHydrated] = useState(false);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ACTIVE_PROJECT_KEY);
      if (saved) setActiveProjectId(saved);
    } catch {
      // The settings may be unavailable in private browsing.
    }
    setIsHydrated(true);
  }, []);
  const activeProject =
    projects.find((project) => project.id === activeProjectId) ?? projects[0] ?? DEFAULT_PROJECT;
  const { id: project_id, environment } = activeProject;
  const scope = project_id + ":" + environment;
  const readOnly =
    activeProject.status === "archived" ||
    activeProject.environments?.some(
      (item) => item.key === environment && item.status !== "active",
    ) === true;

  const inScope = (item: { project_id?: string; environment?: WorkspaceEnvironment }) =>
    (item.project_id ?? DEFAULT_PROJECT.id) === project_id &&
    (item.environment ?? "testing") === environment;
  const localDatasets = allDatasets.filter(inScope);
  const localConfigs = allConfigs.filter(inScope);

  // Keep the editable settings for each workspace, but never move generated rows
  // into a different project when the user switches projects or environments.
  const [drafts, setDrafts] = useState<Record<string, GeneratorConfig>>({});
  const [defaults] = useState(() => createDefaultConfig("personal"));
  const config = drafts[scope] ?? defaults;
  const setConfig: WorkspaceContextValue["setConfig"] = (next) =>
    setDrafts((current) => ({
      ...current,
      [scope]: typeof next === "function" ? next(current[scope] ?? defaults) : next,
    }));
  const [preview, setGeneration] = useState<{
    scope: string;
    source: GeneratorConfig;
    result: GeneratedDataset;
  } | null>(null);
  const generation = preview?.scope === scope ? preview : null;

  const addActivity = (
    activity: Omit<WorkspaceActivity, "id" | "created_at" | "project_id" | "environment">,
  ) =>
    persistActivity((items) =>
      [
        {
          ...activity,
          id: `activity_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
          created_at: new Date().toISOString(),
          project_id,
          environment,
        },
        ...items,
      ].slice(0, 100),
    );

  const applyCategory = (category: GeneratorCategory) => {
    setConfig((prev) => ({
      ...createDefaultConfig(category),
      country: prev.country,
      language: prev.language,
      count: prev.count,
    }));
    setGeneration(null);
  };

  const loadPartialConfig = (category: GeneratorCategory, partial: Partial<GeneratorConfig>) => {
    const base = createDefaultConfig(category);
    setConfig({
      ...base,
      ...partial,
      category,
      fields: partial.fields ?? base.fields,
      relational: { ...base.relational, ...(partial.relational ?? {}) },
      genderDistribution: { ...base.genderDistribution, ...(partial.genderDistribution ?? {}) },
    });
    setGeneration(null);
  };

  const runGenerate = useCallback(
    (override?: GeneratorConfig, chaos?: ChaosConfig) => {
      const active = override ?? config;
      const result = generateDataset(active, chaos);
      setGeneration({ scope, source: active, result });
      return result;
    },
    [config, scope],
  );

  const addLocalDataset = (record: LocalDatasetRecord) => {
    const enriched = {
      ...record,
      config:
        record.chaos && !record.config.chaos
          ? {
              ...record.config,
              chaos: { intensity: record.chaos.intensity, enabled: record.chaos.enabled },
            }
          : record.config,
      lifecycle: "generated" as const,
      project_id: activeProject.id,
      environment: activeProject.environment,
      updated_at: record.created_at,
    };
    if (readOnly || !persistDatasets((items) => [enriched, ...items])) return false;
    addActivity({ type: "dataset_generated", title: "Dataset generated", detail: record.name });
    return true;
  };

  const deleteLocalDataset = (id: string) => {
    return !readOnly && persistDatasets((items) => items.filter((d) => !inScope(d) || d.id !== id));
  };

  const updateDatasetLifecycle = (
    id: string,
    lifecycle: NonNullable<LocalDatasetRecord["lifecycle"]>,
  ) => {
    if (
      readOnly ||
      !persistDatasets((items) =>
        items.map((dataset) =>
          inScope(dataset) && dataset.id === id
            ? { ...dataset, lifecycle, updated_at: new Date().toISOString() }
            : dataset,
        ),
      )
    )
      return;
    const changed = localDatasets.find((dataset) => dataset.id === id);
    if (changed)
      addActivity({
        type: "dataset_updated",
        title: "Dataset lifecycle updated",
        detail: `${changed.name}: ${lifecycle ?? "unknown"}`,
      });
  };

  const saveLocalConfig = (name: string, cfg: GeneratorConfig, favorite = false) => {
    const now = new Date().toISOString();
    const item: LocalConfigRecord = {
      id: `local_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      name,
      project_id,
      environment,
      category: cfg.category,
      favorite,
      config: cfg,
      created_at: now,
      updated_at: now,
    };
    if (readOnly || !persistConfigs((items) => [item, ...items])) return null;
    addActivity({ type: "config_saved", title: "Configuration saved", detail: name });
    return item;
  };

  const toggleLocalFavorite = (id: string) => {
    if (readOnly) return;
    persistConfigs((items) =>
      items.map((c) =>
        inScope(c) && c.id === id
          ? { ...c, favorite: !c.favorite, updated_at: new Date().toISOString() }
          : c,
      ),
    );
  };

  const deleteLocalConfig = (id: string) => {
    return !readOnly && persistConfigs((items) => items.filter((c) => !inScope(c) || c.id !== id));
  };

  const persistProjects = (next: LocalProjectRecord[]) => updateProjects(() => next);
  const rememberProject = (id: string) => {
    setActiveProjectId(id);
    try {
      window.localStorage.setItem(ACTIVE_PROJECT_KEY, id);
    } catch {
      toast.error(t("Projektvalet kunde inte sparas.", "Could not save your project selection."));
    }
  };

  const createProject = (name: string, description = "") => {
    const now = new Date().toISOString();
    const project: LocalProjectRecord = {
      id: `project_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      name: name.trim() || "Untitled project",
      description: description.trim(),
      environment: "testing",
      status: "active",
      environments: [
        {
          id: `env_${Date.now()}_development`,
          name: "Development",
          key: "development",
          status: "active",
        },
        { id: `env_${Date.now()}_testing`, name: "Testing", key: "testing", status: "active" },
        { id: `env_${Date.now()}_staging`, name: "Staging", key: "staging", status: "active" },
      ],
      created_at: now,
      updated_at: now,
    };
    if (!updateProjects((items) => [project, ...items])) return null;
    rememberProject(project.id);
    return project;
  };

  const setActiveProject = (id: string) => {
    if (!projects.some((project) => project.id === id)) return;
    rememberProject(id);
  };

  const setActiveEnvironment = (environment: WorkspaceEnvironment) => {
    const next = projects.map((project) => {
      if (project.id !== activeProject.id) return project;
      const environments = project.environments ?? [];
      const existing = environments.find((item) => item.key === environment);
      return {
        ...project,
        environment,
        environments: existing
          ? environments
          : [
              ...environments,
              {
                id: `env_${Date.now()}_${environment}`,
                name: environment,
                key: environment,
                status: "active" as const,
              },
            ],
        updated_at: new Date().toISOString(),
      };
    });
    persistProjects(next);
  };

  const archiveProject = (id: string) => {
    persistProjects(
      projects.map((project) =>
        project.id === id
          ? { ...project, status: "archived", updated_at: new Date().toISOString() }
          : project,
      ),
    );
  };

  const restoreProject = (id: string) => {
    persistProjects(
      projects.map((project) =>
        project.id === id
          ? { ...project, status: "active", updated_at: new Date().toISOString() }
          : project,
      ),
    );
  };

  const setEnvironmentLock = (locked: boolean) => {
    persistProjects(
      projects.map((project) => {
        if (project.id !== activeProject.id) return project;
        return {
          ...project,
          environments: (project.environments ?? []).map((environment) =>
            environment.key === project.environment
              ? { ...environment, status: locked ? ("locked" as const) : ("active" as const) }
              : environment,
          ),
          updated_at: new Date().toISOString(),
        };
      }),
    );
  };

  const lockActiveEnvironment = () => setEnvironmentLock(true);
  const unlockActiveEnvironment = () => setEnvironmentLock(false);

  return (
    <WorkspaceContext.Provider
      value={{
        isHydrated,
        readOnly,
        config,
        setConfig,
        applyCategory,
        loadPartialConfig,
        dataset: generation?.result ?? null,
        datasetStale: !!generation && generation.source !== config,
        runGenerate,
        localDatasets,
        addLocalDataset,
        deleteLocalDataset,
        localConfigs,
        saveLocalConfig,
        toggleLocalFavorite,
        deleteLocalConfig,
        projects,
        activeProject,
        createProject,
        setActiveProject,
        setActiveEnvironment,
        archiveProject,
        restoreProject,
        lockActiveEnvironment,
        unlockActiveEnvironment,
        activityLog: activityLog.filter(inScope),
        updateDatasetLifecycle,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
