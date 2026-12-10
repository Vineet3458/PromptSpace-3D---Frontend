import { create } from "zustand";
import {
  clearRecoverySnapshot,
  listLocalVersions,
  loadLocalScene,
  loadRecoverySnapshot,
  restoreLocalVersionNonDestructive,
  saveLocalScene,
  saveLocalVersion,
  saveRecoverySnapshot
} from "../lib/localPersistence";
import {
  ApiClientError,
  createProjectVersion,
  getProject,
  listProjectVersions,
  restoreProjectVersion,
  upsertProject
} from "../lib/projectsApi";
import {
  MAX_HISTORY_DEPTH,
  appendHistoryEntry,
  captureSceneHistorySnapshot,
  type SceneHistoryEntry
} from "../lib/sceneHistory";
import { buildNodeMap, collectDescendantIds, isEffectivelyLocked } from "../lib/sceneGraph";
import {
  parseSceneJsonText,
  serializeSceneDocument,
  validateSceneDocument,
  type SceneDocument
} from "../lib/sceneSchema";
import { createStarterSceneNodes } from "../lib/starterScene";
import { findCuratedAssetById } from "../lib/assetCatalog";
import { executeScenePlanActions, type AiAppliedRecord } from "../lib/aiPlanExecutor";
import { PRIMITIVE_PRESETS, sanitizeTransformPatch } from "../lib/transform";
import type { ProjectVersionSummaryDto } from "../types/api";
import type { ScenePlanResponseDto } from "../types/ai";
import type { Generated3dAssetDto } from "../types/jobs";
import {
  CAMERA_VIEW_PRESETS,
  cloneSceneCamera,
  cloneSceneEnvironment,
  cloneSceneLighting,
  DEFAULT_SCENE_CAMERA,
  DEFAULT_SCENE_ENVIRONMENT,
  DEFAULT_SCENE_LIGHTING,
  ENVIRONMENT_PRESETS,
  MATERIAL_PRESETS
} from "../lib/visualPresets";
import type {
  CameraViewPresetId,
  PrimitiveKind,
  SceneCameraSettings,
  SceneEnvironmentSettings,
  SceneLightingSettings,
  SceneMaterial,
  SceneNode,
  TransformMode,
  Vec3
} from "../types/scene";

function clampFinite(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function isValidHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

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
  environment: SceneEnvironmentSettings;
  lighting: SceneLightingSettings;
  camera: SceneCameraSettings;
  cameraSyncNonce: number;
  aiHistory: AiAppliedRecord[];
  historyPast: SceneHistoryEntry[];
  historyFuture: SceneHistoryEntry[];
  versions: ProjectVersionSummaryDto[];
  isLoadingVersions: boolean;
  isSavingVersion: boolean;
  versionError: string | null;

  initializeScene: (input: InitializeSceneInput) => void;
  loadRemoteScene: (projectId: string) => Promise<void>;
  selectNode: (id: string | null) => void;
  setTransformMode: (mode: TransformMode) => void;
  toggleSnap: () => void;
  renameNode: (id: string, nextName: string) => boolean;
  toggleVisibility: (id: string) => void;
  toggleLock: (id: string) => void;
  updateNodeTransform: (id: string, patch: TransformPatch) => boolean;
  updateNodeMaterial: (id: string, patch: Partial<SceneMaterial>) => boolean;
  clearAssetMaterial: (id: string) => boolean;
  applyMaterialPreset: (id: string, presetId: string) => boolean;
  updateEnvironment: (patch: Partial<SceneEnvironmentSettings>) => void;
  applyEnvironmentPreset: (presetId: string) => void;
  updateLighting: (patch: {
    ambient?: Partial<SceneLightingSettings["ambient"]>;
    hemisphere?: Partial<SceneLightingSettings["hemisphere"]>;
    keyLight?: Partial<SceneLightingSettings["keyLight"]>;
    fillLight?: Partial<SceneLightingSettings["fillLight"]>;
  }) => void;
  updateCamera: (
    patch: Partial<SceneCameraSettings>,
    options?: { applyToViewport?: boolean; markDirty?: boolean }
  ) => void;
  applyCameraPreset: (presetId: Exclude<CameraViewPresetId, "custom">) => void;
  addPrimitive: (primitive: PrimitiveKind) => string;
  addAssetFromCatalog: (assetId: string) => string | null;
  addGeneratedAssetNode: (asset: Generated3dAssetDto) => string;
  setAssetLoadState: (nodeId: string, state: AssetLoadState) => void;
  duplicateNode: (id: string) => string | null;
  deleteNode: (id: string) => boolean;
  applyAiScenePlan: (
    prompt: string,
    planResponse: ScenePlanResponseDto
  ) => { ok: true; record: AiAppliedRecord } | { ok: false; error: string };
  revertAiPlan: (planId?: string) => boolean;
  undo: () => boolean;
  redo: () => boolean;
  loadVersions: () => Promise<void>;
  createVersionCheckpoint: (
    label: string,
    kind?: "manual" | "auto"
  ) => Promise<{ ok: true; version: ProjectVersionSummaryDto } | { ok: false; error: string }>;
  restoreSceneVersion: (
    versionId: string
  ) => Promise<{ ok: true; backupLabel?: string } | { ok: false; error: string }>;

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

function createPlacedAssetNode(
  existingNodes: readonly SceneNode[],
  assetMeta: {
    assetId: string;
    name: string;
    modelUrl: string;
    format: "glb";
    dimensions: string;
    source: string;
    license: string;
    attribution: string;
  }
): SceneNode {
  const id = nextNodeId(assetMeta.assetId);
  const name = nextUniqueName(assetMeta.name, existingNodes);
  const assetCount = existingNodes.filter((n) => n.kind === "asset").length;
  const stepX = ((assetCount % 4) - 1.5) * 1.15;
  const stepZ = Math.floor(assetCount / 4) * 1.15 - 0.35;

  return {
    id,
    name,
    kind: "asset",
    parentId: null,
    visible: true,
    locked: false,
    position: [Number(stepX.toFixed(2)), 0, Number(stepZ.toFixed(2))],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    assetId: assetMeta.assetId,
    modelUrl: assetMeta.modelUrl,
    format: assetMeta.format,
    dimensions: assetMeta.dimensions,
    source: assetMeta.source,
    license: assetMeta.license,
    attribution: assetMeta.attribution
  };
}

function buildHistoryPatch(
  state: SceneStoreState,
  label: string,
  coalesceKey?: string
): { historyPast: SceneHistoryEntry[]; historyFuture: SceneHistoryEntry[] } {
  return {
    historyPast: appendHistoryEntry(state.historyPast, {
      label,
      coalesceKey,
      snapshot: captureSceneHistorySnapshot(state)
    }),
    historyFuture: []
  };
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
  environment: cloneSceneEnvironment(DEFAULT_SCENE_ENVIRONMENT),
  lighting: cloneSceneLighting(DEFAULT_SCENE_LIGHTING),
  camera: cloneSceneCamera(DEFAULT_SCENE_CAMERA),
  cameraSyncNonce: 0,
  aiHistory: [],
  historyPast: [],
  historyFuture: [],
  versions: [],
  isLoadingVersions: false,
  isSavingVersion: false,
  versionError: null,

  initializeScene: ({ sceneId, sceneName, starterMode }) => {
    const loaded = loadLocalScene(sceneId);
    const draft = loadRecoverySnapshot(sceneId);
    const localVersions = listLocalVersions(sceneId);

    if (loaded.status === "found") {
      const hasNewerDraft = draft !== null && draft.updatedAt > loaded.document.updatedAt;
      set((state) => ({
        sceneId,
        sceneName: loaded.document.sceneName,
        starterMode: loaded.document.starterMode,
        nodes: loaded.document.nodes,
        selectedId: loaded.document.selectedId,
        environment: cloneSceneEnvironment(loaded.document.environment),
        lighting: cloneSceneLighting(loaded.document.lighting),
        camera: cloneSceneCamera(loaded.document.camera),
        cameraSyncNonce: state.cameraSyncNonce + 1,
        transformMode: "translate",
        isDirty: false,
        syncTarget: "local",
        lastSavedAt: loaded.document.updatedAt,
        storageError: null,
        recoveryCandidate: hasNewerDraft ? draft : null,
        aiHistory: [],
        historyPast: [],
        historyFuture: [],
        versions: localVersions,
        versionError: null
      }));
      return;
    }

    const nextNodes = createStarterSceneNodes(starterMode);
    set((state) => ({
      sceneId,
      sceneName,
      starterMode,
      nodes: nextNodes,
      selectedId: starterMode === "blank" ? null : (nextNodes[1]?.id ?? null),
      environment: cloneSceneEnvironment(DEFAULT_SCENE_ENVIRONMENT),
      lighting: cloneSceneLighting(DEFAULT_SCENE_LIGHTING),
      camera: cloneSceneCamera(DEFAULT_SCENE_CAMERA),
      cameraSyncNonce: state.cameraSyncNonce + 1,
      transformMode: "translate",
      isDirty: false,
      syncTarget: "local",
      lastSavedAt: null,
      storageError:
        loaded.status === "corrupted"
          ? `Saved scene data could not be loaded (${loaded.error}). Loaded starter scene instead.`
          : null,
      recoveryCandidate: draft,
      assetLoadStates: {},
      aiHistory: [],
      historyPast: [],
      historyFuture: [],
      versions: localVersions,
      versionError: null
    }));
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
        nodes: remote.scene.nodes,
        environment: remote.scene.environment,
        lighting: remote.scene.lighting,
        camera: remote.scene.camera
      });

      if (!validated.ok) {
        set({ storageError: `Backend scene failed validation: ${validated.error}` });
        return;
      }

      const draft = loadRecoverySnapshot(projectId);
      const hasNewerDraft = draft !== null && draft.updatedAt > validated.document.updatedAt;

      set((state) => ({
        sceneName: validated.document.sceneName,
        starterMode: validated.document.starterMode,
        nodes: validated.document.nodes,
        selectedId: validated.document.selectedId,
        environment: cloneSceneEnvironment(validated.document.environment),
        lighting: cloneSceneLighting(validated.document.lighting),
        camera: cloneSceneCamera(validated.document.camera),
        cameraSyncNonce: state.cameraSyncNonce + 1,
        isDirty: false,
        syncTarget: "backend",
        lastSavedAt: validated.document.updatedAt,
        storageError: null,
        recoveryCandidate: hasNewerDraft ? draft : null
      }));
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

    const state = get();
    const { nodes } = state;
    const nodeMap = buildNodeMap(nodes);
    if (!nodeMap.has(id) || isEffectivelyLocked(id, nodeMap)) {
      return false;
    }

    set({
      ...buildHistoryPatch(state, `Rename to ${trimmed}`),
      nodes: nodes.map((node) => (node.id === id ? { ...node, name: trimmed } : node)),
      isDirty: true
    });
    return true;
  },

  toggleVisibility: (id) => {
    set((state) => ({
      ...buildHistoryPatch(state, "Toggle visibility"),
      nodes: state.nodes.map((node) =>
        node.id === id ? { ...node, visible: !node.visible } : node
      ),
      isDirty: true
    }));
  },

  toggleLock: (id) => {
    set((state) => ({
      ...buildHistoryPatch(state, "Toggle lock"),
      nodes: state.nodes.map((node) => (node.id === id ? { ...node, locked: !node.locked } : node)),
      isDirty: true
    }));
  },

  updateNodeTransform: (id, patch) => {
    const state = get();
    const { nodes } = state;
    const nodeMap = buildNodeMap(nodes);
    const target = nodeMap.get(id);
    if (!target || isEffectivelyLocked(id, nodeMap)) {
      return false;
    }

    const sanitized = sanitizeTransformPatch(target, patch);
    set({
      ...buildHistoryPatch(state, `Transform ${target.name}`, `transform:${id}`),
      nodes: nodes.map((node) => (node.id === id ? { ...node, ...sanitized } : node)),
      isDirty: true
    });
    return true;
  },

  updateNodeMaterial: (id, patch) => {
    const state = get();
    const { nodes } = state;
    const nodeMap = buildNodeMap(nodes);
    const target = nodeMap.get(id);
    if (!target || target.kind === "group" || isEffectivelyLocked(id, nodeMap)) {
      return false;
    }

    const baseMaterial: SceneMaterial = target.material ?? {
      color: "#cbd5e1",
      roughness: 0.5,
      metalness: 0.1,
      label: "Custom Override"
    };

    const nextMaterial: SceneMaterial = {
      color: patch.color && isValidHexColor(patch.color) ? patch.color : baseMaterial.color,
      roughness:
        patch.roughness !== undefined
          ? clampFinite(patch.roughness, 0, 1, baseMaterial.roughness)
          : baseMaterial.roughness,
      metalness:
        patch.metalness !== undefined
          ? clampFinite(patch.metalness, 0, 1, baseMaterial.metalness)
          : baseMaterial.metalness,
      label: patch.label?.trim() ? patch.label.trim().slice(0, 80) : baseMaterial.label
    };

    set({
      ...buildHistoryPatch(state, `Style ${target.name}`, `material:${id}`),
      nodes: nodes.map((node) =>
        node.id === id && node.kind !== "group" ? { ...node, material: nextMaterial } : node
      ),
      isDirty: true
    });
    return true;
  },

  clearAssetMaterial: (id) => {
    const state = get();
    const { nodes } = state;
    const nodeMap = buildNodeMap(nodes);
    const target = nodeMap.get(id);
    if (!target || target.kind !== "asset" || isEffectivelyLocked(id, nodeMap)) {
      return false;
    }
    set({
      ...buildHistoryPatch(state, `Reset ${target.name} material`),
      nodes: nodes.map((node) => {
        if (node.id !== id || node.kind !== "asset") return node;
        const copy = { ...node };
        delete copy.material;
        return copy;
      }),
      isDirty: true
    });
    return true;
  },

  applyMaterialPreset: (id, presetId) => {
    const preset = MATERIAL_PRESETS.find((item) => item.id === presetId);
    if (!preset) return false;
    return get().updateNodeMaterial(id, preset.material);
  },

  updateEnvironment: (patch) => {
    set((state) => {
      const prev = state.environment;
      return {
        ...buildHistoryPatch(state, "Update environment", "environment"),
        environment: {
          backgroundColor:
            patch.backgroundColor && isValidHexColor(patch.backgroundColor)
              ? patch.backgroundColor
              : prev.backgroundColor,
          groundColor:
            patch.groundColor && isValidHexColor(patch.groundColor)
              ? patch.groundColor
              : prev.groundColor,
          fogEnabled: patch.fogEnabled ?? prev.fogEnabled,
          fogColor:
            patch.fogColor && isValidHexColor(patch.fogColor) ? patch.fogColor : prev.fogColor,
          fogNear:
            patch.fogNear !== undefined
              ? clampFinite(patch.fogNear, 1, 120, prev.fogNear)
              : prev.fogNear,
          fogFar:
            patch.fogFar !== undefined
              ? clampFinite(patch.fogFar, 5, 240, prev.fogFar)
              : prev.fogFar
        },
        isDirty: true
      };
    });
  },

  applyEnvironmentPreset: (presetId) => {
    const preset = ENVIRONMENT_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    set((state) => ({
      ...buildHistoryPatch(state, `Apply mood ${preset.label}`),
      environment: cloneSceneEnvironment(preset.environment),
      lighting: cloneSceneLighting(preset.lighting),
      isDirty: true
    }));
  },

  updateLighting: (patch) => {
    set((state) => {
      const prev = state.lighting;
      return {
        ...buildHistoryPatch(state, "Update lighting", "lighting"),
        lighting: {
          ambient: patch.ambient
            ? {
                enabled: patch.ambient.enabled ?? prev.ambient.enabled,
                color:
                  patch.ambient.color && isValidHexColor(patch.ambient.color)
                    ? patch.ambient.color
                    : prev.ambient.color,
                intensity:
                  patch.ambient.intensity !== undefined
                    ? clampFinite(patch.ambient.intensity, 0, 3, prev.ambient.intensity)
                    : prev.ambient.intensity
              }
            : prev.ambient,
          hemisphere: patch.hemisphere
            ? {
                enabled: patch.hemisphere.enabled ?? prev.hemisphere.enabled,
                skyColor:
                  patch.hemisphere.skyColor && isValidHexColor(patch.hemisphere.skyColor)
                    ? patch.hemisphere.skyColor
                    : prev.hemisphere.skyColor,
                groundColor:
                  patch.hemisphere.groundColor && isValidHexColor(patch.hemisphere.groundColor)
                    ? patch.hemisphere.groundColor
                    : prev.hemisphere.groundColor,
                intensity:
                  patch.hemisphere.intensity !== undefined
                    ? clampFinite(patch.hemisphere.intensity, 0, 3, prev.hemisphere.intensity)
                    : prev.hemisphere.intensity
              }
            : prev.hemisphere,
          keyLight: patch.keyLight
            ? {
                type: patch.keyLight.type ?? prev.keyLight.type,
                enabled: patch.keyLight.enabled ?? prev.keyLight.enabled,
                color:
                  patch.keyLight.color && isValidHexColor(patch.keyLight.color)
                    ? patch.keyLight.color
                    : prev.keyLight.color,
                intensity:
                  patch.keyLight.intensity !== undefined
                    ? clampFinite(patch.keyLight.intensity, 0, 5, prev.keyLight.intensity)
                    : prev.keyLight.intensity,
                position: patch.keyLight.position
                  ? ([
                      clampFinite(patch.keyLight.position[0], -80, 80, prev.keyLight.position[0]),
                      clampFinite(patch.keyLight.position[1], 0.2, 80, prev.keyLight.position[1]),
                      clampFinite(patch.keyLight.position[2], -80, 80, prev.keyLight.position[2])
                    ] as Vec3)
                  : prev.keyLight.position,
                castShadow: patch.keyLight.castShadow ?? prev.keyLight.castShadow
              }
            : prev.keyLight,
          fillLight: patch.fillLight
            ? {
                enabled: patch.fillLight.enabled ?? prev.fillLight.enabled,
                color:
                  patch.fillLight.color && isValidHexColor(patch.fillLight.color)
                    ? patch.fillLight.color
                    : prev.fillLight.color,
                intensity:
                  patch.fillLight.intensity !== undefined
                    ? clampFinite(patch.fillLight.intensity, 0, 3, prev.fillLight.intensity)
                    : prev.fillLight.intensity,
                position: patch.fillLight.position
                  ? ([
                      clampFinite(patch.fillLight.position[0], -80, 80, prev.fillLight.position[0]),
                      clampFinite(patch.fillLight.position[1], 0.2, 80, prev.fillLight.position[1]),
                      clampFinite(patch.fillLight.position[2], -80, 80, prev.fillLight.position[2])
                    ] as Vec3)
                  : prev.fillLight.position
              }
            : prev.fillLight
        },
        isDirty: true
      };
    });
  },

  updateCamera: (patch, options) => {
    const applyToViewport = options?.applyToViewport ?? true;
    const markDirty = options?.markDirty ?? true;
    set((state) => {
      const prev = state.camera;
      const nextCamera: SceneCameraSettings = {
        projection: patch.projection ?? prev.projection,
        fov: patch.fov !== undefined ? clampFinite(patch.fov, 20, 90, prev.fov) : prev.fov,
        orthoZoom:
          patch.orthoZoom !== undefined
            ? clampFinite(patch.orthoZoom, 20, 200, prev.orthoZoom)
            : prev.orthoZoom,
        preset: patch.preset ?? prev.preset,
        position: patch.position
          ? ([
              clampFinite(patch.position[0], -200, 200, prev.position[0]),
              clampFinite(patch.position[1], -200, 200, prev.position[1]),
              clampFinite(patch.position[2], -200, 200, prev.position[2])
            ] as Vec3)
          : prev.position,
        target: patch.target
          ? ([
              clampFinite(patch.target[0], -200, 200, prev.target[0]),
              clampFinite(patch.target[1], -200, 200, prev.target[1]),
              clampFinite(patch.target[2], -200, 200, prev.target[2])
            ] as Vec3)
          : prev.target
      };

      return {
        ...(markDirty ? buildHistoryPatch(state, "Update camera", "camera") : {}),
        camera: nextCamera,
        cameraSyncNonce: applyToViewport ? state.cameraSyncNonce + 1 : state.cameraSyncNonce,
        isDirty: markDirty ? true : state.isDirty
      };
    });
  },

  applyCameraPreset: (presetId) => {
    const preset = CAMERA_VIEW_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    get().updateCamera({
      preset: preset.id,
      position: [...preset.position] as Vec3,
      target: [...preset.target] as Vec3
    });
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

    const state = get();
    set({
      ...buildHistoryPatch(state, `Add ${preset.defaultName}`),
      nodes: [...nodes, newNode],
      selectedId: id,
      isDirty: true
    });
    return id;
  },

  addAssetFromCatalog: (assetId) => {
    const asset = findCuratedAssetById(assetId);
    if (!asset) return null;

    const state = get();
    const { nodes, assetLoadStates } = state;
    const newNode = createPlacedAssetNode(nodes, {
      assetId: asset.id,
      name: asset.name,
      modelUrl: asset.modelUrl,
      format: asset.format,
      dimensions: asset.dimensions,
      source: asset.source,
      license: asset.license,
      attribution: asset.attribution
    });

    set({
      ...buildHistoryPatch(state, `Add ${asset.name}`),
      nodes: [...nodes, newNode],
      selectedId: newNode.id,
      isDirty: true,
      assetLoadStates: {
        ...assetLoadStates,
        [newNode.id]: { status: "loading" }
      }
    });
    return newNode.id;
  },

  addGeneratedAssetNode: (asset) => {
    const state = get();
    const { nodes, assetLoadStates } = state;
    const newNode = createPlacedAssetNode(nodes, {
      assetId: asset.assetId,
      name: asset.name,
      modelUrl: asset.modelUrl,
      format: asset.format,
      dimensions: asset.dimensions,
      source: asset.source,
      license: asset.license,
      attribution: asset.attribution
    });

    set({
      ...buildHistoryPatch(state, `Add generated ${asset.name}`),
      nodes: [...nodes, newNode],
      selectedId: newNode.id,
      isDirty: true,
      assetLoadStates: {
        ...assetLoadStates,
        [newNode.id]: { status: "loading" }
      }
    });
    return newNode.id;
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

      const state = get();
      set({
        ...buildHistoryPatch(state, `Duplicate ${source.name}`),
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
          attribution: item.attribution,
          ...(item.material ? { material: { ...item.material } } : {})
        };
      }
      return { ...baseClone, kind: "group" };
    });

    const newRootId = idMap.get(source.id) ?? null;
    const state = get();
    set({
      ...buildHistoryPatch(state, `Duplicate ${source.name}`),
      nodes: [...nodes, ...clonedNodes],
      selectedId: newRootId,
      isDirty: true
    });
    return newRootId;
  },

  deleteNode: (id) => {
    const state = get();
    const { nodes, selectedId } = state;
    const nodeMap = buildNodeMap(nodes);
    const targetNode = nodeMap.get(id);
    if (!targetNode || isEffectivelyLocked(id, nodeMap)) {
      return false;
    }

    const idsToRemove = collectDescendantIds(id, nodes);
    const nextNodes = nodes.filter((node) => !idsToRemove.has(node.id));
    const nextSelectedId = selectedId && idsToRemove.has(selectedId) ? null : selectedId;
    const nextAssetLoadStates = Object.fromEntries(
      Object.entries(state.assetLoadStates).filter(([nodeId]) => !idsToRemove.has(nodeId))
    );

    set({
      ...buildHistoryPatch(state, `Delete ${targetNode.name}`),
      nodes: nextNodes,
      selectedId: nextSelectedId,
      isDirty: true,
      assetLoadStates: nextAssetLoadStates
    });
    return true;
  },

  saveToLocal: () => {
    const { sceneId, sceneName, starterMode, selectedId, nodes, environment, lighting, camera } =
      get();
    const doc = serializeSceneDocument({
      sceneId,
      sceneName,
      starterMode,
      selectedId,
      nodes,
      environment,
      lighting,
      camera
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
    const { sceneId, sceneName, starterMode, selectedId, nodes, environment, lighting, camera } =
      get();
    const doc = serializeSceneDocument({
      sceneId,
      sceneName,
      starterMode,
      selectedId,
      nodes,
      environment,
      lighting,
      camera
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
          environment: doc.environment,
          lighting: doc.lighting,
          camera: doc.camera,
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
    const {
      sceneId,
      sceneName,
      starterMode,
      selectedId,
      nodes,
      environment,
      lighting,
      camera,
      isDirty
    } = get();
    if (!isDirty) return;

    const doc = serializeSceneDocument({
      sceneId,
      sceneName,
      starterMode,
      selectedId,
      nodes,
      environment,
      lighting,
      camera
    });
    saveRecoverySnapshot(doc);
  },

  restoreRecovery: () => {
    const { recoveryCandidate, sceneId } = get();
    if (!recoveryCandidate) return false;

    clearRecoverySnapshot(sceneId);
    set((state) => ({
      nodes: recoveryCandidate.nodes,
      selectedId: recoveryCandidate.selectedId,
      starterMode: recoveryCandidate.starterMode,
      environment: cloneSceneEnvironment(recoveryCandidate.environment),
      lighting: cloneSceneLighting(recoveryCandidate.lighting),
      camera: cloneSceneCamera(recoveryCandidate.camera),
      cameraSyncNonce: state.cameraSyncNonce + 1,
      isDirty: true,
      recoveryCandidate: null,
      storageError: null
    }));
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

    set((state) => ({
      ...buildHistoryPatch(state, "Import JSON"),
      nodes: result.document.nodes,
      selectedId: result.document.selectedId,
      starterMode: result.document.starterMode,
      environment: cloneSceneEnvironment(result.document.environment),
      lighting: cloneSceneLighting(result.document.lighting),
      camera: cloneSceneCamera(result.document.camera),
      cameraSyncNonce: state.cameraSyncNonce + 1,
      isDirty: true,
      storageError: null,
      recoveryCandidate: null
    }));
    return { ok: true };
  },

  exportSceneJson: () => {
    const { sceneId, sceneName, starterMode, selectedId, nodes, environment, lighting, camera } =
      get();
    const doc = serializeSceneDocument({
      sceneId,
      sceneName,
      starterMode,
      selectedId,
      nodes,
      environment,
      lighting,
      camera
    });
    return JSON.stringify(doc, null, 2);
  },

  resetScene: () => {
    const { sceneId, starterMode, lastSavedAt } = get();
    const nextNodes = createStarterSceneNodes(starterMode);
    clearRecoverySnapshot(sceneId);
    set((state) => ({
      ...buildHistoryPatch(state, "Reset scene"),
      nodes: nextNodes,
      selectedId: starterMode === "blank" ? null : (nextNodes[1]?.id ?? null),
      environment: cloneSceneEnvironment(DEFAULT_SCENE_ENVIRONMENT),
      lighting: cloneSceneLighting(DEFAULT_SCENE_LIGHTING),
      camera: cloneSceneCamera(DEFAULT_SCENE_CAMERA),
      cameraSyncNonce: state.cameraSyncNonce + 1,
      transformMode: "translate",
      isDirty: lastSavedAt !== null,
      storageError: null,
      recoveryCandidate: null,
      assetLoadStates: {},
      aiHistory: []
    }));
  },

  applyAiScenePlan: (prompt, planResponse) => {
    const state = get();
    const result = executeScenePlanActions(
      {
        sceneName: state.sceneName,
        starterMode: state.starterMode,
        selectedId: state.selectedId,
        nodes: state.nodes,
        environment: state.environment,
        lighting: state.lighting,
        camera: state.camera
      },
      prompt,
      planResponse
    );

    if (!result.ok) {
      return result;
    }

    set((prev) => ({
      ...buildHistoryPatch(prev, `AI: ${result.record.summary}`),
      sceneName: result.nextState.sceneName,
      starterMode: result.nextState.starterMode,
      selectedId: result.nextState.selectedId,
      nodes: result.nextState.nodes,
      environment: result.nextState.environment,
      lighting: result.nextState.lighting,
      camera: result.nextState.camera,
      cameraSyncNonce: prev.cameraSyncNonce + 1,
      isDirty: true,
      storageError: null,
      aiHistory: [result.record, ...prev.aiHistory].slice(0, 20)
    }));

    return { ok: true, record: result.record };
  },

  revertAiPlan: (planId) => {
    const state = get();
    const targetEntry = state.aiHistory.find((entry) => !entry.reverted);
    if (!targetEntry) return false;
    if (planId && targetEntry.planId !== planId) {
      return false;
    }

    const snap = targetEntry.snapshotBefore;
    set((prev) => ({
      ...buildHistoryPatch(prev, "Revert AI edit"),
      sceneName: snap.sceneName,
      starterMode: snap.starterMode,
      selectedId: snap.selectedId,
      nodes: snap.nodes,
      environment: cloneSceneEnvironment(snap.environment),
      lighting: cloneSceneLighting(snap.lighting),
      camera: cloneSceneCamera(snap.camera),
      cameraSyncNonce: prev.cameraSyncNonce + 1,
      isDirty: true,
      aiHistory: prev.aiHistory.map((entry) =>
        entry.planId === targetEntry.planId ? { ...entry, reverted: true } : entry
      )
    }));
    return true;
  },

  undo: () => {
    const state = get();
    if (state.historyPast.length === 0) return false;
    const entry = state.historyPast[state.historyPast.length - 1]!;
    const currentSnapshot = captureSceneHistorySnapshot(state);
    const nextFuture = [
      ...state.historyFuture,
      {
        id: `redo-${Date.now().toString(36)}`,
        label: entry.label,
        timestamp: Date.now(),
        snapshot: currentSnapshot
      }
    ];
    const trimmedFuture =
      nextFuture.length > MAX_HISTORY_DEPTH
        ? nextFuture.slice(nextFuture.length - MAX_HISTORY_DEPTH)
        : nextFuture;

    set((prev) => ({
      nodes: entry.snapshot.nodes,
      selectedId: entry.snapshot.selectedId,
      environment: cloneSceneEnvironment(entry.snapshot.environment),
      lighting: cloneSceneLighting(entry.snapshot.lighting),
      camera: cloneSceneCamera(entry.snapshot.camera),
      cameraSyncNonce: prev.cameraSyncNonce + 1,
      isDirty: true,
      historyPast: prev.historyPast.slice(0, -1),
      historyFuture: trimmedFuture
    }));
    return true;
  },

  redo: () => {
    const state = get();
    if (state.historyFuture.length === 0) return false;
    const entry = state.historyFuture[state.historyFuture.length - 1]!;
    const currentSnapshot = captureSceneHistorySnapshot(state);
    const nextPast = appendHistoryEntry(state.historyPast, {
      label: entry.label,
      snapshot: currentSnapshot
    });

    set((prev) => ({
      nodes: entry.snapshot.nodes,
      selectedId: entry.snapshot.selectedId,
      environment: cloneSceneEnvironment(entry.snapshot.environment),
      lighting: cloneSceneLighting(entry.snapshot.lighting),
      camera: cloneSceneCamera(entry.snapshot.camera),
      cameraSyncNonce: prev.cameraSyncNonce + 1,
      isDirty: true,
      historyPast: nextPast,
      historyFuture: prev.historyFuture.slice(0, -1)
    }));
    return true;
  },

  loadVersions: async () => {
    const sceneId = get().sceneId;
    const local = listLocalVersions(sceneId);
    set({ isLoadingVersions: true, versions: local, versionError: null });

    try {
      const remoteVersions = await listProjectVersions(sceneId);
      if (get().sceneId !== sceneId) return;
      set({ versions: remoteVersions, isLoadingVersions: false, versionError: null });
    } catch (error) {
      if (get().sceneId !== sceneId) return;
      if (
        error instanceof ApiClientError &&
        (error.status === 404 || error.isUnauthorized || error.isOfflineOrDbUnavailable)
      ) {
        set({ versions: local, isLoadingVersions: false, versionError: null });
        return;
      }
      set({
        isLoadingVersions: false,
        versionError: error instanceof Error ? error.message : "Failed to load saved versions."
      });
    }
  },

  createVersionCheckpoint: async (label, kind = "manual") => {
    const trimmed = label.trim() || `Checkpoint ${new Date().toLocaleTimeString()}`;
    const { sceneId, sceneName, starterMode, selectedId, nodes, environment, lighting, camera } =
      get();
    const doc = serializeSceneDocument({
      sceneId,
      sceneName,
      starterMode,
      selectedId,
      nodes,
      environment,
      lighting,
      camera
    });

    set({ isSavingVersion: true, versionError: null });
    const localSaved = saveLocalVersion(sceneId, trimmed, kind, doc);

    try {
      const apiScene = {
        schemaVersion: doc.schemaVersion,
        starterMode: doc.starterMode,
        selectedId: doc.selectedId,
        nodes: doc.nodes,
        environment: doc.environment,
        lighting: doc.lighting,
        camera: doc.camera,
        updatedAt: doc.updatedAt
      };
      // Ensure project record exists on backend before saving version snapshot
      await upsertProject(sceneId, { name: doc.sceneName, scene: apiScene });
      const created = await createProjectVersion(sceneId, {
        label: trimmed,
        kind,
        scene: apiScene
      });
      const updatedVersions = await listProjectVersions(sceneId);
      set({
        versions: updatedVersions,
        isSavingVersion: false,
        versionError: null
      });
      return { ok: true, version: created };
    } catch (error) {
      set({ isSavingVersion: false });
      if (
        localSaved &&
        error instanceof ApiClientError &&
        (error.isUnauthorized || error.isOfflineOrDbUnavailable)
      ) {
        set({ versions: listLocalVersions(sceneId), versionError: null });
        return { ok: true, version: localSaved };
      }
      const message = error instanceof Error ? error.message : "Unable to save version.";
      set({ versionError: message });
      return { ok: false, error: message };
    }
  },

  restoreSceneVersion: async (versionId) => {
    const state = get();
    const { sceneId, sceneName, starterMode, selectedId, nodes, environment, lighting, camera } =
      state;
    const currentDoc = serializeSceneDocument({
      sceneId,
      sceneName,
      starterMode,
      selectedId,
      nodes,
      environment,
      lighting,
      camera
    });
    const targetVersion = state.versions.find((v) => v.versionId === versionId);

    set({ isLoadingVersions: true, versionError: null });

    if (targetVersion?.source === "local" || versionId.startsWith("lver-")) {
      const outcome = restoreLocalVersionNonDestructive(sceneId, versionId, currentDoc);
      if (!outcome) {
        set({
          isLoadingVersions: false,
          versionError: "Saved local version could not be restored."
        });
        return { ok: false, error: "Saved local version could not be restored." };
      }

      set((prev) => ({
        ...buildHistoryPatch(prev, `Restore "${targetVersion?.label ?? versionId}"`),
        nodes: outcome.restoredDocument.nodes,
        selectedId: outcome.restoredDocument.selectedId,
        starterMode: outcome.restoredDocument.starterMode,
        environment: cloneSceneEnvironment(outcome.restoredDocument.environment),
        lighting: cloneSceneLighting(outcome.restoredDocument.lighting),
        camera: cloneSceneCamera(outcome.restoredDocument.camera),
        cameraSyncNonce: prev.cameraSyncNonce + 1,
        isDirty: true,
        versions: outcome.versions,
        isLoadingVersions: false
      }));
      return { ok: true, backupLabel: outcome.backupSummary?.label };
    }

    try {
      const restored = await restoreProjectVersion(sceneId, versionId);
      const validated = validateSceneDocument({
        schemaVersion: restored.project.scene.schemaVersion,
        sceneId: restored.project.projectId,
        sceneName: restored.project.name,
        starterMode: restored.project.scene.starterMode,
        updatedAt: restored.project.updatedAt,
        selectedId: restored.project.scene.selectedId,
        nodes: restored.project.scene.nodes,
        environment: restored.project.scene.environment,
        lighting: restored.project.scene.lighting,
        camera: restored.project.scene.camera
      });

      if (!validated.ok) {
        set({ isLoadingVersions: false, versionError: validated.error });
        return { ok: false, error: validated.error };
      }

      const nextVersions = await listProjectVersions(sceneId);
      set((prev) => ({
        ...buildHistoryPatch(prev, `Restore "${targetVersion?.label ?? versionId}"`),
        nodes: validated.document.nodes,
        selectedId: validated.document.selectedId,
        starterMode: validated.document.starterMode,
        environment: cloneSceneEnvironment(validated.document.environment),
        lighting: cloneSceneLighting(validated.document.lighting),
        camera: cloneSceneCamera(validated.document.camera),
        cameraSyncNonce: prev.cameraSyncNonce + 1,
        isDirty: false,
        syncTarget: "backend",
        lastSavedAt: validated.document.updatedAt,
        versions: nextVersions,
        isLoadingVersions: false,
        versionError: null
      }));
      return { ok: true, backupLabel: restored.backupVersion.label };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to restore scene version.";
      set({ isLoadingVersions: false, versionError: message });
      return { ok: false, error: message };
    }
  },

  clearStorageError: () => {
    set({ storageError: null });
  }
}));
