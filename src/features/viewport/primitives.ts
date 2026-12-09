export type PrimitiveKind = "box" | "sphere" | "cylinder" | "cone" | "torus";

export interface PrimitiveSpec {
  id: string;
  name: string;
  kind: PrimitiveKind;
  position: [number, number, number];
  rotation: [number, number, number];
  color: string;
  roughness: number;
  metalness: number;
}

export const DEFAULT_CAMERA_POSITION: [number, number, number] = [5.5, 4.2, 6.2];
export const DEFAULT_CAMERA_TARGET: [number, number, number] = [0, 0.65, 0];
export const DEFAULT_PERSPECTIVE_FOV = 45;
export const DEFAULT_ORTHO_ZOOM = 75;

/**
 * Curated starter primitives grounded on y = 0 for the Step 2 baseline viewport.
 * Kept pure and separate from R3F rendering components for easy reuse in Steps 3-5.
 */
export const STARTER_PRIMITIVES: PrimitiveSpec[] = [
  {
    id: "primitive-studio-cube",
    name: "Studio Cube",
    kind: "box",
    position: [-1.6, 0.55, -0.4],
    rotation: [0, Math.PI * 0.14, 0],
    color: "#14b8a6",
    roughness: 0.35,
    metalness: 0.15
  },
  {
    id: "primitive-glass-sphere",
    name: "Matte Sphere",
    kind: "sphere",
    position: [0, 0.6, 0.25],
    rotation: [0, 0, 0],
    color: "#38bdf8",
    roughness: 0.25,
    metalness: 0.2
  },
  {
    id: "primitive-pillar-cylinder",
    name: "Column Cylinder",
    kind: "cylinder",
    position: [1.65, 0.75, -0.35],
    rotation: [0, 0, 0],
    color: "#f59e0b",
    roughness: 0.45,
    metalness: 0.1
  },
  {
    id: "primitive-marker-cone",
    name: "Marker Cone",
    kind: "cone",
    position: [-0.75, 0.65, 1.45],
    rotation: [0, 0, 0],
    color: "#fb7185",
    roughness: 0.4,
    metalness: 0.1
  },
  {
    id: "primitive-accent-torus",
    name: "Accent Torus",
    kind: "torus",
    position: [1.15, 0.56, 1.35],
    rotation: [0, Math.PI * 0.2, 0],
    color: "#a78bfa",
    roughness: 0.3,
    metalness: 0.35
  }
];
