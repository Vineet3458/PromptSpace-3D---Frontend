import type { AssetCategory, CuratedAsset } from "../types/studio";

export const ASSET_CATEGORIES: Array<"All" | AssetCategory> = [
  "All",
  "Furniture",
  "Architecture",
  "Lighting",
  "Props",
  "Nature"
];

/** Curated CC0-1.0 self-hosted binary glTF (.glb) starter collection. */
export const CURATED_ASSETS: CuratedAsset[] = [
  {
    id: "asset-studio-desk",
    name: "Modular Studio Desk",
    category: "Furniture",
    description: "Oak workstation desk with matte steel frame legs and modesty panel.",
    format: "glb",
    modelUrl: "/assets/models/studio-desk.glb",
    dimensions: "1.6m × 0.77m × 0.78m",
    polyHint: "8 meshes · 96 tris",
    source: "PromptSpace 3D Starter Pack (Self-hosted GLB)",
    license: "CC0-1.0",
    attribution: "Authored for PromptSpace 3D (CC0 1.0 Universal)",
    accentColor: "#8c5e3c"
  },
  {
    id: "asset-bookshelf",
    name: "Modern Timber Bookshelf",
    category: "Furniture",
    description: "Four-tier open shelving unit with steel rails and styled books.",
    format: "glb",
    modelUrl: "/assets/models/bookshelf.glb",
    dimensions: "0.86m × 1.72m × 0.36m",
    polyHint: "13 meshes · 156 tris",
    source: "PromptSpace 3D Starter Pack (Self-hosted GLB)",
    license: "CC0-1.0",
    attribution: "Authored for PromptSpace 3D (CC0 1.0 Universal)",
    accentColor: "#9c6d45"
  },
  {
    id: "asset-wall-panel",
    name: "Acoustic Wall Panel",
    category: "Architecture",
    description: "Fluted walnut acoustic slat partition on dark felt backing.",
    format: "glb",
    modelUrl: "/assets/models/wall-panel.glb",
    dimensions: "1.16m × 1.76m × 0.08m",
    polyHint: "7 meshes · 84 tris",
    source: "PromptSpace 3D Starter Pack (Self-hosted GLB)",
    license: "CC0-1.0",
    attribution: "Authored for PromptSpace 3D (CC0 1.0 Universal)",
    accentColor: "#6e472b"
  },
  {
    id: "asset-floor-lamp",
    name: "Minimal Floor Lamp",
    category: "Lighting",
    description: "Brushed-brass standing floor lamp with warm diffused shade.",
    format: "glb",
    modelUrl: "/assets/models/floor-lamp.glb",
    dimensions: "0.52m × 1.68m × 0.44m",
    polyHint: "4 meshes · 296 tris",
    source: "PromptSpace 3D Starter Pack (Self-hosted GLB)",
    license: "CC0-1.0",
    attribution: "Authored for PromptSpace 3D (CC0 1.0 Universal)",
    accentColor: "#c89b4b"
  },
  {
    id: "asset-monitor-rig",
    name: "Studio Display & Keyboard",
    category: "Props",
    description: "Aluminum desktop display monitor with illuminated glass & keyboard pad.",
    format: "glb",
    modelUrl: "/assets/models/monitor-rig.glb",
    dimensions: "0.76m × 0.55m × 0.36m",
    polyHint: "5 meshes · 60 tris",
    source: "PromptSpace 3D Starter Pack (Self-hosted GLB)",
    license: "CC0-1.0",
    attribution: "Authored for PromptSpace 3D (CC0 1.0 Universal)",
    accentColor: "#2dd4bf"
  },
  {
    id: "asset-potted-plant",
    name: "Potted Studio Ficus",
    category: "Nature",
    description: "Terracotta planter with stylized multi-cluster green foliage canopy.",
    format: "glb",
    modelUrl: "/assets/models/potted-plant.glb",
    dimensions: "0.54m × 1.14m × 0.50m",
    polyHint: "6 meshes · 624 tris",
    source: "PromptSpace 3D Starter Pack (Self-hosted GLB)",
    license: "CC0-1.0",
    attribution: "Authored for PromptSpace 3D (CC0 1.0 Universal)",
    accentColor: "#38a169"
  }
];

export function findCuratedAssetById(assetId: string): CuratedAsset | undefined {
  return CURATED_ASSETS.find((asset) => asset.id === assetId);
}

export function filterCuratedAssets(
  query: string,
  category: "All" | AssetCategory
): CuratedAsset[] {
  const normalized = query.trim().toLowerCase();
  return CURATED_ASSETS.filter((asset) => {
    const matchesCategory = category === "All" || asset.category === category;
    if (!matchesCategory) return false;
    if (!normalized) return true;
    return (
      asset.name.toLowerCase().includes(normalized) ||
      asset.category.toLowerCase().includes(normalized) ||
      asset.description.toLowerCase().includes(normalized) ||
      asset.license.toLowerCase().includes(normalized) ||
      asset.source.toLowerCase().includes(normalized)
    );
  });
}
