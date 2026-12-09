import { create } from "zustand";
import {
  clearRecoverySnapshot,
  loadLocalScene,
  loadRecoverySnapshot,
  saveLocalScene,
  saveRecoverySnapshot
} from "../lib/localPersistence";
import { ApiClientError, getProject, upsertProject } from "../lib/projectsApi";
import { buildNodeMap, collectDescendantIds, isEffectivelyLocked } from "../lib/sceneGraph";
import {
  parseSceneJsonText,
  serializeSceneDocument,
  validateSceneDocument,
  type SceneDocument
} from "../lib/sceneSchema";
import { createStarterSceneNodes } from "../lib/starterScene";
import { findCuratedAssetById } from "../lib/assetCatalog";
import { PRIMITIVE_PRESETS, sanitizeTransformPatch } from "../lib/transform";
import type { PrimitiveKind, SceneNode, TransformMode, Vec3 } from "../types/scene";

export type StarterSceneMode = "blank" | "sample-room";

export type AssetLoadStatus = "loading" | "loaded" | "error";

export interface AssetLoadState {
  status: AssetLoadStatus;
  error?: string;
}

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
  starterMode: StarterSceneMode;
  nodes: SceneNode[];
  selectedId: string | null;
  transformMode: TransformMode;
  snapEnabled: boolean;
  isDirty: boolean;
  isSyncing: boolean;
  syncTarget: "local" | "backend";
  lastSavedAt: string | null;
  storageError: string | null;
  recoveryCandidate: SceneDocument | null;
  assetLoadStates: Record<string, AssetLoadState>;

  initializeScene: (input: InitializeSceneInput) => void;
  loadRemoteScene: (projectId: string) => Promise<void>;
  selectNode: (id: string | null) => void;
  setTransformMode: (mode: TransformMode) => void;
  toggleSnap: () => void;
  renameNode: (id: string, nextName: string) => boolean;
  toggleVisibility: (id: string) => void;
  toggleLock: (id: string) => void;
  updateNodeTransform: (id: string, patch: TransformPatch) => boolean;
  addPrimitive: (primitive: PrimitiveKind) => string;
  addAssetFromCatalog: (assetId: string) => string | null;
  setAssetLoadState: (nodeId: string, state: AssetLoadState) => void;
  duplicateNode: (id: string) => string | null;
  deleteNode: (id: string) => boolean;

  saveToLocal: () => { ok: true } | { ok: false; error: string };
  saveScene: () => Promise<
    | { ok: true; target: "backend" | "local"; reason?: "unauthenticated" | "offline" }
    | { ok: false; error: string }
  >;
  persistRecoveryDraft: () => void;
  restoreRecovery: () => boolean;
  dismissRecovery: () => void;
  importSceneJson: (jsonText: string) => { ok: true } | { ok: false; error: string };
  exportSceneJson: () => string;
  resetScene: () => void;
  clearStorageError: () => void;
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
 * All mutations go through immutable, validated store actions and support
 * versioned local persistence, JSON import/export, reset, and draft recovery.
 */
export const useSceneStore = create<SceneStoreState>((set, get) => ({
  sceneId: "default-studio",
  sceneName: "Untitled Studio Scene",
  starterMode: "sample-room",
  nodes: initialNodes,
  selectedId: initialNodes[1]?.id ?? null,
  transformMode: "translate",
  snapEnabled: false,
  isDirty: false,
  isSyncing: false,
  syncTarget: "local",
  lastSavedAt: null,
  storageError: null,
  recoveryCandidate: null,
  assetLoadStates: {},

  initializeScene: ({ sceneId, sceneName, starterMode }) => {
    const loaded = loadLocalScene(sceneId);
    const draft = loadRecoverySnapshot(sceneId);

    if (loaded.status === "found") {
      const hasNewerDraft = draft !== null && draft.updatedAt > loaded.document.updatedAt;
      set({
        sceneId,
        sceneName: loaded.document.sceneName,
        starterMode: loaded.document.starterMode,
        nodes: loaded.document.nodes,
        selectedId: loaded.document.selectedId,
        transformMode: "translate",
        isDirty: false,
        syncTarget: "local",
        lastSavedAt: loaded.document.updatedAt,
        storageError: null,
        recoveryCandidate: hasNewerDraft ? draft : null
      });
      return;
    }

    const nextNodes = createStarterSceneNodes(starterMode);
    set({
      sceneId,
      sceneName,
      starterMode,
      nodes: nextNodes,
      selectedId: starterMode === "blank" ? null : (nextNodes[1]?.id ?? null),
      transformMode: "translate",
      isDirty: false,
      syncTarget: "local",
      lastSavedAt: null,
      storageError:
        loaded.status === "corrupted"
          ? `Saved scene data could not be loaded (${loaded.error}). Loaded starter scene instead.`
          : null,
      recoveryCandidate: draft,
      assetLoadStates: {}
    });
  },

  loadRemoteScene: async (projectId) => {
    try {
      const remote = await getProject(projectId);
      const current = get();
      // Never clobber edits if user already navigated elsewhere or modified the scene
      if (current.sceneId !== projectId || current.isDirty) {
        return;
      }

      const validated = validateSceneDocument({
        schemaVersion: remote.scene.schemaVersion,
        sceneId: remote.projectId,
        sceneName: remote.name,
        starterMode: remote.scene.starterMode,
        updatedAt: remote.updatedAt,
        selectedId: remote.scene.selectedId,
        nodes: remote.scene.nodes
      });

      if (!validated.ok) {
        set({ storageError: `Backend scene failed validation: ${validated.error}` });
        return;
      }

      const draft = loadRecoverySnapshot(projectId);
      const hasNewerDraft = draft !== null && draft.updatedAt > validated.document.updatedAt;

      set({
        sceneName: validated.document.sceneName,
        starterMode: validated.document.starterMode,
        nodes: validated.document.nodes,
        selectedId: validated.document.selectedId,
        isDirty: false,
        syncTarget: "backend",
        lastSavedAt: validated.document.updatedAt,
        storageError: null,
        recoveryCandidate: hasNewerDraft ? draft : null
      });
    } catch (error) {
      if (
        error instanceof ApiClientError &&
        (error.status === 404 || error.isUnauthorized || error.isOfflineOrDbUnavailable)
      ) {
        return;
      }
      if (error instanceof ApiClientError) {
        set({ storageError: error.message });
      }
    }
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
      nodes: nodes.map((node) => (node.id === id ? { ...node, name: trimmed } : node)),
      isDirty: true
    });
    return true;
  },

  toggleVisibility: (id) => {
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === id ? { ...node, visible: !node.visible } : node
      ),
      isDirty: true
    }));
  },

  toggleLock: (id) => {
    set((state) => ({
      nodes: state.nodes.map((node) => (node.id === id ? { ...node, locked: !node.locked } : node)),
      isDirty: true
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
      nodes: nodes.map((node) => (node.id === id ? { ...node, ...sanitized } : node)),
      isDirty: true
    });
    return true;
  },

  addPrimitive: (primitive) => {
    const { nodes } = get();
    const preset = PRIMITIVE_PRESETS[primitive];
    const id = nextNodeId(`primitive-${primitive}`);
    const name = nextUniqueName(preset.defaultName, nodes);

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
      selectedId: id,
      isDirty: true
    });
    return id;
  },

  addAssetFromCatalog: (assetId) => {
    const asset = findCuratedAssetById(assetId);
    if (!asset) return null;

    const { nodes, assetLoadStates } = get();
    const id = nextNodeId(asset.id);
    const name = nextUniqueName(asset.name, nodes);
    const assetCount = nodes.filter((n) => n.kind === "asset").length;
    const stepX = ((assetCount % 4) - 1.5) * 1.15;
    const stepZ = Math.floor(assetCount / 4) * 1.15 - 0.35;

    const newNode: SceneNode = {
      id,
      name,
      kind: "asset",
      parentId: null,
      visible: true,
      locked: false,
      position: [Number(stepX.toFixed(2)), 0, Number(stepZ.toFixed(2))],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      assetId: asset.id,
      modelUrl: asset.modelUrl,
      format: asset.format,
      dimensions: asset.dimensions,
      source: asset.source,
      license: asset.license,
      attribution: asset.attribution
    };

    set({
      nodes: [...nodes, newNode],
      selectedId: id,
      isDirty: true,
      assetLoadStates: {
        ...assetLoadStates,
        [id]: { status: "loading" }
      }
    });
    return id;
  },

  setAssetLoadState: (nodeId, nextState) => {
    set((state) => {
      const prev = state.assetLoadStates[nodeId];
      if (prev?.status === nextState.status && prev?.error === nextState.error) {
        return state;
      }
      return {
        assetLoadStates: {
          ...state.assetLoadStates,
          [nodeId]: nextState
        }
      };
    });
  },

  duplicateNode: (id) => {
    const { nodes } = get();
    const nodeMap = buildNodeMap(nodes);
    const source = nodeMap.get(id);
    if (!source || isEffectivelyLocked(id, nodeMap)) {
      return null;
    }

    if (source.kind === "mesh" || source.kind === "asset") {
      const duplicateId = nextNodeId(
        source.kind === "mesh" ? `primitive-${source.primitive}` : source.assetId
      );
      const offsetPosition: Vec3 = [
        Number((source.position[0] + 0.6).toFixed(3)),
        source.position[1],
        Number((source.position[2] + 0.6).toFixed(3))
      ];
      const duplicate: SceneNode =
        source.kind === "mesh"
          ? {
              ...source,
              id: duplicateId,
              name: nextUniqueName(`${source.name} Copy`, nodes),
              locked: false,
              position: offsetPosition,
              rotation: [...source.rotation],
              scale: [...source.scale],
              material: { ...source.material }
            }
          : {
              ...source,
              id: duplicateId,
              name: nextUniqueName(`${source.name} Copy`, nodes),
              locked: false,
              position: offsetPosition,
              rotation: [...source.rotation],
              scale: [...source.scale]
            };

      set({
        nodes: [...nodes, duplicate],
        selectedId: duplicateId,
        isDirty: true
      });
      return duplicateId;
    }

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

      if (item.kind === "mesh") {
        return {
          ...baseClone,
          kind: "mesh",
          primitive: item.primitive,
          dimensions: item.dimensions,
          material: { ...item.material }
        };
      }
      if (item.kind === "asset") {
        return {
          ...baseClone,
          kind: "asset",
          assetId: item.assetId,
          modelUrl: item.modelUrl,
          format: item.format,
          dimensions: item.dimensions,
          source: item.source,
          license: item.license,
          attribution: item.attribution
        };
      }
      return { ...baseClone, kind: "group" };
    });

    const newRootId = idMap.get(source.id) ?? null;
    set({
      nodes: [...nodes, ...clonedNodes],
      selectedId: newRootId,
      isDirty: true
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
    const nextAssetLoadStates = Object.fromEntries(
      Object.entries(get().assetLoadStates).filter(([nodeId]) => !idsToRemove.has(nodeId))
    );

    set({
      nodes: nextNodes,
      selectedId: nextSelectedId,
      isDirty: true,
      assetLoadStates: nextAssetLoadStates
    });
    return true;
  },

  saveToLocal: () => {
    const { sceneId, sceneName, starterMode, selectedId, nodes } = get();
    const doc = serializeSceneDocument({
      sceneId,
      sceneName,
      starterMode,
      selectedId,
      nodes
    });

    const result = saveLocalScene(doc);
    if (!result.ok) {
      set({ storageError: result.error });
      return result;
    }

    clearRecoverySnapshot(sceneId);
    set({
      isDirty: false,
      syncTarget: "local",
      lastSavedAt: doc.updatedAt,
      storageError: null,
      recoveryCandidate: null
    });
    return { ok: true };
  },

  saveScene: async () => {
    const { sceneId, sceneName, starterMode, selectedId, nodes } = get();
    const doc = serializeSceneDocument({
      sceneId,
      sceneName,
      starterMode,
      selectedId,
      nodes
    });

    set({ isSyncing: true, storageError: null });
    const localResult = saveLocalScene(doc);

    try {
      const saved = await upsertProject(sceneId, {
        name: doc.sceneName,
        scene: {
          schemaVersion: doc.schemaVersion,
          starterMode: doc.starterMode,
          selectedId: doc.selectedId,
          nodes: doc.nodes,
          updatedAt: doc.updatedAt
        }
      });

      clearRecoverySnapshot(sceneId);
      set({
        isDirty: false,
        isSyncing: false,
        syncTarget: "backend",
        lastSavedAt: saved.updatedAt,
        storageError: null,
        recoveryCandidate: null
      });
      return { ok: true, target: "backend" };
    } catch (error) {
      set({ isSyncing: false });
      if (
        error instanceof ApiClientError &&
        (error.isUnauthorized || error.isOfflineOrDbUnavailable) &&
        localResult.ok
      ) {
        clearRecoverySnapshot(sceneId);
        set({
          isDirty: false,
          syncTarget: "local",
          lastSavedAt: doc.updatedAt,
          storageError: null,
          recoveryCandidate: null
        });
        return {
          ok: true,
          target: "local",
          reason: error.isUnauthorized ? "unauthenticated" : "offline"
        };
      }

      const message =
        error instanceof Error ? error.message : "Failed to save project to backend API.";
      set({ storageError: message });
      return { ok: false, error: message };
    }
  },

  persistRecoveryDraft: () => {
    const { sceneId, sceneName, starterMode, selectedId, nodes, isDirty } = get();
    if (!isDirty) return;

    const doc = serializeSceneDocument({
      sceneId,
      sceneName,
      starterMode,
      selectedId,
      nodes
    });
    saveRecoverySnapshot(doc);
  },

  restoreRecovery: () => {
    const { recoveryCandidate, sceneId } = get();
    if (!recoveryCandidate) return false;

    clearRecoverySnapshot(sceneId);
    set({
      nodes: recoveryCandidate.nodes,
      selectedId: recoveryCandidate.selectedId,
      starterMode: recoveryCandidate.starterMode,
      isDirty: true,
      recoveryCandidate: null,
      storageError: null
    });
    return true;
  },

  dismissRecovery: () => {
    clearRecoverySnapshot(get().sceneId);
    set({ recoveryCandidate: null });
  },

  importSceneJson: (jsonText) => {
    const result = parseSceneJsonText(jsonText);
    if (!result.ok) {
      return result;
    }

    set({
      nodes: result.document.nodes,
      selectedId: result.document.selectedId,
      starterMode: result.document.starterMode,
      isDirty: true,
      storageError: null,
      recoveryCandidate: null
    });
    return { ok: true };
  },

  exportSceneJson: () => {
    const { sceneId, sceneName, starterMode, selectedId, nodes } = get();
    const doc = serializeSceneDocument({
      sceneId,
      sceneName,
      starterMode,
      selectedId,
      nodes
    });
    return JSON.stringify(doc, null, 2);
  },

  resetScene: () => {
    const { sceneId, starterMode, lastSavedAt } = get();
    const nextNodes = createStarterSceneNodes(starterMode);
    clearRecoverySnapshot(sceneId);
    set({
      nodes: nextNodes,
      selectedId: starterMode === "blank" ? null : (nextNodes[1]?.id ?? null),
      transformMode: "translate",
      isDirty: lastSavedAt !== null,
      storageError: null,
      recoveryCandidate: null,
      assetLoadStates: {}
    });
  },

  clearStorageError: () => {
    set({ storageError: null });
  }
}));
