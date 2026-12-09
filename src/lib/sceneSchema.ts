import { z } from "zod";
import { TRANSFORM_BOUNDS } from "./transform";
import type { SceneNode } from "../types/scene";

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

const sceneMaterialSchema = z.object({
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Material color must be a 6-digit hex code."),
  roughness: finiteNumber.min(0).max(1),
  metalness: finiteNumber.min(0).max(1),
  label: z.string().trim().min(1).max(80)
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
  attribution: z.string().trim().min(1).max(240)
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
  nodes: z.array(sceneNodeSchema).max(2000)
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
  return { ...node, ...base };
}

/** Creates a versioned, deep-cloned SceneDocument snapshot ready for storage or JSON export. */
export function serializeSceneDocument(input: {
  sceneId: string;
  sceneName: string;
  starterMode: "blank" | "sample-room";
  selectedId: string | null;
  nodes: readonly SceneNode[];
}): SceneDocument {
  return {
    schemaVersion: SCENE_SCHEMA_VERSION,
    sceneId: input.sceneId.trim() || "default-studio",
    sceneName: input.sceneName.trim() || "Untitled Studio Scene",
    starterMode: input.starterMode,
    updatedAt: new Date().toISOString(),
    selectedId: input.selectedId,
    nodes: input.nodes.map(cloneNode)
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
      nodes: doc.nodes.map(cloneNode)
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
