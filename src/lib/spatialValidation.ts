import { buildNodeMap, isEffectivelyLocked, isEffectivelyVisible } from "./sceneGraph";
import { PRIMITIVE_PRESETS } from "./transform";
import type { SceneNode, Vec3 } from "../types/scene";

export type SpatialIssueSeverity = "error" | "warning";

export type SpatialIssueCode =
  | "FLOOR_PENETRATION"
  | "OBJECT_INTERSECTION"
  | "OUT_OF_ROOM_BOUNDS"
  | "NEAR_ROOM_BOUNDARY"
  | "FLOATING_OBJECT";

export interface RoomBoundsConfig {
  halfWidth: number;
  halfDepth: number;
  height: number;
}

export const DEFAULT_ROOM_BOUNDS: RoomBoundsConfig = {
  halfWidth: 6.5,
  halfDepth: 6.5,
  height: 5.0
};

export interface NodeWorldAabb {
  nodeId: string;
  name: string;
  kind: "mesh" | "asset";
  locked: boolean;
  pivot: "center" | "bottom";
  min: Vec3;
  max: Vec3;
  center: Vec3;
  size: Vec3;
  volume: number;
}

export interface SpatialFixSuggestion {
  label: string;
  targetNodeId: string;
  nextPosition: Vec3;
}

export interface SpatialIssue {
  id: string;
  severity: SpatialIssueSeverity;
  code: SpatialIssueCode;
  title: string;
  description: string;
  nodeIds: string[];
  lockedBlocked: boolean;
  suggestion?: SpatialFixSuggestion;
}

export interface SpatialValidationReport {
  status: "valid" | "warnings" | "invalid";
  errorCount: number;
  warningCount: number;
  checkedObjectCount: number;
  roomBounds: RoomBoundsConfig;
  nodeBoxes: Record<string, NodeWorldAabb>;
  issues: SpatialIssue[];
}

function roundVec3(v: Vec3): Vec3 {
  return [
    Math.round(v[0] * 1000) / 1000,
    Math.round(v[1] * 1000) / 1000,
    Math.round(v[2] * 1000) / 1000
  ];
}

/** Parses stored dimension strings like `"1.6m × 0.77m × 0.78m"` or `"1.2m diameter"`. */
export function parseDimensionsString(dimensionsText: string): Vec3 | null {
  const numbers = dimensionsText.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (numbers.length >= 3 && numbers.slice(0, 3).every((n) => Number.isFinite(n) && n > 0)) {
    return [numbers[0]!, numbers[1]!, numbers[2]!];
  }
  if (numbers.length === 1 && Number.isFinite(numbers[0]) && numbers[0]! > 0) {
    const d = numbers[0]!;
    return [d, d, d];
  }
  return null;
}

export function getNodeLocalDimensions(node: SceneNode): Vec3 {
  if (node.kind === "mesh") {
    const parsed = parseDimensionsString(node.dimensions);
    if (parsed && node.primitive !== "plane") {
      return parsed;
    }
    const preset = PRIMITIVE_PRESETS[node.primitive];
    if (node.primitive === "box") return [1.1, 1.1, 1.1];
    if (node.primitive === "sphere") return [1.2, 1.2, 1.2];
    if (node.primitive === "cylinder") return [0.96, 1.5, 0.96];
    if (node.primitive === "cone") return [1.1, 1.3, 1.1];
    if (node.primitive === "torus") return [1.12, 1.12, 0.28];
    if (node.primitive === "plane") return [1.6, preset.halfHeight * 2, 1.6];
  }

  if (node.kind === "asset") {
    return parseDimensionsString(node.dimensions) ?? [1.0, 1.0, 1.0];
  }

  return [0, 0, 0];
}

function buildRotationMatrix3(
  rotation: Vec3
): [[number, number, number], [number, number, number], [number, number, number]] {
  const [rx, ry, rz] = rotation;
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  // Standard Three.js XYZ intrinsic Euler rotation matrix
  return [
    [cy * cz, -cy * sz, sy],
    [cx * sz + cz * sx * sy, cx * cz - sx * sy * sz, -cy * sx],
    [sx * sz - cx * cz * sy, cz * sx + cx * sy * sz, cx * cy]
  ];
}

function rotatePoint(m: ReturnType<typeof buildRotationMatrix3>, p: Vec3): Vec3 {
  return [
    m[0][0] * p[0] + m[0][1] * p[1] + m[0][2] * p[2],
    m[1][0] * p[0] + m[1][1] * p[1] + m[1][2] * p[2],
    m[2][0] * p[0] + m[2][1] * p[1] + m[2][2] * p[2]
  ];
}

function getWorldTransform(
  node: SceneNode,
  nodeMap: Map<string, SceneNode>
): { position: Vec3; rotation: Vec3; scale: Vec3 } {
  const chain: SceneNode[] = [];
  const visited = new Set<string>();
  let current: SceneNode | undefined = node;

  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    chain.unshift(current);
    current = current.parentId ? nodeMap.get(current.parentId) : undefined;
  }

  let worldPos: Vec3 = [0, 0, 0];
  let worldRot: Vec3 = [0, 0, 0];
  let worldScale: Vec3 = [1, 1, 1];

  for (const item of chain) {
    const m = buildRotationMatrix3(worldRot);
    const scaledLocal: Vec3 = [
      item.position[0] * worldScale[0],
      item.position[1] * worldScale[1],
      item.position[2] * worldScale[2]
    ];
    const rotated = rotatePoint(m, scaledLocal);
    worldPos = [worldPos[0] + rotated[0], worldPos[1] + rotated[1], worldPos[2] + rotated[2]];
    worldRot = [
      worldRot[0] + item.rotation[0],
      worldRot[1] + item.rotation[1],
      worldRot[2] + item.rotation[2]
    ];
    worldScale = [
      worldScale[0] * item.scale[0],
      worldScale[1] * item.scale[1],
      worldScale[2] * item.scale[2]
    ];
  }

  return { position: worldPos, rotation: worldRot, scale: worldScale };
}

/** Computes world-space axis-aligned bounding box for a mesh or GLB asset node. */
export function computeNodeWorldAabb(
  node: SceneNode,
  nodeMap: Map<string, SceneNode>
): NodeWorldAabb | null {
  if (node.kind === "group") {
    return null;
  }

  const localDims = getNodeLocalDimensions(node);
  const { position, rotation, scale } = getWorldTransform(node, nodeMap);
  const halfExtents: Vec3 = [
    Math.abs(localDims[0] * scale[0]) / 2,
    Math.abs(localDims[1] * scale[1]) / 2,
    Math.abs(localDims[2] * scale[2]) / 2
  ];

  // Curated & normalized GLB models are anchored at floor center (y = 0 -> height)
  const pivot: "center" | "bottom" = node.kind === "asset" ? "bottom" : "center";
  const m = buildRotationMatrix3(rotation);
  const localCenterOffset: Vec3 = pivot === "bottom" ? [0, halfExtents[1], 0] : [0, 0, 0];
  const rotatedCenterOffset = rotatePoint(m, localCenterOffset);
  const center: Vec3 = [
    position[0] + rotatedCenterOffset[0],
    position[1] + rotatedCenterOffset[1],
    position[2] + rotatedCenterOffset[2]
  ];

  const rotatedHalfX =
    Math.abs(m[0][0]) * halfExtents[0] +
    Math.abs(m[0][1]) * halfExtents[1] +
    Math.abs(m[0][2]) * halfExtents[2];
  const rotatedHalfY =
    Math.abs(m[1][0]) * halfExtents[0] +
    Math.abs(m[1][1]) * halfExtents[1] +
    Math.abs(m[1][2]) * halfExtents[2];
  const rotatedHalfZ =
    Math.abs(m[2][0]) * halfExtents[0] +
    Math.abs(m[2][1]) * halfExtents[1] +
    Math.abs(m[2][2]) * halfExtents[2];

  const min: Vec3 = roundVec3([
    center[0] - rotatedHalfX,
    center[1] - rotatedHalfY,
    center[2] - rotatedHalfZ
  ]);
  const max: Vec3 = roundVec3([
    center[0] + rotatedHalfX,
    center[1] + rotatedHalfY,
    center[2] + rotatedHalfZ
  ]);
  const size: Vec3 = roundVec3([max[0] - min[0], max[1] - min[1], max[2] - min[2]]);

  return {
    nodeId: node.id,
    name: node.name,
    kind: node.kind,
    locked: isEffectivelyLocked(node.id, nodeMap),
    pivot,
    min,
    max,
    center: roundVec3(center),
    size,
    volume: Math.max(0.0001, size[0] * size[1] * size[2])
  };
}

function horizontalOverlapArea(a: NodeWorldAabb, b: NodeWorldAabb): number {
  const ox = Math.max(0, Math.min(a.max[0], b.max[0]) - Math.max(a.min[0], b.min[0]));
  const oz = Math.max(0, Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2]));
  return ox * oz;
}

/**
 * Evaluates bounding-box geometry across visible scene nodes to detect floor penetration,
 * room-boundary issues, object intersections, and floating objects with user-controlled fixes.
 */
export function validateSceneSpatial(
  nodes: readonly SceneNode[],
  roomBounds: RoomBoundsConfig = DEFAULT_ROOM_BOUNDS
): SpatialValidationReport {
  const nodeMap = buildNodeMap(nodes);
  const nodeBoxes: Record<string, NodeWorldAabb> = {};
  const boxList: NodeWorldAabb[] = [];
  const rawNodeById = new Map(nodes.map((n) => [n.id, n]));

  for (const node of nodes) {
    if (node.kind === "group" || !isEffectivelyVisible(node.id, nodeMap)) continue;
    const box = computeNodeWorldAabb(node, nodeMap);
    if (!box) continue;
    nodeBoxes[node.id] = box;
    boxList.push(box);
  }

  const issues: SpatialIssue[] = [];

  // 1. Floor penetration & room boundary checks per object
  for (const box of boxList) {
    const rawNode = rawNodeById.get(box.nodeId)!;
    const minY = box.min[1];

    if (minY < -0.005) {
      const severe = minY < -0.05;
      const fixY = Number((rawNode.position[1] - minY).toFixed(3));
      issues.push({
        id: `floor-${box.nodeId}`,
        severity: severe ? "error" : "warning",
        code: "FLOOR_PENETRATION",
        title: `${box.name} penetrates the studio floor`,
        description: `Bottom extends ${Math.abs(minY).toFixed(2)}m below floor plane (Y = 0).`,
        nodeIds: [box.nodeId],
        lockedBlocked: box.locked,
        ...(!box.locked
          ? {
              suggestion: {
                label: `Snap to floor (Y = ${fixY})`,
                targetNodeId: box.nodeId,
                nextPosition: [rawNode.position[0], fixY, rawNode.position[2]]
              }
            }
          : {})
      });
    }

    const overX = Math.max(box.max[0] - roomBounds.halfWidth, -roomBounds.halfWidth - box.min[0]);
    const overZ = Math.max(box.max[2] - roomBounds.halfDepth, -roomBounds.halfDepth - box.min[2]);
    const overTop = box.max[1] - roomBounds.height;

    if (overX > 0.01 || overZ > 0.01 || overTop > 0.01) {
      const clampedX = Math.max(
        -roomBounds.halfWidth + box.size[0] / 2,
        Math.min(roomBounds.halfWidth - box.size[0] / 2, box.center[0])
      );
      const clampedZ = Math.max(
        -roomBounds.halfDepth + box.size[2] / 2,
        Math.min(roomBounds.halfDepth - box.size[2] / 2, box.center[2])
      );
      const deltaX = clampedX - box.center[0];
      const deltaZ = clampedZ - box.center[2];
      const maxClampedTop = overTop > 0.01 ? -overTop : 0;

      issues.push({
        id: `bounds-${box.nodeId}`,
        severity: "error",
        code: "OUT_OF_ROOM_BOUNDS",
        title: `${box.name} extends outside room bounds`,
        description: `Exceeds the ${roomBounds.halfWidth * 2}m × ${roomBounds.height}m × ${roomBounds.halfDepth * 2}m studio workspace envelope.`,
        nodeIds: [box.nodeId],
        lockedBlocked: box.locked,
        ...(!box.locked
          ? {
              suggestion: {
                label: "Move inside room bounds",
                targetNodeId: box.nodeId,
                nextPosition: [
                  Number((rawNode.position[0] + deltaX).toFixed(3)),
                  Number((rawNode.position[1] + maxClampedTop).toFixed(3)),
                  Number((rawNode.position[2] + deltaZ).toFixed(3))
                ]
              }
            }
          : {})
      });
    } else {
      const wallMargin = Math.min(
        roomBounds.halfWidth - box.max[0],
        box.min[0] + roomBounds.halfWidth,
        roomBounds.halfDepth - box.max[2],
        box.min[2] + roomBounds.halfDepth
      );
      if (wallMargin >= -0.01 && wallMargin < 0.2) {
        issues.push({
          id: `near-wall-${box.nodeId}`,
          severity: "warning",
          code: "NEAR_ROOM_BOUNDARY",
          title: `${box.name} sits very close to room boundary`,
          description: `Only ${Math.max(0, wallMargin).toFixed(2)}m clearance from studio perimeter wall.`,
          nodeIds: [box.nodeId],
          lockedBlocked: box.locked
        });
      }
    }

    // Floating check: only warn if bottom > 0.15m and no object surface sits underneath it
    if (minY > 0.15) {
      const hasSupportBelow = boxList.some((other) => {
        if (other.nodeId === box.nodeId) return false;
        const gap = Math.abs(minY - other.max[1]);
        if (gap > 0.1) return false;
        return horizontalOverlapArea(box, other) > 0.01;
      });

      if (!hasSupportBelow) {
        const dropY = Number((rawNode.position[1] - minY).toFixed(3));
        issues.push({
          id: `float-${box.nodeId}`,
          severity: "warning",
          code: "FLOATING_OBJECT",
          title: `${box.name} is floating above floor`,
          description: `Elevated ${minY.toFixed(2)}m with no supporting desk or pedestal directly beneath it.`,
          nodeIds: [box.nodeId],
          lockedBlocked: box.locked,
          ...(!box.locked
            ? {
                suggestion: {
                  label: `Drop onto floor (Y = ${dropY})`,
                  targetNodeId: box.nodeId,
                  nextPosition: [rawNode.position[0], dropY, rawNode.position[2]]
                }
              }
            : {})
        });
      }
    }
  }

  // 2. Pairwise object-object intersection checks
  for (let i = 0; i < boxList.length; i += 1) {
    for (let j = i + 1; j < boxList.length; j += 1) {
      const a = boxList[i]!;
      const b = boxList[j]!;

      const overlapX = Math.min(a.max[0], b.max[0]) - Math.max(a.min[0], b.min[0]);
      const overlapY = Math.min(a.max[1], b.max[1]) - Math.max(a.min[1], b.min[1]);
      const overlapZ = Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2]);

      // Ignore harmless surface-touching (e.g., monitor at y=0.77 on desk top y=0.77)
      if (overlapX <= 0.04 || overlapY <= 0.04 || overlapZ <= 0.04) {
        continue;
      }

      // Skip harmless thin floor mat / rug overlapping floor-resting legs slightly
      const aNode = rawNodeById.get(a.nodeId);
      const bNode = rawNodeById.get(b.nodeId);
      const isThinFloorPlane =
        (aNode?.kind === "mesh" && aNode.primitive === "plane" && a.max[1] <= 0.12) ||
        (bNode?.kind === "mesh" && bNode.primitive === "plane" && b.max[1] <= 0.12);
      if (isThinFloorPlane) {
        continue;
      }

      const minAxisOverlap = Math.min(overlapX, overlapY, overlapZ);
      const severe = minAxisOverlap > 0.22;

      // Pick unlocked node to nudge (prefer moving the second node when both unlocked)
      const movableBox = !b.locked ? b : !a.locked ? a : null;
      const anchorBox = movableBox?.nodeId === b.nodeId ? a : b;
      const movableRaw = movableBox ? rawNodeById.get(movableBox.nodeId) : undefined;

      let suggestion: SpatialFixSuggestion | undefined;
      if (movableBox && movableRaw) {
        const pushAlongX = overlapX <= overlapZ;
        const delta = pushAlongX
          ? (movableBox.center[0] >= anchorBox.center[0] ? 1 : -1) * (overlapX + 0.08)
          : (movableBox.center[2] >= anchorBox.center[2] ? 1 : -1) * (overlapZ + 0.08);
        const nextPos: Vec3 = pushAlongX
          ? [
              Number((movableRaw.position[0] + delta).toFixed(3)),
              movableRaw.position[1],
              movableRaw.position[2]
            ]
          : [
              movableRaw.position[0],
              movableRaw.position[1],
              Number((movableRaw.position[2] + delta).toFixed(3))
            ];

        suggestion = {
          label: `Separate ${movableBox.name} along ${pushAlongX ? "X" : "Z"}`,
          targetNodeId: movableBox.nodeId,
          nextPosition: nextPos
        };
      }

      issues.push({
        id: `overlap-${a.nodeId}-${b.nodeId}`,
        severity: severe ? "error" : "warning",
        code: "OBJECT_INTERSECTION",
        title: `"${a.name}" intersects "${b.name}"`,
        description: `Overlapping volumes (${overlapX.toFixed(2)}m × ${overlapY.toFixed(2)}m × ${overlapZ.toFixed(2)}m).`,
        nodeIds: [a.nodeId, b.nodeId],
        lockedBlocked: suggestion === undefined,
        ...(suggestion ? { suggestion } : {})
      });
    }
  }

  const errorCount = issues.filter((item) => item.severity === "error").length;
  const warningCount = issues.filter((item) => item.severity === "warning").length;
  const status = errorCount > 0 ? "invalid" : warningCount > 0 ? "warnings" : "valid";

  return {
    status,
    errorCount,
    warningCount,
    checkedObjectCount: boxList.length,
    roomBounds,
    nodeBoxes,
    issues
  };
}
