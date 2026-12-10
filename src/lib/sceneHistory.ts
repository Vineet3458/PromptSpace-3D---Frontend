import { cloneSceneCamera, cloneSceneEnvironment, cloneSceneLighting } from "./visualPresets";
import type {
  SceneCameraSettings,
  SceneEnvironmentSettings,
  SceneLightingSettings,
  SceneNode
} from "../types/scene";

export const MAX_HISTORY_DEPTH = 40;
export const COALESCE_WINDOW_MS = 600;

export interface SceneHistorySnapshot {
  nodes: SceneNode[];
  selectedId: string | null;
  environment: SceneEnvironmentSettings;
  lighting: SceneLightingSettings;
  camera: SceneCameraSettings;
}

export interface SceneHistoryEntry {
  id: string;
  label: string;
  timestamp: number;
  coalesceKey?: string;
  snapshot: SceneHistorySnapshot;
}

function cloneNode(node: SceneNode): SceneNode {
  if (node.kind === "mesh") {
    return {
      ...node,
      position: [...node.position],
      rotation: [...node.rotation],
      scale: [...node.scale],
      material: { ...node.material }
    };
  }
  if (node.kind === "asset") {
    return {
      ...node,
      position: [...node.position],
      rotation: [...node.rotation],
      scale: [...node.scale],
      ...(node.material ? { material: { ...node.material } } : {})
    };
  }
  return {
    ...node,
    position: [...node.position],
    rotation: [...node.rotation],
    scale: [...node.scale]
  };
}

export function captureSceneHistorySnapshot(state: {
  nodes: readonly SceneNode[];
  selectedId: string | null;
  environment: SceneEnvironmentSettings;
  lighting: SceneLightingSettings;
  camera: SceneCameraSettings;
}): SceneHistorySnapshot {
  return {
    nodes: state.nodes.map(cloneNode),
    selectedId: state.selectedId,
    environment: cloneSceneEnvironment(state.environment),
    lighting: cloneSceneLighting(state.lighting),
    camera: cloneSceneCamera(state.camera)
  };
}

let seq = 0;

/**
 * Appends an undo snapshot onto the bounded history stack, coalescing rapid repeated
 * updates with the same `coalesceKey` (e.g. gizmo drags or sliders) within `COALESCE_WINDOW_MS`.
 */
export function appendHistoryEntry(
  past: readonly SceneHistoryEntry[],
  input: {
    label: string;
    coalesceKey?: string;
    snapshot: SceneHistorySnapshot;
    now?: number;
  }
): SceneHistoryEntry[] {
  const now = input.now ?? Date.now();
  const top = past[past.length - 1];

  if (
    top &&
    input.coalesceKey &&
    top.coalesceKey === input.coalesceKey &&
    now - top.timestamp <= COALESCE_WINDOW_MS
  ) {
    // Keep the pre-drag snapshot intact and simply extend the active coalesce window timestamp
    const updatedTop: SceneHistoryEntry = {
      ...top,
      label: input.label,
      timestamp: now
    };
    return [...past.slice(0, -1), updatedTop];
  }

  seq += 1;
  const entry: SceneHistoryEntry = {
    id: `hist-${now.toString(36)}-${seq}`,
    label: input.label,
    timestamp: now,
    ...(input.coalesceKey ? { coalesceKey: input.coalesceKey } : {}),
    snapshot: input.snapshot
  };

  const next = [...past, entry];
  return next.length > MAX_HISTORY_DEPTH ? next.slice(next.length - MAX_HISTORY_DEPTH) : next;
}
