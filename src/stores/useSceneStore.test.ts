import { beforeEach, describe, expect, it } from "vitest";
import { getOrderedOutlinerEntries } from "../lib/sceneGraph";
import { parseFiniteNumber, sanitizeTransformPatch, TRANSFORM_BOUNDS } from "../lib/transform";
import { useSceneStore } from "./useSceneStore";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    }
  };
}

describe("useSceneStore & sceneGraph", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: createMemoryStorage() },
      configurable: true,
      writable: true
    });
    useSceneStore.getState().initializeScene({
      sceneId: "test-scene",
      sceneName: "Test Studio",
      starterMode: "sample-room"
    });
  });

  it("initializes sample-room with a group and 5 starter primitives", () => {
    const state = useSceneStore.getState();
    expect(state.nodes).toHaveLength(6);
    expect(state.selectedId).toBe("primitive-studio-cube");

    const entries = getOrderedOutlinerEntries(state.nodes);
    expect(entries[0]?.depth).toBe(0);
    expect(entries[0]?.hasChildren).toBe(true);
    expect(entries[1]?.depth).toBe(1);
  });

  it("initializes blank mode with an empty node list and no selection", () => {
    useSceneStore.getState().initializeScene({
      sceneId: "blank-scene",
      sceneName: "Blank",
      starterMode: "blank"
    });
    const state = useSceneStore.getState();
    expect(state.nodes).toHaveLength(0);
    expect(state.selectedId).toBeNull();
  });

  it("selects valid nodes and ignores unknown node IDs", () => {
    const store = useSceneStore.getState();
    store.selectNode("primitive-glass-sphere");
    expect(useSceneStore.getState().selectedId).toBe("primitive-glass-sphere");

    store.selectNode("non-existent-id");
    expect(useSceneStore.getState().selectedId).toBe("primitive-glass-sphere");

    store.selectNode(null);
    expect(useSceneStore.getState().selectedId).toBeNull();
  });

  it("renames unlocked nodes with trimmed names and rejects empty or locked renames", () => {
    const store = useSceneStore.getState();
    expect(store.renameNode("primitive-studio-cube", "  Main Pedestal  ")).toBe(true);
    expect(useSceneStore.getState().nodes.find((n) => n.id === "primitive-studio-cube")?.name).toBe(
      "Main Pedestal"
    );

    expect(store.renameNode("primitive-studio-cube", "   ")).toBe(false);

    store.toggleLock("primitive-studio-cube");
    expect(store.renameNode("primitive-studio-cube", "Blocked Rename")).toBe(false);
  });

  it("propagates group visibility and lock state to descendants", () => {
    const store = useSceneStore.getState();
    store.toggleVisibility("group-starter-primitives");
    store.toggleLock("group-starter-primitives");

    const entries = getOrderedOutlinerEntries(useSceneStore.getState().nodes);
    const child = entries.find((e) => e.node.id === "primitive-glass-sphere");
    expect(child?.effectivelyVisible).toBe(false);
    expect(child?.effectivelyLocked).toBe(true);

    expect(useSceneStore.getState().deleteNode("primitive-glass-sphere")).toBe(false);
    expect(useSceneStore.getState().renameNode("primitive-glass-sphere", "Nope")).toBe(false);
  });

  it("deletes nodes immutably and cascades deletion for groups while clearing selection", () => {
    const store = useSceneStore.getState();
    store.selectNode("primitive-marker-cone");
    expect(store.deleteNode("primitive-marker-cone")).toBe(true);
    expect(useSceneStore.getState().selectedId).toBeNull();
    expect(useSceneStore.getState().nodes).toHaveLength(5);

    useSceneStore.getState().selectNode("primitive-studio-cube");
    expect(useSceneStore.getState().deleteNode("group-starter-primitives")).toBe(true);
    expect(useSceneStore.getState().nodes).toHaveLength(0);
    expect(useSceneStore.getState().selectedId).toBeNull();
  });

  it("updates node transforms safely, validates bounds, and blocks locked nodes", () => {
    const store = useSceneStore.getState();
    expect(
      store.updateNodeTransform("primitive-studio-cube", {
        position: [2.5, 1.25, -1],
        scale: [0, 200, Number.NaN]
      })
    ).toBe(true);

    const updated = useSceneStore.getState().nodes.find((n) => n.id === "primitive-studio-cube");
    expect(updated?.position).toEqual([2.5, 1.25, -1]);
    // 0 clamped to scaleMin, 200 clamped to scaleMax, NaN falls back to 1
    expect(updated?.scale).toEqual([TRANSFORM_BOUNDS.scaleMin, TRANSFORM_BOUNDS.scaleMax, 1]);

    store.toggleLock("primitive-studio-cube");
    expect(
      store.updateNodeTransform("primitive-studio-cube", {
        position: [10, 10, 10]
      })
    ).toBe(false);
  });

  it("inserts new primitives grounded on y=0 and selects them", () => {
    const store = useSceneStore.getState();
    const id = store.addPrimitive("plane");
    const state = useSceneStore.getState();

    expect(state.selectedId).toBe(id);
    const created = state.nodes.find((n) => n.id === id);
    expect(created?.kind).toBe("mesh");
    if (created?.kind === "mesh") {
      expect(created.primitive).toBe("plane");
      expect(created.position[1]).toBe(0.02);
    }
  });

  it("duplicates unlocked meshes and groups with offset and blocks locked duplicates", () => {
    const store = useSceneStore.getState();
    const copyId = store.duplicateNode("primitive-studio-cube");
    expect(copyId).toBeTruthy();
    const state = useSceneStore.getState();
    expect(state.selectedId).toBe(copyId);
    const copy = state.nodes.find((n) => n.id === copyId);
    expect(copy?.name).toBe("Studio Cube Copy");
    expect(copy?.position[0]).toBeCloseTo(-1.0, 2);

    // Locked object cannot be duplicated
    store.toggleLock("primitive-studio-cube");
    expect(store.duplicateNode("primitive-studio-cube")).toBeNull();
  });

  it("switches transform mode and snap without corrupting selected object transforms", () => {
    const store = useSceneStore.getState();
    const cubeBefore = store.nodes.find((n) => n.id === "primitive-studio-cube");
    const sphereBefore = store.nodes.find((n) => n.id === "primitive-glass-sphere");

    store.setTransformMode("rotate");
    store.toggleSnap();
    store.selectNode("primitive-glass-sphere");
    store.setTransformMode("scale");
    store.selectNode("primitive-studio-cube");

    const cubeAfter = useSceneStore.getState().nodes.find((n) => n.id === "primitive-studio-cube");
    const sphereAfter = useSceneStore
      .getState()
      .nodes.find((n) => n.id === "primitive-glass-sphere");

    expect(cubeAfter?.position).toEqual(cubeBefore?.position);
    expect(sphereAfter?.position).toEqual(sphereBefore?.position);
    expect(useSceneStore.getState().transformMode).toBe("scale");
    expect(useSceneStore.getState().snapEnabled).toBe(true);
  });

  it("parses and sanitizes numeric transform inputs cleanly", () => {
    expect(parseFiniteNumber(" -2.5 ")).toBe(-2.5);
    expect(parseFiniteNumber("-")).toBeNull();
    expect(parseFiniteNumber("Infinity")).toBeNull();

    const sanitized = sanitizeTransformPatch(
      { position: [0, 1, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      { position: [999, Number.NaN, -999] }
    );
    expect(sanitized.position).toEqual([500, 1, -500]);
  });

  it("saves locally and restores full scene data across re-initialization", () => {
    const store = useSceneStore.getState();
    store.renameNode("primitive-studio-cube", "Saved Cube");
    store.updateNodeTransform("primitive-studio-cube", { position: [3.5, 0.55, 1.25] });
    const newId = store.addPrimitive("plane");

    expect(useSceneStore.getState().isDirty).toBe(true);
    expect(useSceneStore.getState().saveToLocal()).toEqual({ ok: true });
    expect(useSceneStore.getState().isDirty).toBe(false);

    // Simulate page reload by re-initializing blank then reloading same sceneId
    useSceneStore.getState().initializeScene({
      sceneId: "other-scene",
      sceneName: "Other",
      starterMode: "blank"
    });
    expect(useSceneStore.getState().nodes).toHaveLength(0);

    useSceneStore.getState().initializeScene({
      sceneId: "test-scene",
      sceneName: "Test Studio",
      starterMode: "sample-room"
    });

    const restored = useSceneStore.getState();
    expect(restored.nodes).toHaveLength(7);
    expect(restored.selectedId).toBe(newId);
    const cube = restored.nodes.find((n) => n.id === "primitive-studio-cube");
    expect(cube?.name).toBe("Saved Cube");
    expect(cube?.position).toEqual([3.5, 0.55, 1.25]);
  });

  it("exports valid JSON, imports valid JSON, and rejects invalid JSON without corrupting state", () => {
    const store = useSceneStore.getState();
    store.addPrimitive("torus");
    const json = store.exportSceneJson();

    store.resetScene();
    expect(useSceneStore.getState().nodes).toHaveLength(6);

    const badImport = useSceneStore.getState().importSceneJson("{invalid-json");
    expect(badImport.ok).toBe(false);
    expect(useSceneStore.getState().nodes).toHaveLength(6);

    const goodImport = useSceneStore.getState().importSceneJson(json);
    expect(goodImport).toEqual({ ok: true });
    expect(useSceneStore.getState().nodes).toHaveLength(7);
  });

  it("persists and recovers unsaved recovery drafts", async () => {
    const store = useSceneStore.getState();
    expect(store.saveToLocal()).toEqual({ ok: true });

    await new Promise((r) => setTimeout(r, 5));
    store.renameNode("primitive-studio-cube", "Recovered Cube");
    store.persistRecoveryDraft();

    // Reload same sceneId
    useSceneStore.getState().initializeScene({
      sceneId: "test-scene",
      sceneName: "Test Studio",
      starterMode: "sample-room"
    });

    expect(useSceneStore.getState().recoveryCandidate).not.toBeNull();
    expect(useSceneStore.getState().restoreRecovery()).toBe(true);
    expect(useSceneStore.getState().nodes.find((n) => n.id === "primitive-studio-cube")?.name).toBe(
      "Recovered Cube"
    );
  });

  it("inserts curated GLB assets, duplicates them, tracks load status, and rejects unknown IDs", () => {
    const store = useSceneStore.getState();
    expect(store.addAssetFromCatalog("non-existent-asset")).toBeNull();

    const assetNodeId = store.addAssetFromCatalog("asset-studio-desk");
    expect(assetNodeId).toBeTruthy();

    const afterAdd = useSceneStore.getState();
    expect(afterAdd.selectedId).toBe(assetNodeId);
    expect(afterAdd.assetLoadStates[assetNodeId!]?.status).toBe("loading");

    const inserted = afterAdd.nodes.find((n) => n.id === assetNodeId);
    expect(inserted?.kind).toBe("asset");
    if (inserted?.kind === "asset") {
      expect(inserted.modelUrl).toBe("/assets/models/studio-desk.glb");
      expect(inserted.license).toBe("CC0-1.0");
      expect(inserted.position[1]).toBe(0);
    }

    store.setAssetLoadState(assetNodeId!, { status: "loaded" });
    expect(useSceneStore.getState().assetLoadStates[assetNodeId!]?.status).toBe("loaded");

    const copyId = store.duplicateNode(assetNodeId!);
    expect(copyId).toBeTruthy();
    const copied = useSceneStore.getState().nodes.find((n) => n.id === copyId);
    expect(copied?.kind).toBe("asset");
    expect(copied?.name).toBe("Modular Studio Desk Copy");
  });

  it("updates material presets, lighting, environment, and camera presets and persists across reload", () => {
    const store = useSceneStore.getState();

    expect(store.applyMaterialPreset("primitive-studio-cube", "anodized-brass")).toBe(true);
    const updatedCube = useSceneStore
      .getState()
      .nodes.find((n) => n.id === "primitive-studio-cube");
    expect(updatedCube?.kind === "mesh" && updatedCube.material.label).toBe("Anodized Brass");
    expect(updatedCube?.kind === "mesh" && updatedCube.material.metalness).toBe(0.9);

    // Locked objects reject material edits
    store.toggleLock("primitive-studio-cube");
    expect(store.updateNodeMaterial("primitive-studio-cube", { color: "#ff0000" })).toBe(false);

    store.applyEnvironmentPreset("evening-amber");
    expect(useSceneStore.getState().environment.backgroundColor).toBe("#120e16");
    expect(useSceneStore.getState().lighting.keyLight.type).toBe("spot");

    store.updateLighting({ keyLight: { intensity: 4.2 } });
    expect(useSceneStore.getState().lighting.keyLight.intensity).toBe(4.2);

    store.applyCameraPreset("top");
    store.updateCamera({ fov: 32, projection: "orthographic" });
    expect(useSceneStore.getState().camera.preset).toBe("top");
    expect(useSceneStore.getState().camera.fov).toBe(32);
    expect(useSceneStore.getState().camera.projection).toBe("orthographic");

    expect(useSceneStore.getState().saveToLocal()).toEqual({ ok: true });

    // Re-initialize from another scene then back to verify full visual persistence
    useSceneStore.getState().initializeScene({
      sceneId: "temp-blank",
      sceneName: "Blank",
      starterMode: "blank"
    });
    useSceneStore.getState().initializeScene({
      sceneId: "test-scene",
      sceneName: "Test Studio",
      starterMode: "sample-room"
    });

    const reloaded = useSceneStore.getState();
    expect(reloaded.environment.backgroundColor).toBe("#120e16");
    expect(reloaded.lighting.keyLight.type).toBe("spot");
    expect(reloaded.lighting.keyLight.intensity).toBe(4.2);
    expect(reloaded.camera.projection).toBe("orthographic");
    expect(reloaded.camera.fov).toBe(32);
  });

  it("applies validated AI scene plans to the store, records history, and reverts cleanly", () => {
    const store = useSceneStore.getState();
    const initialCount = store.nodes.length;

    const applyRes = store.applyAiScenePlan("Add a desk lamp and switch to evening amber", {
      status: "ready",
      provider: "ollama",
      fallbackUsed: false,
      intent: "add",
      summary: "Add Minimal Floor Lamp and switch to Evening Amber mood.",
      warnings: [],
      plan: {
        planId: "plan-ai-test",
        schemaVersion: 1,
        actions: [
          { type: "add", targetKind: "asset", assetId: "asset-floor-lamp", position: [2, 0, 0] },
          { type: "style", environmentPresetId: "evening-amber" }
        ]
      }
    });

    expect(applyRes.ok).toBe(true);
    const afterApply = useSceneStore.getState();
    expect(afterApply.nodes).toHaveLength(initialCount + 1);
    expect(afterApply.environment.backgroundColor).toBe("#120e16");
    expect(afterApply.aiHistory).toHaveLength(1);
    expect(afterApply.aiHistory[0]?.reverted).toBe(false);

    // Undo / revert AI change restores exact pre-AI nodes and mood
    expect(useSceneStore.getState().revertAiPlan("plan-ai-test")).toBe(true);
    const afterUndo = useSceneStore.getState();
    expect(afterUndo.nodes).toHaveLength(initialCount);
    expect(afterUndo.environment.backgroundColor).toBe("#090b10");
    expect(afterUndo.aiHistory[0]?.reverted).toBe(true);
  });

  it("supports multi-step undo/redo across editor commands and enforces history limit", () => {
    const store = useSceneStore.getState();
    const initialCount = store.nodes.length;

    const sphereId = store.addPrimitive("sphere");
    expect(useSceneStore.getState().nodes).toHaveLength(initialCount + 1);

    expect(store.renameNode(sphereId, "Hero Sphere")).toBe(true);
    expect(store.applyMaterialPreset(sphereId, "anodized-brass")).toBe(true);

    // Undo material -> undo rename -> undo addPrimitive
    expect(useSceneStore.getState().undo()).toBe(true);
    const afterUndoMat = useSceneStore.getState().nodes.find((n) => n.id === sphereId);
    expect(afterUndoMat?.kind === "mesh" && afterUndoMat.material.label).not.toBe("Anodized Brass");

    expect(useSceneStore.getState().undo()).toBe(true);
    expect(useSceneStore.getState().nodes.find((n) => n.id === sphereId)?.name).toBe("Sphere");

    expect(useSceneStore.getState().undo()).toBe(true);
    expect(useSceneStore.getState().nodes).toHaveLength(initialCount);

    // Redo forward
    expect(useSceneStore.getState().redo()).toBe(true);
    expect(useSceneStore.getState().nodes).toHaveLength(initialCount + 1);
    expect(useSceneStore.getState().redo()).toBe(true);
    expect(useSceneStore.getState().nodes.find((n) => n.id === sphereId)?.name).toBe("Hero Sphere");

    // Verify history depth cap (40)
    for (let i = 0; i < 48; i += 1) {
      useSceneStore.getState().addPrimitive("cone");
    }
    expect(useSceneStore.getState().historyPast.length).toBeLessThanOrEqual(40);
  });

  it("saves named versions and restores previous checkpoints non-destructively in offline/local mode", async () => {
    const store = useSceneStore.getState();
    const initialCount = store.nodes.length;

    const cp1 = await store.createVersionCheckpoint("Baseline Studio", "manual");
    expect(cp1.ok).toBe(true);
    if (!cp1.ok) return;

    const lampId = store.addAssetFromCatalog("asset-floor-lamp");
    expect(lampId).toBeTruthy();
    expect(useSceneStore.getState().nodes).toHaveLength(initialCount + 1);

    // Restoring Baseline Studio must preserve the lamp state in an auto-backup version!
    const restored = await useSceneStore.getState().restoreSceneVersion(cp1.version.versionId);
    expect(restored.ok).toBe(true);
    expect(useSceneStore.getState().nodes).toHaveLength(initialCount);

    const versions = useSceneStore.getState().versions;
    expect(versions.length).toBeGreaterThanOrEqual(2);
    expect(versions.some((v) => v.kind === "auto" && v.objectCount === initialCount + 1)).toBe(
      true
    );

    // And the restore itself is undoable via Undo stack
    expect(useSceneStore.getState().undo()).toBe(true);
    expect(useSceneStore.getState().nodes).toHaveLength(initialCount + 1);
  });
});
