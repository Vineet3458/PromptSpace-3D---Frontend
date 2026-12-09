import type { SampleAsset, SampleProject } from "../types/studio";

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
