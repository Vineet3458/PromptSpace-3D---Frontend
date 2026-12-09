import { beforeEach, describe, expect, it } from "vitest";
import { getOrderedOutlinerEntries } from "../lib/sceneGraph";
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

    // Deleting or renaming a child of a locked group is blocked
    expect(useSceneStore.getState().deleteNode("primitive-glass-sphere")).toBe(false);
    expect(useSceneStore.getState().renameNode("primitive-glass-sphere", "Nope")).toBe(false);
  });

  it("deletes nodes immutably and cascades deletion for groups while clearing selection", () => {
    const store = useSceneStore.getState();
    store.selectNode("primitive-marker-cone");
    expect(store.deleteNode("primitive-marker-cone")).toBe(true);
    expect(useSceneStore.getState().selectedId).toBeNull();
    expect(useSceneStore.getState().nodes).toHaveLength(5);

    // Select another child then delete parent group
    useSceneStore.getState().selectNode("primitive-studio-cube");
    expect(useSceneStore.getState().deleteNode("group-starter-primitives")).toBe(true);
    expect(useSceneStore.getState().nodes).toHaveLength(0);
    expect(useSceneStore.getState().selectedId).toBeNull();
  });
});
