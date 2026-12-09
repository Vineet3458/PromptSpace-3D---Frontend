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

export interface SampleAsset {
  id: string;
  name: string;
  category: AssetCategory;
  sourceLabel: string;
  license: "CC0" | "Procedural";
  polyHint: string;
  isSample: true;
}
