import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { createDefaultConfig } from "@/lib/generator/defaults";
import { generateDataset } from "@/lib/generator/engine";
import type { GeneratedDataset, GeneratorCategory, GeneratorConfig } from "@/lib/generator/types";

export interface LocalDatasetRecord {
  id: string;
  name: string;
  category: GeneratorCategory;
  record_count: number;
  format: string;
  config: GeneratorConfig;
  created_at: string;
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

interface WorkspaceContextValue {
  config: GeneratorConfig;
  setConfig: (next: GeneratorConfig | ((prev: GeneratorConfig) => GeneratorConfig)) => void;
  applyCategory: (category: GeneratorCategory) => void;
  loadPartialConfig: (category: GeneratorCategory, partial: Partial<GeneratorConfig>) => void;
  dataset: GeneratedDataset | null;
  runGenerate: (override?: GeneratorConfig) => GeneratedDataset;
  localDatasets: LocalDatasetRecord[];
  addLocalDataset: (record: LocalDatasetRecord) => void;
  deleteLocalDataset: (id: string) => void;
  localConfigs: LocalConfigRecord[];
  saveLocalConfig: (name: string, cfg: GeneratorConfig, favorite?: boolean) => LocalConfigRecord;
  toggleLocalFavorite: (id: string) => void;
  deleteLocalConfig: (id: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);
const LOCAL_DATASETS_KEY = "dataforge:local_datasets";
const LOCAL_CONFIGS_KEY = "dataforge:local_configs";

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<GeneratorConfig>(() => createDefaultConfig("personal"));
  const [dataset, setDataset] = useState<GeneratedDataset | null>(null);
  const [localDatasets, setLocalDatasets] = useState<LocalDatasetRecord[]>([]);
  const [localConfigs, setLocalConfigs] = useState<LocalConfigRecord[]>([]);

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
    } catch {
      // ignore corrupted local storage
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
    setDataset(null);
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
    setDataset(null);
  };

  const runGenerate = useCallback((override?: GeneratorConfig) => {
    const active = override ?? config;
    const result = generateDataset(active);
    setDataset(result);
    return result;
  }, [config]);

  const addLocalDataset = (record: LocalDatasetRecord) => {
    persistDatasets([record, ...localDatasets]);
  };

  const deleteLocalDataset = (id: string) => {
    persistDatasets(localDatasets.filter((d) => d.id !== id));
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
      localConfigs.map((c) => (c.id === id ? { ...c, favorite: !c.favorite, updated_at: new Date().toISOString() } : c)),
    );
  };

  const deleteLocalConfig = (id: string) => {
    persistConfigs(localConfigs.filter((c) => c.id !== id));
  };

  return (
    <WorkspaceContext.Provider
      value={{
        config,
        setConfig,
        applyCategory,
        loadPartialConfig,
        dataset,
        runGenerate,
        localDatasets,
        addLocalDataset,
        deleteLocalDataset,
        localConfigs,
        saveLocalConfig,
        toggleLocalFavorite,
        deleteLocalConfig,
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