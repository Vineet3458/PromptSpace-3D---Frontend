import type { SceneNode } from "../types/scene";

const STARTER_NODES_TEMPLATE: SceneNode[] = [
  {
    id: "group-starter-primitives",
    name: "Starter Primitives",
    kind: "group",
    parentId: null,
    visible: true,
    locked: false,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1]
  },
  {
    id: "primitive-studio-cube",
    name: "Studio Cube",
    kind: "mesh",
    parentId: "group-starter-primitives",
    primitive: "box",
    visible: true,
    locked: false,
    position: [-1.6, 0.55, -0.4],
    rotation: [0, Math.PI * 0.14, 0],
    scale: [1, 1, 1],
    dimensions: "1.1m × 1.1m × 1.1m",
    material: {
      color: "#14b8a6",
      roughness: 0.35,
      metalness: 0.15,
      label: "Teal Studio Matte"
    }
  },
  {
    id: "primitive-glass-sphere",
    name: "Matte Sphere",
    kind: "mesh",
    parentId: "group-starter-primitives",
    primitive: "sphere",
    visible: true,
    locked: false,
    position: [0, 0.6, 0.25],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    dimensions: "1.2m diameter",
    material: {
      color: "#38bdf8",
      roughness: 0.25,
      metalness: 0.2,
      label: "Sky Satin Finish"
    }
  },
  {
    id: "primitive-pillar-cylinder",
    name: "Column Cylinder",
    kind: "mesh",
    parentId: "group-starter-primitives",
    primitive: "cylinder",
    visible: true,
    locked: false,
    position: [1.65, 0.75, -0.35],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    dimensions: "0.96m × 1.5m × 0.96m",
    material: {
      color: "#f59e0b",
      roughness: 0.45,
      metalness: 0.1,
      label: "Warm Amber Clay"
    }
  },
  {
    id: "primitive-marker-cone",
    name: "Marker Cone",
    kind: "mesh",
    parentId: "group-starter-primitives",
    primitive: "cone",
    visible: true,
    locked: false,
    position: [-0.75, 0.65, 1.45],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    dimensions: "1.1m × 1.3m × 1.1m",
    material: {
      color: "#fb7185",
      roughness: 0.4,
      metalness: 0.1,
      label: "Coral Polymer"
    }
  },
  {
    id: "primitive-accent-torus",
    name: "Accent Torus",
    kind: "mesh",
    parentId: "group-starter-primitives",
    primitive: "torus",
    visible: true,
    locked: false,
    position: [1.15, 0.56, 1.35],
    rotation: [0, Math.PI * 0.2, 0],
    scale: [1, 1, 1],
    dimensions: "1.12m × 1.12m × 0.28m",
    material: {
      color: "#a78bfa",
      roughness: 0.3,
      metalness: 0.35,
      label: "Violet Anodized"
    }
  }
];

/** Returns a fresh, deeply cloned starter node list for the requested project starter mode. */
export function createStarterSceneNodes(starterMode: "blank" | "sample-room"): SceneNode[] {
  if (starterMode === "blank") return [];

  return STARTER_NODES_TEMPLATE.map((node) =>
    node.kind === "mesh"
      ? {
          ...node,
          position: [...node.position],
          rotation: [...node.rotation],
          scale: [...node.scale],
          material: { ...node.material }
        }
      : {
          ...node,
          position: [...node.position],
          rotation: [...node.rotation],
          scale: [...node.scale]
        }
  );
}
