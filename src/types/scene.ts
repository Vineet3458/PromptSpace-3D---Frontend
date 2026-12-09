export type Vec3 = [number, number, number];

export type PrimitiveKind = "box" | "sphere" | "cylinder" | "cone" | "torus" | "plane";

export type TransformMode = "translate" | "rotate" | "scale";

export interface SceneMaterial {
  color: string;
  roughness: number;
  metalness: number;
  label: string;
}

interface BaseSceneNode {
  id: string;
  name: string;
  parentId: string | null;
  visible: boolean;
  locked: boolean;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
}

export interface SceneGroupNode extends BaseSceneNode {
  kind: "group";
}

export interface SceneMeshNode extends BaseSceneNode {
  kind: "mesh";
  primitive: PrimitiveKind;
  dimensions: string;
  material: SceneMaterial;
}

export interface SceneAssetNode extends BaseSceneNode {
  kind: "asset";
  assetId: string;
  modelUrl: string;
  format: "glb";
  dimensions: string;
  source: string;
  license: string;
  attribution: string;
}

export type SceneNode = SceneGroupNode | SceneMeshNode | SceneAssetNode;

export interface OutlinerEntry {
  node: SceneNode;
  depth: number;
  hasChildren: boolean;
  effectivelyVisible: boolean;
  effectivelyLocked: boolean;
}
