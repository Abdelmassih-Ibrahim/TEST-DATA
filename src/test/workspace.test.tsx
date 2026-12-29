import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppPrefsProvider } from "@/lib/i18n";
import { WorkspaceProvider, useWorkspace } from "@/lib/workspace-store";
import type { ReactNode } from "react";

function setup() {
  return renderHook(useWorkspace, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <AppPrefsProvider>
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </AppPrefsProvider>
    ),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("local workspace", () => {
  it("keeps all entries from a batch after reloading", () => {
    const hook = setup();
    act(() => {
      for (let index = 0; index < 3; index += 1) {
        const { config, addLocalDataset } = hook.result.current;
        addLocalDataset({
          id: "row-" + index,
          name: "Batch " + index,
          config,
          category: config.category,
          format: "preview",
          record_count: config.count,
          created_at: new Date().toISOString(),
        });
      }
    });
    hook.unmount();
    const reloaded = setup();
    expect(reloaded.result.current.localDatasets.map((ds) => ds.id)).toEqual([
      "row-2",
      "row-1",
      "row-0",
    ]);
  });
  it("isolates history, previews, drafts and saved settings by project and environment", () => {
    const { result } = setup();
    const original = result.current.activeProject.id;
    act(() => result.current.applyCategory("financial"));
    act(() => {
      const { config, saveLocalConfig, addLocalDataset, runGenerate } = result.current;
      const data = runGenerate();
      saveLocalConfig("Finance", config);
      addLocalDataset({
        id: data.id,
        name: "Statements",
        config,
        category: config.category,
        format: "preview",
        record_count: config.count,
        created_at: data.generatedAt,
      });
    });
    act(() => result.current.setActiveEnvironment("staging"));
    expect(result.current.dataset).toBeNull();
    expect(result.current.localDatasets).toHaveLength(0);
    expect(result.current.localConfigs).toHaveLength(0);
    act(() => result.current.createProject("Other"));
    expect(result.current.config.category).toBe("personal");
    expect(result.current.localDatasets).toHaveLength(0);
    expect(result.current.localConfigs).toHaveLength(0);
    act(() => result.current.setActiveProject(original));
    act(() => result.current.setActiveEnvironment("testing"));
    expect(result.current.localDatasets[0]?.name).toBe("Statements");
    expect(result.current.localConfigs[0]?.name).toBe("Finance");
    expect(result.current.config.category).toBe("financial");
  });
  it("prevents changes to saved settings while locked", () => {
    const { result } = setup();
    act(() => result.current.lockActiveEnvironment());
    expect(result.current.readOnly).toBe(true);
    act(() => result.current.saveLocalConfig("Blocked", result.current.config));
    expect(result.current.localConfigs).toHaveLength(0);
    act(() => result.current.unlockActiveEnvironment());
    act(() => result.current.saveLocalConfig("Allowed", result.current.config));
    expect(result.current.localConfigs[0]?.name).toBe("Allowed");
  });
  it("does not claim to save a configuration when the browser is full", () => {
    const { result } = setup();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Quota exceeded");
    });
    act(() => expect(result.current.saveLocalConfig("No space", result.current.config)).toBeNull());
    expect(result.current.localConfigs).toHaveLength(0);
  });
});
