import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { CommandCenterDashboard } from "@/components/CommandCenterDashboard";
import type { DashboardConfiguration, DashboardDataset } from "@/components/CommandCenterDashboard";
import { getCloudOverview } from "@/lib/cloud.functions";
import type { GeneratorCategory } from "@/lib/generator/types";
import { useWorkspace } from "@/lib/workspace-store";
import { useAppPrefs } from "@/lib/i18n";
import { isGeneratorConfig } from "@/lib/test-intelligence/workflows";
import { readChaosReportFromConfig, stripChaosMetadata } from "@/lib/generator/quality";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DataForge — Quality Engineering Command Center" },
      {
        name: "description",
        content:
          "Operational command center for synthetic datasets, test intelligence, QA activity and engineering artifacts.",
      },
      { property: "og:title", content: "DataForge — Quality Engineering Command Center" },
      {
        property: "og:description",
        content:
          "Operational command center for synthetic datasets, test intelligence, QA activity and engineering artifacts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { lang } = useAppPrefs();
  const { user } = useAuth();
  const {
    loadPartialConfig,
    localDatasets,
    localConfigs,
    activityLog,
    activeProject,
    projects,
    setActiveProject,
    dataset,
    isHydrated,
  } = useWorkspace();
  const navigate = useNavigate();

  const cloudQuery = useQuery({
    queryKey: ["cloud-overview", user?.id],
    queryFn: () => getCloudOverview(),
    enabled: Boolean(user),
  });

  const cloudOverview = cloudQuery.data;
  const dataStatus = user
    ? cloudOverview
      ? "ready"
      : cloudQuery.isLoading
        ? "loading"
        : "error"
    : isHydrated
      ? "ready"
      : "loading";

  const datasets: DashboardDataset[] = user
    ? (cloudOverview?.datasets ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        record_count: item.record_count,
        format: item.format,
        config: item.config,
        created_at: item.created_at,
        chaos: readChaosReportFromConfig(item.config),
      }))
    : localDatasets.map((item) => ({ ...item, chaos: item.chaos }));
  const configurations: DashboardConfiguration[] = user
    ? (cloudOverview?.configurations ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        favorite: item.favorite,
        config: item.config,
        updated_at: item.updated_at,
      }))
    : localConfigs;

  const resumeConfig = (category: GeneratorCategory, config: unknown) => {
    const generatorConfig = stripChaosMetadata(config);
    if (!isGeneratorConfig(generatorConfig)) {
      toast.error(
        lang === "sv"
          ? "Den sparade datasetkonfigurationen är ogiltig och kunde inte öppnas."
          : "The saved dataset configuration is invalid and could not be opened.",
      );
      return;
    }
    loadPartialConfig(category, generatorConfig);
    void navigate({ to: "/generate" });
  };

  const apiKeyCount = user && cloudOverview ? cloudOverview.apiKeys.length : undefined;
  const dataError = cloudQuery.error instanceof Error ? cloudQuery.error.message : undefined;

  return (
    <CommandCenterDashboard
      language={lang}
      dataStatus={dataStatus}
      dataError={dataError}
      datasets={datasets}
      configurations={configurations}
      projects={projects}
      activeProject={activeProject}
      setActiveProject={setActiveProject}
      activityLog={activityLog}
      currentDataset={dataset}
      apiKeyCount={apiKeyCount}
      onResumeConfig={resumeConfig}
    />
  );
}
