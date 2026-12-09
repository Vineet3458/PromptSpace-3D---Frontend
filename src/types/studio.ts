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

export type AssetCategory = "Furniture" | "Architecture" | "Lighting" | "Props" | "Nature";

export interface CuratedAsset {
  id: string;
  name: string;
  category: AssetCategory;
  description: string;
  format: "glb";
  modelUrl: string;
  dimensions: string;
  polyHint: string;
  source: string;
  license: "CC0-1.0";
  attribution: string;
  accentColor: string;
}

export type SampleAsset = CuratedAsset;
