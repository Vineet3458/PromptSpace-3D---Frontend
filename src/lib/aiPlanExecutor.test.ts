import { describe, expect, it } from "vitest";
import { executeScenePlanActions, type SceneVisualSnapshot } from "./aiPlanExecutor";
import { createStarterSceneNodes } from "./starterScene";
import {
  DEFAULT_SCENE_CAMERA,
  DEFAULT_SCENE_ENVIRONMENT,
  DEFAULT_SCENE_LIGHTING
} from "./visualPresets";
import type { ScenePlanResponseDto } from "../types/ai";

function makeBaseState(): SceneVisualSnapshot {
  const nodes = createStarterSceneNodes("sample-room");
  return {
    sceneName: "Study Studio",
    starterMode: "sample-room",
    selectedId: "primitive-studio-cube",
    nodes,
    environment: { ...DEFAULT_SCENE_ENVIRONMENT },
    lighting: {
      ambient: { ...DEFAULT_SCENE_LIGHTING.ambient },
      hemisphere: { ...DEFAULT_SCENE_LIGHTING.hemisphere },
      keyLight: {
        ...DEFAULT_SCENE_LIGHTING.keyLight,
        position: [...DEFAULT_SCENE_LIGHTING.keyLight.position]
      },
      fillLight: {
        ...DEFAULT_SCENE_LIGHTING.fillLight,
        position: [...DEFAULT_SCENE_LIGHTING.fillLight.position]
      }
    },
    camera: {
      ...DEFAULT_SCENE_CAMERA,
      position: [...DEFAULT_SCENE_CAMERA.position],
      target: [...DEFAULT_SCENE_CAMERA.target]
    }
  };
}

describe("aiPlanExecutor", () => {
  it("executes add, edit, replace, remove, and style actions while preserving unrelated nodes", () => {
    const before = makeBaseState();

    const plan: ScenePlanResponseDto = {
      status: "ready",
      provider: "ollama",
      fallbackUsed: false,
      intent: "add",
      summary:
        "Add lamp, move sphere, replace cone with plant, remove torus, and style evening amber.",
      warnings: [],
      plan: {
        planId: "plan-1",
        schemaVersion: 1,
        actions: [
          { type: "add", targetKind: "asset", assetId: "asset-floor-lamp", position: [2, 0, 1] },
          { type: "edit", targetNodeId: "primitive-glass-sphere", position: [3, 1, 0] },
          {
            type: "replace",
            targetNodeId: "primitive-marker-cone",
            preserveTransform: true,
            replacement: { targetKind: "asset", assetId: "asset-potted-plant" }
          },
          { type: "remove", targetNodeId: "primitive-accent-torus" },
          { type: "style", environmentPresetId: "evening-amber", cameraPreset: "front" }
        ]
      }
    };

    const result = executeScenePlanActions(before, "Test composite plan", plan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const { nextState, record } = result;
    expect(record.changes).toHaveLength(6);
    expect(
      nextState.nodes.some((n) => n.kind === "asset" && n.assetId === "asset-floor-lamp")
    ).toBe(true);
    expect(
      nextState.nodes.some((n) => n.kind === "asset" && n.assetId === "asset-potted-plant")
    ).toBe(true);
    expect(nextState.nodes.some((n) => n.id === "primitive-marker-cone")).toBe(false);
    expect(nextState.nodes.some((n) => n.id === "primitive-accent-torus")).toBe(false);
    // Unrelated Studio Cube remains untouched
    expect(nextState.nodes.find((n) => n.id === "primitive-studio-cube")?.position).toEqual(
      before.nodes.find((n) => n.id === "primitive-studio-cube")?.position
    );
    expect(nextState.environment.backgroundColor).toBe("#120e16");
    expect(nextState.camera.preset).toBe("front");
    // Pre-execution snapshot remains untouched for clean undo
    expect(record.snapshotBefore.nodes).toHaveLength(before.nodes.length);
  });

  it("blocks edits targeting locked objects without partial scene corruption", () => {
    const before = makeBaseState();
    before.nodes = before.nodes.map((n) =>
      n.id === "primitive-studio-cube" ? { ...n, locked: true } : n
    );

    const plan: ScenePlanResponseDto = {
      status: "ready",
      provider: "local-heuristic",
      fallbackUsed: false,
      intent: "remove",
      summary: "Remove Studio Cube",
      warnings: [],
      plan: {
        planId: "plan-locked",
        schemaVersion: 1,
        actions: [{ type: "remove", targetNodeId: "primitive-studio-cube" }]
      }
    };

    const result = executeScenePlanActions(before, "Remove cube", plan);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("locked");
    }
  });
});
