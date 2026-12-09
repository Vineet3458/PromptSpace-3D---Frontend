import { z } from "zod";
import { TRANSFORM_BOUNDS } from "./transform";
import {
  cloneSceneCamera,
  cloneSceneEnvironment,
  cloneSceneLighting,
  DEFAULT_SCENE_CAMERA,
  DEFAULT_SCENE_ENVIRONMENT,
  DEFAULT_SCENE_LIGHTING
} from "./visualPresets";
import type {
  SceneCameraSettings,
  SceneEnvironmentSettings,
  SceneLightingSettings,
  SceneNode
} from "../types/scene";

export const SCENE_SCHEMA_VERSION = 1 as const;

const finiteNumber = z.number().finite();

const positionVec3Schema = z.tuple([
  finiteNumber.min(TRANSFORM_BOUNDS.positionMin).max(TRANSFORM_BOUNDS.positionMax),
  finiteNumber.min(TRANSFORM_BOUNDS.positionMin).max(TRANSFORM_BOUNDS.positionMax),
  finiteNumber.min(TRANSFORM_BOUNDS.positionMin).max(TRANSFORM_BOUNDS.positionMax)
]);

const rotationVec3Schema = z.tuple([
  finiteNumber.min(TRANSFORM_BOUNDS.rotationRadMin).max(TRANSFORM_BOUNDS.rotationRadMax),
  finiteNumber.min(TRANSFORM_BOUNDS.rotationRadMin).max(TRANSFORM_BOUNDS.rotationRadMax),
  finiteNumber.min(TRANSFORM_BOUNDS.rotationRadMin).max(TRANSFORM_BOUNDS.rotationRadMax)
]);

const scaleVec3Schema = z.tuple([
  finiteNumber.min(TRANSFORM_BOUNDS.scaleMin).max(TRANSFORM_BOUNDS.scaleMax),
  finiteNumber.min(TRANSFORM_BOUNDS.scaleMin).max(TRANSFORM_BOUNDS.scaleMax),
  finiteNumber.min(TRANSFORM_BOUNDS.scaleMin).max(TRANSFORM_BOUNDS.scaleMax)
]);

const primitiveKindSchema = z.enum(["box", "sphere", "cylinder", "cone", "torus", "plane"]);

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code.");

const sceneMaterialSchema = z.object({
  color: hexColorSchema,
  roughness: finiteNumber.min(0).max(1),
  metalness: finiteNumber.min(0).max(1),
  label: z.string().trim().min(1).max(80)
});

const sceneEnvironmentSchema = z.object({
  backgroundColor: hexColorSchema.default(DEFAULT_SCENE_ENVIRONMENT.backgroundColor),
  groundColor: hexColorSchema.default(DEFAULT_SCENE_ENVIRONMENT.groundColor),
  fogEnabled: z.boolean().default(DEFAULT_SCENE_ENVIRONMENT.fogEnabled),
  fogColor: hexColorSchema.default(DEFAULT_SCENE_ENVIRONMENT.fogColor),
  fogNear: finiteNumber.min(1).max(120).default(DEFAULT_SCENE_ENVIRONMENT.fogNear),
  fogFar: finiteNumber.min(5).max(240).default(DEFAULT_SCENE_ENVIRONMENT.fogFar)
});

const sceneLightingSchema = z.object({
  ambient: z
    .object({
      enabled: z.boolean().default(true),
      color: hexColorSchema.default("#ffffff"),
      intensity: finiteNumber.min(0).max(3).default(0.45)
    })
    .default(DEFAULT_SCENE_LIGHTING.ambient),
  hemisphere: z
    .object({
      enabled: z.boolean().default(true),
      skyColor: hexColorSchema.default("#dbeafe"),
      groundColor: hexColorSchema.default("#0f172a"),
      intensity: finiteNumber.min(0).max(3).default(0.55)
    })
    .default(DEFAULT_SCENE_LIGHTING.hemisphere),
  keyLight: z
    .object({
      type: z.enum(["directional", "point", "spot"]).default("directional"),
      enabled: z.boolean().default(true),
      color: hexColorSchema.default("#ffffff"),
      intensity: finiteNumber.min(0).max(5).default(1.35),
      position: positionVec3Schema.default(DEFAULT_SCENE_LIGHTING.keyLight.position),
      castShadow: z.boolean().default(true)
    })
    .default(DEFAULT_SCENE_LIGHTING.keyLight),
  fillLight: z
    .object({
      enabled: z.boolean().default(true),
      color: hexColorSchema.default("#93c5fd"),
      intensity: finiteNumber.min(0).max(3).default(0.4),
      position: positionVec3Schema.default(DEFAULT_SCENE_LIGHTING.fillLight.position)
    })
    .default(DEFAULT_SCENE_LIGHTING.fillLight)
});

const sceneCameraSchema = z.object({
  projection: z.enum(["perspective", "orthographic"]).default("perspective"),
  fov: finiteNumber.min(20).max(90).default(DEFAULT_SCENE_CAMERA.fov),
  orthoZoom: finiteNumber.min(20).max(200).default(DEFAULT_SCENE_CAMERA.orthoZoom),
  preset: z.enum(["isometric", "front", "side", "top", "custom"]).default("isometric"),
  position: positionVec3Schema.default(DEFAULT_SCENE_CAMERA.position),
  target: positionVec3Schema.default(DEFAULT_SCENE_CAMERA.target)
});

const baseNodeShape = {
  id: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(120),
  parentId: z.string().trim().min(1).nullable(),
  visible: z.boolean(),
  locked: z.boolean(),
  position: positionVec3Schema,
  rotation: rotationVec3Schema,
  scale: scaleVec3Schema
};

const sceneGroupNodeSchema = z.object({
  ...baseNodeShape,
  kind: z.literal("group")
});

const safeModelUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(512)
  .refine(
    (url) =>
      (/^\/(?!\/)[^\s]*\.glb$/i.test(url) && !url.includes("..")) ||
      /^https?:\/\/[^\s]+$/i.test(url),
    "Model URL must be a relative .glb path or an http(s) URL."
  );

const sceneMeshNodeSchema = z.object({
  ...baseNodeShape,
  kind: z.literal("mesh"),
  primitive: primitiveKindSchema,
  dimensions: z.string().trim().min(1).max(120),
  material: sceneMaterialSchema
});

const sceneAssetNodeSchema = z.object({
  ...baseNodeShape,
  kind: z.literal("asset"),
  assetId: z.string().trim().min(1).max(120),
  modelUrl: safeModelUrlSchema,
  format: z.literal("glb"),
  dimensions: z.string().trim().min(1).max(120),
  source: z.string().trim().min(1).max(200),
  license: z.string().trim().min(1).max(80),
  attribution: z.string().trim().min(1).max(240),
  material: sceneMaterialSchema.optional()
});

export const sceneNodeSchema = z.discriminatedUnion("kind", [
  sceneGroupNodeSchema,
  sceneMeshNodeSchema,
  sceneAssetNodeSchema
]);

export const sceneDocumentSchema = z.object({
  schemaVersion: z.literal(SCENE_SCHEMA_VERSION),
  sceneId: z.string().trim().min(1).max(120),
  sceneName: z.string().trim().min(1).max(120),
  starterMode: z.enum(["blank", "sample-room"]).default("sample-room"),
  updatedAt: z.string().min(1),
  selectedId: z.string().trim().min(1).nullable().default(null),
  nodes: z.array(sceneNodeSchema).max(2000),
  environment: sceneEnvironmentSchema.default(DEFAULT_SCENE_ENVIRONMENT),
  lighting: sceneLightingSchema.default(DEFAULT_SCENE_LIGHTING),
  camera: sceneCameraSchema.default(DEFAULT_SCENE_CAMERA)
});

export type SceneDocument = z.infer<typeof sceneDocumentSchema>;

export type SceneValidationResult =
  { ok: true; document: SceneDocument } | { ok: false; error: string };

function cloneNode(node: SceneNode): SceneNode {
  const base = {
    position: [...node.position] as [number, number, number],
    rotation: [...node.rotation] as [number, number, number],
    scale: [...node.scale] as [number, number, number]
  };
  if (node.kind === "mesh") {
    return { ...node, ...base, material: { ...node.material } };
  }
  if (node.kind === "asset" && node.material) {
    return { ...node, ...base, material: { ...node.material } };
  }
  return { ...node, ...base };
}

/** Creates a versioned, deep-cloned SceneDocument snapshot ready for storage or JSON export. */
export function serializeSceneDocument(input: {
  sceneId: string;
  sceneName: string;
  starterMode: "blank" | "sample-room";
  selectedId: string | null;
  nodes: readonly SceneNode[];
  environment?: SceneEnvironmentSettings;
  lighting?: SceneLightingSettings;
  camera?: SceneCameraSettings;
}): SceneDocument {
  return {
    schemaVersion: SCENE_SCHEMA_VERSION,
    sceneId: input.sceneId.trim() || "default-studio",
    sceneName: input.sceneName.trim() || "Untitled Studio Scene",
    starterMode: input.starterMode,
    updatedAt: new Date().toISOString(),
    selectedId: input.selectedId,
    nodes: input.nodes.map(cloneNode),
    environment: cloneSceneEnvironment(input.environment ?? DEFAULT_SCENE_ENVIRONMENT),
    lighting: cloneSceneLighting(input.lighting ?? DEFAULT_SCENE_LIGHTING),
    camera: cloneSceneCamera(input.camera ?? DEFAULT_SCENE_CAMERA)
  };
}

/** Validates an unknown object against the versioned scene schema and graph integrity rules. */
export function validateSceneDocument(raw: unknown): SceneValidationResult {
  const parsed = sceneDocumentSchema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const path = firstIssue?.path.length ? `${firstIssue.path.join(".")}: ` : "";
    return {
      ok: false,
      error: `Invalid scene format (${path}${firstIssue?.message ?? "validation failed"}).`
    };
  }

  const doc = parsed.data;
  const nodeMap = new Map<string, SceneNode>();

  for (const node of doc.nodes) {
    if (nodeMap.has(node.id)) {
      return { ok: false, error: `Duplicate object ID detected: "${node.id}".` };
    }
    nodeMap.set(node.id, node);
  }

  for (const node of doc.nodes) {
    if (node.parentId === null) continue;
    if (node.parentId === node.id) {
      return { ok: false, error: `Object "${node.name}" cannot reference itself as parent.` };
    }
    const parent = nodeMap.get(node.parentId);
    if (!parent) {
      return {
        ok: false,
        error: `Object "${node.name}" references missing parent "${node.parentId}".`
      };
    }
    if (parent.kind !== "group") {
      return {
        ok: false,
        error: `Object "${node.name}" has non-group parent "${parent.name}".`
      };
    }

    // Cycle detection across ancestor chain
    const seen = new Set<string>([node.id]);
    let cursor: SceneNode | undefined = parent;
    while (cursor) {
      if (seen.has(cursor.id)) {
        return { ok: false, error: `Hierarchy cycle detected involving "${cursor.name}".` };
      }
      seen.add(cursor.id);
      cursor = cursor.parentId ? nodeMap.get(cursor.parentId) : undefined;
    }
  }

  const normalizedSelectedId =
    doc.selectedId && nodeMap.has(doc.selectedId) ? doc.selectedId : null;

  return {
    ok: true,
    document: {
      ...doc,
      selectedId: normalizedSelectedId,
      nodes: doc.nodes.map(cloneNode),
      environment: cloneSceneEnvironment(doc.environment),
      lighting: cloneSceneLighting(doc.lighting),
      camera: cloneSceneCamera(doc.camera)
    }
  };
}

/** Parses raw JSON text and validates it as a SceneDocument before applying to editor state. */
export function parseSceneJsonText(jsonText: string): SceneValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: "File does not contain valid JSON syntax." };
  }

  return validateSceneDocument(parsed);
}
