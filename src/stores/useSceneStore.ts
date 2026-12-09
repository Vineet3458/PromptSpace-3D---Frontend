import { create } from "zustand";
import { buildNodeMap, collectDescendantIds, isEffectivelyLocked } from "../lib/sceneGraph";
import { createStarterSceneNodes } from "../lib/starterScene";
import type { SceneNode } from "../types/scene";

export type StarterSceneMode = "blank" | "sample-room";

interface InitializeSceneInput {
  sceneId: string;
  sceneName: string;
  starterMode: StarterSceneMode;
}

interface SceneStoreState {
  sceneId: string;
  sceneName: string;
  nodes: SceneNode[];
  selectedId: string | null;

  initializeScene: (input: InitializeSceneInput) => void;
  selectNode: (id: string | null) => void;
  renameNode: (id: string, nextName: string) => boolean;
  toggleVisibility: (id: string) => void;
  toggleLock: (id: string) => void;
  deleteNode: (id: string) => boolean;
}

const initialNodes = createStarterSceneNodes("sample-room");

/**
 * Dedicated scene graph store.
 * All mutations go through immutable store actions so viewport and outliner remain synchronized.
 */
export const useSceneStore = create<SceneStoreState>((set, get) => ({
  sceneId: "default-studio",
  sceneName: "Untitled Studio Scene",
  nodes: initialNodes,
  selectedId: initialNodes[1]?.id ?? null,

  initializeScene: ({ sceneId, sceneName, starterMode }) => {
    const nextNodes = createStarterSceneNodes(starterMode);
    set({
      sceneId,
      sceneName,
      nodes: nextNodes,
      selectedId: starterMode === "blank" ? null : (nextNodes[1]?.id ?? null)
    });
  },

  selectNode: (id) => {
    if (id === null) {
      set({ selectedId: null });
      return;
    }
    const exists = get().nodes.some((node) => node.id === id);
    if (!exists) return;
    set({ selectedId: id });
  },

  renameNode: (id, nextName) => {
    const trimmed = nextName.trim();
    if (!trimmed) return false;

    const { nodes } = get();
    const nodeMap = buildNodeMap(nodes);
    if (!nodeMap.has(id) || isEffectivelyLocked(id, nodeMap)) {
      return false;
    }

    set({
      nodes: nodes.map((node) => (node.id === id ? { ...node, name: trimmed } : node))
    });
    return true;
  },

  toggleVisibility: (id) => {
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === id ? { ...node, visible: !node.visible } : node
      )
    }));
  },

  toggleLock: (id) => {
    set((state) => ({
      nodes: state.nodes.map((node) => (node.id === id ? { ...node, locked: !node.locked } : node))
    }));
  },

  deleteNode: (id) => {
    const { nodes, selectedId } = get();
    const nodeMap = buildNodeMap(nodes);
    if (!nodeMap.has(id) || isEffectivelyLocked(id, nodeMap)) {
      return false;
    }

    const idsToRemove = collectDescendantIds(id, nodes);
    const nextNodes = nodes.filter((node) => !idsToRemove.has(node.id));
    const nextSelectedId = selectedId && idsToRemove.has(selectedId) ? null : selectedId;

    set({
      nodes: nextNodes,
      selectedId: nextSelectedId
    });
    return true;
  }
}));
