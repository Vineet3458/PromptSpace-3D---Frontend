import type { PrimitiveKind, Vec3 } from "../types/scene";

export const TRANSFORM_BOUNDS = {
  positionMin: -500,
  positionMax: 500,
  rotationRadMin: -Math.PI * 20,
  rotationRadMax: Math.PI * 20,
  rotationDegMin: -3600,
  rotationDegMax: 3600,
  scaleMin: 0.05,
  scaleMax: 100
} as const;

export const SNAP_INCREMENTS = {
  translate: 0.25,
  rotate: Math.PI / 12,
  scale: 0.1
} as const;

export interface PrimitivePreset {
  kind: PrimitiveKind;
  label: string;
  defaultName: string;
  halfHeight: number;
  dimensions: string;
  color: string;
  materialLabel: string;
}

export const PRIMITIVE_PRESETS: Record<PrimitiveKind, PrimitivePreset> = {
  box: {
    kind: "box",
    label: "Cube",
    defaultName: "Cube",
    halfHeight: 0.55,
    dimensions: "1.1m × 1.1m × 1.1m",
    color: "#14b8a6",
    materialLabel: "Teal Studio Matte"
  },
  sphere: {
    kind: "sphere",
    label: "Sphere",
    defaultName: "Sphere",
    halfHeight: 0.6,
    dimensions: "1.2m diameter",
    color: "#38bdf8",
    materialLabel: "Sky Satin Finish"
  },
  cylinder: {
    kind: "cylinder",
    label: "Cylinder",
    defaultName: "Cylinder",
    halfHeight: 0.75,
    dimensions: "0.96m × 1.5m × 0.96m",
    color: "#f59e0b",
    materialLabel: "Warm Amber Clay"
  },
  cone: {
    kind: "cone",
    label: "Cone",
    defaultName: "Cone",
    halfHeight: 0.65,
    dimensions: "1.1m × 1.3m × 1.1m",
    color: "#fb7185",
    materialLabel: "Coral Polymer"
  },
  torus: {
    kind: "torus",
    label: "Torus",
    defaultName: "Torus",
    halfHeight: 0.56,
    dimensions: "1.12m × 1.12m × 0.28m",
    color: "#a78bfa",
    materialLabel: "Violet Anodized"
  },
  plane: {
    kind: "plane",
    label: "Plane",
    defaultName: "Plane",
    halfHeight: 0.02,
    dimensions: "1.6m × 0.02m × 1.6m",
    color: "#94a3b8",
    materialLabel: "Neutral Slate Surface"
  }
};

export const PRIMITIVE_ORDER: PrimitiveKind[] = [
  "box",
  "sphere",
  "cylinder",
  "cone",
  "torus",
  "plane"
];

export function roundToThree(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function radToDeg(rad: number): number {
  return roundToThree((rad * 180) / Math.PI);
}

export function degToRad(deg: number): number {
  return roundToThree((deg * Math.PI) / 180);
}

/**
 * Validates and clamps one numeric transform axis.
 * Non-finite inputs (`NaN`, `Infinity`) safely revert to `fallback`.
 */
export function sanitizeAxisValue(
  value: number,
  min: number,
  max: number,
  fallback: number
): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  const clamped = Math.min(max, Math.max(min, value));
  return roundToThree(clamped);
}

export function sanitizeVec3(next: Vec3, min: number, max: number, fallback: Vec3): Vec3 {
  return [
    sanitizeAxisValue(next[0], min, max, fallback[0]),
    sanitizeAxisValue(next[1], min, max, fallback[1]),
    sanitizeAxisValue(next[2], min, max, fallback[2])
  ];
}

export function sanitizeTransformPatch(
  current: { position: Vec3; rotation: Vec3; scale: Vec3 },
  patch: Partial<{ position: Vec3; rotation: Vec3; scale: Vec3 }>
): { position: Vec3; rotation: Vec3; scale: Vec3 } {
  return {
    position: patch.position
      ? sanitizeVec3(
          patch.position,
          TRANSFORM_BOUNDS.positionMin,
          TRANSFORM_BOUNDS.positionMax,
          current.position
        )
      : [...current.position],
    rotation: patch.rotation
      ? sanitizeVec3(
          patch.rotation,
          TRANSFORM_BOUNDS.rotationRadMin,
          TRANSFORM_BOUNDS.rotationRadMax,
          current.rotation
        )
      : [...current.rotation],
    scale: patch.scale
      ? sanitizeVec3(
          patch.scale,
          TRANSFORM_BOUNDS.scaleMin,
          TRANSFORM_BOUNDS.scaleMax,
          current.scale
        )
      : [...current.scale]
  };
}

/** Parses user text into a finite number, returning null when invalid or incomplete. */
export function parseFiniteNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "-" || trimmed === "." || trimmed === "-.") {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}
