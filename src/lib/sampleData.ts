import { CURATED_ASSETS } from "./assetCatalog";
import type { CuratedAsset, SampleProject } from "../types/studio";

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

export const SAMPLE_ASSETS: CuratedAsset[] = CURATED_ASSETS;

export const SAMPLE_PROMPT_SUGGESTIONS: string[] = [
  "Create a cozy study room with a wooden desk, bookshelf, and warm lamp",
  "Add an indoor plant beside the window",
  "Switch lighting to soft evening amber"
];
