import type { SampleAsset, SampleProject, SampleSceneNode } from "../types/studio";

export const SAMPLE_PROJECTS: SampleProject[] = [
  {
    id: "sample-dev-studio",
    name: "Cyberpunk Developer Studio",
    category: "Interior",
    description:
      "Placeholder workspace layout with curved desk, multi-monitor rig, and warm lights.",
    objectCount: 14,
    updatedAtLabel: "Sample template",
    isSample: true
  },
  {
    id: "sample-zen-pavilion",
    name: "Minimalist Japanese Tea Room",
    category: "Architecture",
    description: "Placeholder tatami interior with shoji frames, low table, and soft daylight.",
    objectCount: 11,
    updatedAtLabel: "Sample template",
    isSample: true
  },
  {
    id: "sample-product-stage",
    name: "Studio Turntable Stage",
    category: "Product",
    description: "Placeholder three-point lighting backdrop for showcasing standalone 3D props.",
    objectCount: 6,
    updatedAtLabel: "Sample template",
    isSample: true
  }
];

export const SAMPLE_SCENE_NODES: SampleSceneNode[] = [
  {
    id: "node-room-group",
    name: "Studio Room",
    kind: "group",
    parentId: null,
    visible: true,
    locked: false,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    dimensions: "6.0m × 3.2m × 5.0m",
    materialLabel: "Group Container",
    colorHex: "#334155"
  },
  {
    id: "node-desk",
    name: "Curved Glass Desk",
    kind: "mesh",
    parentId: "node-room-group",
    visible: true,
    locked: false,
    position: [0, 0.75, -0.8],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    dimensions: "1.8m × 0.75m × 0.85m",
    materialLabel: "Tinted Glass (Placeholder)",
    colorHex: "#14b8a6"
  },
  {
    id: "node-chair",
    name: "Ergonomic Chair",
    kind: "mesh",
    parentId: "node-room-group",
    visible: true,
    locked: false,
    position: [0.1, 0.45, 0.3],
    rotation: [0, 18, 0],
    scale: [1, 1, 1],
    dimensions: "0.68m × 1.15m × 0.68m",
    materialLabel: "Matte Charcoal (Placeholder)",
    colorHex: "#475569"
  },
  {
    id: "node-key-light",
    name: "Warm Key Light",
    kind: "light",
    parentId: null,
    visible: true,
    locked: false,
    position: [2.2, 2.8, 1.4],
    rotation: [-35, 25, 0],
    scale: [1, 1, 1],
    dimensions: "Point / Spot Rig",
    materialLabel: "3200K Warm White",
    colorHex: "#f59e0b"
  },
  {
    id: "node-main-camera",
    name: "Main Viewport Camera",
    kind: "camera",
    parentId: null,
    visible: true,
    locked: true,
    position: [3.6, 2.2, 4.2],
    rotation: [-18, 38, 0],
    scale: [1, 1, 1],
    dimensions: "FOV 50°",
    materialLabel: "Perspective Rig",
    colorHex: "#60a5fa"
  }
];

export const SAMPLE_ASSETS: SampleAsset[] = [
  {
    id: "asset-procedural-desk",
    name: "Modular Studio Desk",
    category: "Furniture",
    sourceLabel: "Procedural Baseline",
    license: "Procedural",
    polyHint: "Low poly",
    isSample: true
  },
  {
    id: "asset-wall-segment",
    name: "Architectural Wall Panel",
    category: "Architecture",
    sourceLabel: "Procedural Baseline",
    license: "Procedural",
    polyHint: "12 tris",
    isSample: true
  },
  {
    id: "asset-floor-lamp",
    name: "Minimal Floor Lamp",
    category: "Lighting",
    sourceLabel: "CC0 Starter Catalogue (Preview)",
    license: "CC0",
    polyHint: "~1.2k tris",
    isSample: true
  },
  {
    id: "asset-bookshelf",
    name: "Timber Bookshelf",
    category: "Furniture",
    sourceLabel: "CC0 Starter Catalogue (Preview)",
    license: "CC0",
    polyHint: "~940 tris",
    isSample: true
  },
  {
    id: "asset-potted-fern",
    name: "Indoor Potted Plant",
    category: "Nature",
    sourceLabel: "CC0 Starter Catalogue (Preview)",
    license: "CC0",
    polyHint: "~1.8k tris",
    isSample: true
  },
  {
    id: "asset-monitor-rig",
    name: "Dual Ultrawide Monitor",
    category: "Props",
    sourceLabel: "CC0 Starter Catalogue (Preview)",
    license: "CC0",
    polyHint: "~680 tris",
    isSample: true
  }
];

export const SAMPLE_PROMPT_SUGGESTIONS: string[] = [
  "Create a cozy study room with a wooden desk, bookshelf, and warm lamp",
  "Add an indoor plant beside the window",
  "Switch lighting to soft evening amber"
];
