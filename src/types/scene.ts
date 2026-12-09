export type Vec3 = [number, number, number];

export type PrimitiveKind = "box" | "sphere" | "cylinder" | "cone" | "torus" | "plane";

export type TransformMode = "translate" | "rotate" | "scale";

export type KeyLightType = "directional" | "point" | "spot";

export type CameraProjectionMode = "perspective" | "orthographic";

export type CameraViewPresetId = "isometric" | "front" | "side" | "top" | "custom";

export interface SceneMaterial {
  color: string;
  roughness: number;
  metalness: number;
  label: string;
}

export interface SceneEnvironmentSettings {
  backgroundColor: string;
  groundColor: string;
  fogEnabled: boolean;
  fogColor: string;
  fogNear: number;
  fogFar: number;
}

export interface SceneLightingSettings {
  ambient: {
    enabled: boolean;
    color: string;
    intensity: number;
  };
  hemisphere: {
    enabled: boolean;
    skyColor: string;
    groundColor: string;
    intensity: number;
  };
  keyLight: {
    type: KeyLightType;
    enabled: boolean;
    color: string;
    intensity: number;
    position: Vec3;
    castShadow: boolean;
  };
  fillLight: {
    enabled: boolean;
    color: string;
    intensity: number;
    position: Vec3;
  };
}

export interface SceneCameraSettings {
  projection: CameraProjectionMode;
  fov: number;
  orthoZoom: number;
  preset: CameraViewPresetId;
  position: Vec3;
  target: Vec3;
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
  material?: SceneMaterial;
}

export type SceneNode = SceneGroupNode | SceneMeshNode | SceneAssetNode;

export interface OutlinerEntry {
  node: SceneNode;
  depth: number;
  hasChildren: boolean;
  effectivelyVisible: boolean;
  effectivelyLocked: boolean;
}
