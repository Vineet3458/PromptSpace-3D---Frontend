import { findCuratedAssetById } from "./assetCatalog";
import { buildNodeMap, collectDescendantIds, isEffectivelyLocked } from "./sceneGraph";
import { PRIMITIVE_PRESETS, sanitizeTransformPatch } from "./transform";
import {
  CAMERA_VIEW_PRESETS,
  cloneSceneCamera,
  cloneSceneEnvironment,
  cloneSceneLighting,
  ENVIRONMENT_PRESETS,
  MATERIAL_PRESETS
} from "./visualPresets";
import type { AiObjectSpec, AiStyleFields, ScenePlanResponseDto } from "../types/ai";
import type {
  SceneAssetNode,
  SceneCameraSettings,
  SceneEnvironmentSettings,
  SceneLightingSettings,
  SceneMaterial,
  SceneMeshNode,
  SceneNode,
  Vec3
} from "../types/scene";

export interface SceneVisualSnapshot {
  sceneName: string;
  starterMode: "blank" | "sample-room";
  selectedId: string | null;
  nodes: SceneNode[];
  environment: SceneEnvironmentSettings;
  lighting: SceneLightingSettings;
  camera: SceneCameraSettings;
}

export interface AiAppliedRecord {
  planId: string;
  prompt: string;
  provider: "local-heuristic" | "ollama";
  summary: string;
  appliedAt: string;
  changes: string[];
  reverted: boolean;
  snapshotBefore: SceneVisualSnapshot;
}

export type ExecutePlanResult =
  | {
      ok: true;
      nextState: SceneVisualSnapshot;
      record: AiAppliedRecord;
    }
  | {
      ok: false;
      error: string;
    };

let aiNodeSeq = 1;

function nextAiNodeId(prefix: string): string {
  aiNodeSeq += 1;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${aiNodeSeq}`;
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

function cloneNodes(nodes: readonly SceneNode[]): SceneNode[] {
  return nodes.map((node) => {
    const base = {
      position: [...node.position] as Vec3,
      rotation: [...node.rotation] as Vec3,
      scale: [...node.scale] as Vec3
    };
    if (node.kind === "mesh") {
      return { ...node, ...base, material: { ...node.material } };
    }
    if (node.kind === "asset" && node.material) {
      return { ...node, ...base, material: { ...node.material } };
    }
    return { ...node, ...base };
  });
}

export function captureSceneSnapshot(state: SceneVisualSnapshot): SceneVisualSnapshot {
  return {
    sceneName: state.sceneName,
    starterMode: state.starterMode,
    selectedId: state.selectedId,
    nodes: cloneNodes(state.nodes),
    environment: cloneSceneEnvironment(state.environment),
    lighting: cloneSceneLighting(state.lighting),
    camera: cloneSceneCamera(state.camera)
  };
}

function buildSceneNodeFromSpec(
  spec: AiObjectSpec,
  existingNodes: readonly SceneNode[],
  options?: { parentId?: string | null; visible?: boolean; fallbackPosition?: Vec3 }
): { ok: true; node: SceneNode } | { ok: false; error: string } {
  if (spec.targetKind === "mesh") {
    const preset = PRIMITIVE_PRESETS[spec.primitive];
    const basePos: Vec3 = spec.position ?? options?.fallbackPosition ?? [0, preset.halfHeight, 0];
    const sanitized = sanitizeTransformPatch(
      { position: basePos, rotation: [0, 0, 0], scale: [1, 1, 1] },
      {
        position: basePos,
        rotation: spec.rotation,
        scale: spec.scale
      }
    );

    const material: SceneMaterial = {
      color: spec.material?.color ?? preset.color,
      roughness: spec.material?.roughness ?? 0.35,
      metalness: spec.material?.metalness ?? 0.15,
      label: spec.material?.label ?? preset.materialLabel
    };

    const node: SceneMeshNode = {
      id: nextAiNodeId(`ai-${spec.primitive}`),
      name: nextUniqueName(spec.name?.trim() || preset.defaultName, existingNodes),
      kind: "mesh",
      primitive: spec.primitive,
      parentId: options?.parentId ?? null,
      visible: options?.visible ?? true,
      locked: false,
      position: sanitized.position,
      rotation: sanitized.rotation,
      scale: sanitized.scale,
      dimensions: preset.dimensions,
      material
    };
    return { ok: true, node };
  }

  const catalogAsset = findCuratedAssetById(spec.assetId);
  if (!catalogAsset) {
    return { ok: false, error: `Unknown curated asset "${spec.assetId}" in AI scene plan.` };
  }

  const basePos: Vec3 = spec.position ?? options?.fallbackPosition ?? [0, 0, 0];
  const sanitized = sanitizeTransformPatch(
    { position: basePos, rotation: [0, 0, 0], scale: [1, 1, 1] },
    {
      position: basePos,
      rotation: spec.rotation,
      scale: spec.scale
    }
  );

  const overrideMat: SceneMaterial | undefined = spec.material
    ? {
        color: spec.material.color ?? "#cbd5e1",
        roughness: spec.material.roughness ?? 0.5,
        metalness: spec.material.metalness ?? 0.1,
        label: spec.material.label ?? "AI Material"
      }
    : undefined;

  const node: SceneAssetNode = {
    id: nextAiNodeId(catalogAsset.id),
    name: nextUniqueName(spec.name?.trim() || catalogAsset.name, existingNodes),
    kind: "asset",
    parentId: options?.parentId ?? null,
    visible: options?.visible ?? true,
    locked: false,
    position: sanitized.position,
    rotation: sanitized.rotation,
    scale: sanitized.scale,
    assetId: catalogAsset.id,
    modelUrl: catalogAsset.modelUrl,
    format: catalogAsset.format,
    dimensions: catalogAsset.dimensions,
    source: catalogAsset.source,
    license: catalogAsset.license,
    attribution: catalogAsset.attribution,
    ...(overrideMat ? { material: overrideMat } : {})
  };
  return { ok: true, node };
}

function applyStyleFields(
  style: AiStyleFields,
  state: {
    nodes: SceneNode[];
    selectedId: string | null;
    environment: SceneEnvironmentSettings;
    lighting: SceneLightingSettings;
    camera: SceneCameraSettings;
  },
  changes: string[]
): { ok: true } | { ok: false; error: string } {
  if (style.environmentPresetId) {
    const preset = ENVIRONMENT_PRESETS.find((e) => e.id === style.environmentPresetId);
    if (preset) {
      state.environment = cloneSceneEnvironment(preset.environment);
      state.lighting = cloneSceneLighting(preset.lighting);
      changes.push(`Applied studio mood "${preset.label}"`);
    }
  }

  if (style.backgroundColor) {
    state.environment.backgroundColor = style.backgroundColor;
    state.environment.fogColor = style.backgroundColor;
    changes.push(`Set background to ${style.backgroundColor}`);
  }
  if (style.groundColor) {
    state.environment.groundColor = style.groundColor;
    changes.push(`Set ground color to ${style.groundColor}`);
  }
  if (style.fogEnabled !== undefined) {
    state.environment.fogEnabled = style.fogEnabled;
    changes.push(style.fogEnabled ? "Enabled distance fog" : "Disabled distance fog");
  }

  if (style.keyLightType) {
    state.lighting.keyLight.type = style.keyLightType;
    changes.push(`Switched key light to ${style.keyLightType}`);
  }
  if (style.keyLightColor) {
    state.lighting.keyLight.color = style.keyLightColor;
  }
  if (style.keyLightIntensity !== undefined) {
    state.lighting.keyLight.intensity = Math.min(5, Math.max(0, style.keyLightIntensity));
  }
  if (style.ambientIntensity !== undefined) {
    state.lighting.ambient.intensity = Math.min(3, Math.max(0, style.ambientIntensity));
  }

  if (style.cameraPreset) {
    const camPreset = CAMERA_VIEW_PRESETS.find((c) => c.id === style.cameraPreset);
    if (camPreset) {
      state.camera.preset = camPreset.id;
      state.camera.position = [...camPreset.position] as Vec3;
      state.camera.target = [...camPreset.target] as Vec3;
      changes.push(`Switched camera to ${camPreset.label} preset`);
    }
  }

  const presetMat = style.materialPresetId
    ? MATERIAL_PRESETS.find((m) => m.id === style.materialPresetId)?.material
    : undefined;

  if (presetMat || style.material) {
    const resolvedId =
      style.targetNodeId === "$selected"
        ? state.selectedId
        : (style.targetNodeId ?? state.selectedId);
    if (!resolvedId) {
      return {
        ok: false,
        error: "Material styling requested, but no target object is selected or specified."
      };
    }

    const nodeMap = buildNodeMap(state.nodes);
    const target = nodeMap.get(resolvedId);
    if (!target || target.kind === "group") {
      return {
        ok: false,
        error: `Target object "${resolvedId}" could not receive material styling.`
      };
    }
    if (isEffectivelyLocked(resolvedId, nodeMap)) {
      return {
        ok: false,
        error: `Object "${target.name}" is locked and cannot be styled.`
      };
    }

    const prevMat: SceneMaterial = target.material ?? {
      color: "#cbd5e1",
      roughness: 0.5,
      metalness: 0.1,
      label: "Custom Material"
    };
    const nextMat: SceneMaterial = presetMat
      ? { ...presetMat }
      : {
          color: style.material?.color ?? prevMat.color,
          roughness: style.material?.roughness ?? prevMat.roughness,
          metalness: style.material?.metalness ?? prevMat.metalness,
          label: style.material?.label ?? prevMat.label
        };

    state.nodes = state.nodes.map((n) =>
      n.id === resolvedId && n.kind !== "group" ? { ...n, material: nextMat } : n
    );
    changes.push(`Styled "${target.name}" with ${nextMat.label}`);
  }

  return { ok: true };
}

/**
 * Executes a validated AI ScenePlan sequentially as discrete atomic scene mutations,
 * rejecting missing/locked references cleanly and capturing a full pre-execution snapshot for undo.
 */
export function executeScenePlanActions(
  current: SceneVisualSnapshot,
  prompt: string,
  planResponse: ScenePlanResponseDto
): ExecutePlanResult {
  if (planResponse.status !== "ready" || planResponse.plan.actions.length === 0) {
    return {
      ok: false,
      error:
        planResponse.clarificationQuestion ??
        "Clarification is required before applying this prompt to the scene."
    };
  }

  const snapshotBefore = captureSceneSnapshot(current);
  const working = captureSceneSnapshot(current);
  const changes: string[] = [];

  for (const action of planResponse.plan.actions) {
    if (action.type === "add") {
      const built = buildSceneNodeFromSpec(action, working.nodes);
      if (!built.ok) return built;
      working.nodes = [...working.nodes, built.node];
      working.selectedId = built.node.id;
      changes.push(`Added ${built.node.name}`);
      continue;
    }

    if (action.type === "create") {
      const createdNodes: SceneNode[] = [];
      for (const item of action.items) {
        const built = buildSceneNodeFromSpec(item, createdNodes);
        if (!built.ok) return built;
        createdNodes.push(built.node);
      }
      working.nodes = createdNodes;
      working.starterMode = action.starterMode;
      if (action.sceneName) {
        working.sceneName = action.sceneName;
      }
      working.selectedId = createdNodes[0]?.id ?? null;
      changes.push(`Created ${createdNodes.length}-object scene layout`);

      if (action.style) {
        const styleRes = applyStyleFields(action.style, working, changes);
        if (!styleRes.ok) return styleRes;
      }
      continue;
    }

    if (action.type === "edit") {
      const nodeMap = buildNodeMap(working.nodes);
      const resolvedId =
        action.targetNodeId === "$selected" ? working.selectedId : action.targetNodeId;
      const target = resolvedId ? nodeMap.get(resolvedId) : undefined;
      if (!resolvedId || !target) {
        return {
          ok: false,
          error: `Cannot edit missing object "${action.targetNodeId}". Try generating the plan again.`
        };
      }
      if (isEffectivelyLocked(resolvedId, nodeMap)) {
        return {
          ok: false,
          error: `Object "${target.name}" is locked. Unlock it before applying AI edits.`
        };
      }

      const sanitized = sanitizeTransformPatch(target, {
        position: action.position,
        rotation: action.rotation,
        scale: action.scale
      });

      working.nodes = working.nodes.map((node) => {
        if (node.id !== resolvedId) return node;
        const baseUpdated = {
          ...node,
          ...(action.name ? { name: action.name.trim() } : {}),
          ...(action.visible !== undefined ? { visible: action.visible } : {}),
          ...sanitized
        };
        if (action.material && baseUpdated.kind !== "group") {
          const prevMat = baseUpdated.material ?? {
            color: "#cbd5e1",
            roughness: 0.5,
            metalness: 0.1,
            label: "Custom Material"
          };
          return {
            ...baseUpdated,
            material: {
              color: action.material.color ?? prevMat.color,
              roughness: action.material.roughness ?? prevMat.roughness,
              metalness: action.material.metalness ?? prevMat.metalness,
              label: action.material.label ?? prevMat.label
            }
          };
        }
        return baseUpdated;
      });
      working.selectedId = resolvedId;
      changes.push(`Edited ${target.name}`);
      continue;
    }

    if (action.type === "remove") {
      const nodeMap = buildNodeMap(working.nodes);
      const resolvedId =
        action.targetNodeId === "$selected" ? working.selectedId : action.targetNodeId;
      const target = resolvedId ? nodeMap.get(resolvedId) : undefined;
      if (!resolvedId || !target) {
        return {
          ok: false,
          error: `Cannot remove missing object "${action.targetNodeId}".`
        };
      }
      if (isEffectivelyLocked(resolvedId, nodeMap)) {
        return {
          ok: false,
          error: `Object "${target.name}" is locked and cannot be removed.`
        };
      }

      const removedIds = collectDescendantIds(resolvedId, working.nodes);
      working.nodes = working.nodes.filter((n) => !removedIds.has(n.id));
      if (working.selectedId && removedIds.has(working.selectedId)) {
        working.selectedId = null;
      }
      changes.push(`Removed ${target.name}`);
      continue;
    }

    if (action.type === "replace") {
      const nodeMap = buildNodeMap(working.nodes);
      const resolvedId =
        action.targetNodeId === "$selected" ? working.selectedId : action.targetNodeId;
      const target = resolvedId ? nodeMap.get(resolvedId) : undefined;
      if (!resolvedId || !target) {
        return {
          ok: false,
          error: `Cannot replace missing object "${action.targetNodeId}".`
        };
      }
      if (isEffectivelyLocked(resolvedId, nodeMap)) {
        return {
          ok: false,
          error: `Object "${target.name}" is locked and cannot be replaced.`
        };
      }

      const built = buildSceneNodeFromSpec(
        action.replacement,
        working.nodes.filter((n) => n.id !== resolvedId),
        {
          parentId: target.parentId,
          visible: target.visible,
          fallbackPosition: action.preserveTransform ? target.position : undefined
        }
      );
      if (!built.ok) return built;

      const finalNode: SceneNode = action.preserveTransform
        ? {
            ...built.node,
            position: [...target.position] as Vec3,
            rotation: [...target.rotation] as Vec3,
            scale: [...target.scale] as Vec3
          }
        : built.node;

      const removedIds = collectDescendantIds(resolvedId, working.nodes);
      working.nodes = [...working.nodes.filter((n) => !removedIds.has(n.id)), finalNode];
      working.selectedId = finalNode.id;
      changes.push(`Replaced ${target.name} with ${finalNode.name}`);
      continue;
    }

    if (action.type === "style") {
      const styleRes = applyStyleFields(action, working, changes);
      if (!styleRes.ok) return styleRes;
    }
  }

  return {
    ok: true,
    nextState: working,
    record: {
      planId: planResponse.plan.planId,
      prompt: prompt.trim(),
      provider: planResponse.provider,
      summary: planResponse.summary,
      appliedAt: new Date().toISOString(),
      changes,
      reverted: false,
      snapshotBefore
    }
  };
}
