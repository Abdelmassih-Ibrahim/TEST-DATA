import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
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
  runGenerate: (override?: GeneratorConfig, chaos?: ChaosConfig) => GeneratedDataset;
  localDatasets: LocalDatasetRecord[];
  addLocalDataset: (record: LocalDatasetRecord) => void;
  deleteLocalDataset: (id: string) => void;
  localConfigs: LocalConfigRecord[];
  saveLocalConfig: (name: string, cfg: GeneratorConfig, favorite?: boolean) => LocalConfigRecord;
  toggleLocalFavorite: (id: string) => void;
  deleteLocalConfig: (id: string) => void;
  projects: LocalProjectRecord[];
  activeProject: LocalProjectRecord;
  createProject: (name: string, description?: string) => LocalProjectRecord;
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

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<GeneratorConfig>(() => createDefaultConfig("personal"));
  const [generation, setGeneration] = useState<{
    source: GeneratorConfig;
    result: GeneratedDataset;
  } | null>(null);
  const [localDatasets, setLocalDatasets] = useState<LocalDatasetRecord[]>([]);
  const [localConfigs, setLocalConfigs] = useState<LocalConfigRecord[]>([]);
  const [projects, setProjects] = useState<LocalProjectRecord[]>([DEFAULT_PROJECT]);
  const [activeProjectId, setActiveProjectId] = useState(DEFAULT_PROJECT.id);
  const [activityLog, setActivityLog] = useState<WorkspaceActivity[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    try {
      const rawDs = window.localStorage.getItem(LOCAL_DATASETS_KEY);
      if (rawDs) {
        const parsed: unknown = JSON.parse(rawDs);
        if (Array.isArray(parsed)) setLocalDatasets(parsed as LocalDatasetRecord[]);
      }
      const rawCfg = window.localStorage.getItem(LOCAL_CONFIGS_KEY);
      if (rawCfg) {
        const parsed: unknown = JSON.parse(rawCfg);
        if (Array.isArray(parsed)) setLocalConfigs(parsed as LocalConfigRecord[]);
      }
      const rawProjects = window.localStorage.getItem(LOCAL_PROJECTS_KEY);
      if (rawProjects) {
        const parsed: unknown = JSON.parse(rawProjects);
        if (Array.isArray(parsed) && parsed.length > 0) setProjects(parsed as LocalProjectRecord[]);
      }
      const savedActiveProject = window.localStorage.getItem(ACTIVE_PROJECT_KEY);
      if (savedActiveProject) setActiveProjectId(savedActiveProject);
      const rawActivity = window.localStorage.getItem(ACTIVITY_KEY);
      if (rawActivity) {
        const parsed: unknown = JSON.parse(rawActivity);
        if (Array.isArray(parsed)) setActivityLog(parsed as WorkspaceActivity[]);
      }
    } catch {
      // ignore corrupted local storage
    } finally {
      setIsHydrated(true);
    }
  }, []);

  const persistDatasets = (next: LocalDatasetRecord[]) => {
    setLocalDatasets(next);
    try {
      window.localStorage.setItem(LOCAL_DATASETS_KEY, JSON.stringify(next.slice(0, 40)));
    } catch {
      // ignore quota errors
    }
  };

  const addActivity = (
    activity: Omit<WorkspaceActivity, "id" | "created_at" | "project_id" | "environment">,
  ) => {
    const next: WorkspaceActivity[] = [
      {
        ...activity,
        id: `activity_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
        created_at: new Date().toISOString(),
        project_id: activeProject.id,
        environment: activeProject.environment,
      },
      ...activityLog,
    ].slice(0, 100);
    setActivityLog(next);
    try {
      window.localStorage.setItem(ACTIVITY_KEY, JSON.stringify(next));
    } catch {
      /* ignore quota errors */
    }
  };

  const persistConfigs = (next: LocalConfigRecord[]) => {
    setLocalConfigs(next);
    try {
      window.localStorage.setItem(LOCAL_CONFIGS_KEY, JSON.stringify(next.slice(0, 40)));
    } catch {
      // ignore quota errors
    }
  };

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
      setGeneration({ source: active, result });
      return result;
    },
    [config],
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
    persistDatasets([enriched, ...localDatasets]);
    addActivity({ type: "dataset_generated", title: "Dataset generated", detail: record.name });
  };

  const deleteLocalDataset = (id: string) => {
    persistDatasets(localDatasets.filter((d) => d.id !== id));
  };

  const updateDatasetLifecycle = (
    id: string,
    lifecycle: NonNullable<LocalDatasetRecord["lifecycle"]>,
  ) => {
    const next = localDatasets.map((dataset) =>
      dataset.id === id ? { ...dataset, lifecycle, updated_at: new Date().toISOString() } : dataset,
    );
    persistDatasets(next);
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
      category: cfg.category,
      favorite,
      config: cfg,
      created_at: now,
      updated_at: now,
    };
    persistConfigs([item, ...localConfigs]);
    return item;
  };

  const toggleLocalFavorite = (id: string) => {
    persistConfigs(
      localConfigs.map((c) =>
        c.id === id ? { ...c, favorite: !c.favorite, updated_at: new Date().toISOString() } : c,
      ),
    );
  };

  const deleteLocalConfig = (id: string) => {
    persistConfigs(localConfigs.filter((c) => c.id !== id));
  };

  const activeProject =
    projects.find((project) => project.id === activeProjectId) ?? projects[0] ?? DEFAULT_PROJECT;

  const persistProjects = (next: LocalProjectRecord[]) => {
    setProjects(next);
    try {
      window.localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(next.slice(0, 20)));
    } catch {
      // ignore quota errors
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
    persistProjects([project, ...projects]);
    setActiveProjectId(project.id);
    window.localStorage.setItem(ACTIVE_PROJECT_KEY, project.id);
    return project;
  };

  const setActiveProject = (id: string) => {
    if (!projects.some((project) => project.id === id)) return;
    setActiveProjectId(id);
    window.localStorage.setItem(ACTIVE_PROJECT_KEY, id);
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
        activityLog,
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
