import { create } from "zustand";
import { buildNodeMap, collectDescendantIds, isEffectivelyLocked } from "../lib/sceneGraph";
import { createStarterSceneNodes } from "../lib/starterScene";
import { PRIMITIVE_PRESETS, sanitizeTransformPatch } from "../lib/transform";
import type { PrimitiveKind, SceneNode, TransformMode, Vec3 } from "../types/scene";

export type StarterSceneMode = "blank" | "sample-room";

interface InitializeSceneInput {
  sceneId: string;
  sceneName: string;
  starterMode: StarterSceneMode;
}

type TransformPatch = Partial<{
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
}>;

interface SceneStoreState {
  sceneId: string;
  sceneName: string;
  nodes: SceneNode[];
  selectedId: string | null;
  transformMode: TransformMode;
  snapEnabled: boolean;

  initializeScene: (input: InitializeSceneInput) => void;
  selectNode: (id: string | null) => void;
  setTransformMode: (mode: TransformMode) => void;
  toggleSnap: () => void;
  renameNode: (id: string, nextName: string) => boolean;
  toggleVisibility: (id: string) => void;
  toggleLock: (id: string) => void;
  updateNodeTransform: (id: string, patch: TransformPatch) => boolean;
  addPrimitive: (primitive: PrimitiveKind) => string;
  duplicateNode: (id: string) => string | null;
  deleteNode: (id: string) => boolean;
}

let idCounter = 1;

function nextNodeId(prefix: string): string {
  idCounter += 1;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

function nextUniqueName(baseName: string, existingNodes: readonly SceneNode[]): string {
  const used = new Set(existingNodes.map((n) => n.name));
  if (!used.has(baseName)) return baseName;

  let index = 2;
  while (used.has(`${baseName} ${index}`)) {
    index += 1;
  }
  return `${baseName} ${index}`;
}

const initialNodes = createStarterSceneNodes("sample-room");

/**
 * Dedicated scene graph store.
 * All mutations go through immutable, validated store actions so viewport,
 * transform gizmos, outliner, and properties inspector remain synchronized.
 */
export const useSceneStore = create<SceneStoreState>((set, get) => ({
  sceneId: "default-studio",
  sceneName: "Untitled Studio Scene",
  nodes: initialNodes,
  selectedId: initialNodes[1]?.id ?? null,
  transformMode: "translate",
  snapEnabled: false,

  initializeScene: ({ sceneId, sceneName, starterMode }) => {
    const nextNodes = createStarterSceneNodes(starterMode);
    set({
      sceneId,
      sceneName,
      nodes: nextNodes,
      selectedId: starterMode === "blank" ? null : (nextNodes[1]?.id ?? null),
      transformMode: "translate"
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

  setTransformMode: (mode) => {
    set({ transformMode: mode });
  },

  toggleSnap: () => {
    set((state) => ({ snapEnabled: !state.snapEnabled }));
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

  updateNodeTransform: (id, patch) => {
    const { nodes } = get();
    const nodeMap = buildNodeMap(nodes);
    const target = nodeMap.get(id);
    if (!target || isEffectivelyLocked(id, nodeMap)) {
      return false;
    }

    const sanitized = sanitizeTransformPatch(target, patch);
    set({
      nodes: nodes.map((node) => (node.id === id ? { ...node, ...sanitized } : node))
    });
    return true;
  },

  addPrimitive: (primitive) => {
    const { nodes } = get();
    const preset = PRIMITIVE_PRESETS[primitive];
    const id = nextNodeId(`primitive-${primitive}`);
    const name = nextUniqueName(preset.defaultName, nodes);

    // Offset slightly based on existing mesh count so consecutive insertions remain visible
    const meshCount = nodes.filter((n) => n.kind === "mesh").length;
    const stepOffset = (meshCount % 4) * 0.45 - 0.65;
    const starterGroup = nodes.find((n) => n.id === "group-starter-primitives");

    const newNode: SceneNode = {
      id,
      name,
      kind: "mesh",
      primitive,
      parentId: starterGroup ? starterGroup.id : null,
      visible: true,
      locked: false,
      position: [Number(stepOffset.toFixed(2)), preset.halfHeight, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      dimensions: preset.dimensions,
      material: {
        color: preset.color,
        roughness: 0.35,
        metalness: 0.15,
        label: preset.materialLabel
      }
    };

    set({
      nodes: [...nodes, newNode],
      selectedId: id
    });
    return id;
  },

  duplicateNode: (id) => {
    const { nodes } = get();
    const nodeMap = buildNodeMap(nodes);
    const source = nodeMap.get(id);
    if (!source || isEffectivelyLocked(id, nodeMap)) {
      return null;
    }

    if (source.kind === "mesh") {
      const duplicateId = nextNodeId(`primitive-${source.primitive}`);
      const duplicate: SceneNode = {
        ...source,
        id: duplicateId,
        name: nextUniqueName(`${source.name} Copy`, nodes),
        locked: false,
        position: [
          Number((source.position[0] + 0.6).toFixed(3)),
          source.position[1],
          Number((source.position[2] + 0.6).toFixed(3))
        ],
        rotation: [...source.rotation],
        scale: [...source.scale],
        material: { ...source.material }
      };

      set({
        nodes: [...nodes, duplicate],
        selectedId: duplicateId
      });
      return duplicateId;
    }

    // Duplicate a group and its descendants with remapped IDs
    const idMap = new Map<string, string>();
    const subtree: SceneNode[] = [source];
    const queue: string[] = [source.id];
    const seen = new Set<string>([source.id]);

    while (queue.length > 0) {
      const currentParentId = queue.shift();
      if (!currentParentId) continue;
      for (const candidate of nodes) {
        if (candidate.parentId === currentParentId && !seen.has(candidate.id)) {
          seen.add(candidate.id);
          subtree.push(candidate);
          queue.push(candidate.id);
        }
      }
    }

    for (const item of subtree) {
      idMap.set(item.id, nextNodeId(item.kind));
    }

    const clonedNodes: SceneNode[] = subtree.map((item) => {
      const clonedId = idMap.get(item.id) ?? nextNodeId(item.kind);
      const isRootClone = item.id === source.id;
      const clonedParentId = isRootClone
        ? item.parentId
        : item.parentId
          ? (idMap.get(item.parentId) ?? null)
          : null;

      const baseClone = {
        ...item,
        id: clonedId,
        name: isRootClone ? nextUniqueName(`${item.name} Copy`, nodes) : item.name,
        parentId: clonedParentId,
        locked: false,
        position: isRootClone
          ? ([
              Number((item.position[0] + 0.6).toFixed(3)),
              item.position[1],
              Number((item.position[2] + 0.6).toFixed(3))
            ] as Vec3)
          : ([...item.position] as Vec3),
        rotation: [...item.rotation] as Vec3,
        scale: [...item.scale] as Vec3
      };

      return item.kind === "mesh"
        ? {
            ...baseClone,
            kind: "mesh",
            primitive: item.primitive,
            dimensions: item.dimensions,
            material: { ...item.material }
          }
        : { ...baseClone, kind: "group" };
    });

    const newRootId = idMap.get(source.id) ?? null;
    set({
      nodes: [...nodes, ...clonedNodes],
      selectedId: newRootId
    });
    return newRootId;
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
