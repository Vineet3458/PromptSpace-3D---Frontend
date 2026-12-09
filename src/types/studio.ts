export type ProjectCategory = "Interior" | "Architecture" | "Product" | "Environment";

export interface SampleProject {
  id: string;
  name: string;
  category: ProjectCategory;
  description: string;
  objectCount: number;
  updatedAtLabel: string;
  isSample: true;
}

export interface SampleSceneNode {
  id: string;
  name: string;
  kind: "group" | "mesh" | "light" | "camera";
  parentId: string | null;
  visible: boolean;
  locked: boolean;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  dimensions: string;
  materialLabel: string;
  colorHex: string;
}

export type AssetCategory = "Furniture" | "Architecture" | "Lighting" | "Props" | "Nature";

export interface SampleAsset {
  id: string;
  name: string;
  category: AssetCategory;
  sourceLabel: string;
  license: "CC0" | "Procedural";
  polyHint: string;
  isSample: true;
}
