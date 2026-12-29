import { useEffect, useState } from "react";
import { useWorkspace } from "@/lib/workspace-store";
import { loadBugReports } from "@/lib/test-intelligence/workflows";
import { planStorageKey, summarizePlan } from "@/lib/test-intelligence/plan-summary";

export function usePlanSummary() {
  const { activeProject } = useWorkspace();
  const key = planStorageKey(activeProject.id, activeProject.environment);
  const [snapshot, setSnapshot] = useState<{
    key: string;
    summary: ReturnType<typeof summarizePlan> | null;
  } | null>(null);
  useEffect(() => {
    const refresh = () => {
      try {
        const qa = JSON.parse(window.localStorage.getItem(key) ?? "null");
        setSnapshot({ key, summary: summarizePlan(qa, loadBugReports()) });
      } catch {
        setSnapshot({ key, summary: null });
      }
    };
    refresh();
    const events = ["dataforge:qa-updated", "dataforge:bugs-updated", "storage"];
    for (const event of events) window.addEventListener(event, refresh);
    return () => {
      for (const event of events) window.removeEventListener(event, refresh);
    };
  }, [key]);
  return snapshot?.key === key ? snapshot.summary : undefined;
}
