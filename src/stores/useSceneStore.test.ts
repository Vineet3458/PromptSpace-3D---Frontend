import { beforeEach, describe, expect, it } from "vitest";
import { getOrderedOutlinerEntries } from "../lib/sceneGraph";
import { parseFiniteNumber, sanitizeTransformPatch, TRANSFORM_BOUNDS } from "../lib/transform";
import { useSceneStore } from "./useSceneStore";

describe("useSceneStore & sceneGraph", () => {
  beforeEach(() => {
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
});
