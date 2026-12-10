import { describe, expect, it } from "vitest";
import type { SceneNode } from "../types/scene";
import { validateSceneSpatial } from "./spatialValidation";

function makeBox(
  id: string,
  name: string,
  position: [number, number, number],
  locked = false
): SceneNode {
  return {
    id,
    name,
    kind: "mesh",
    primitive: "box",
    parentId: null,
    visible: true,
    locked,
    position,
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    dimensions: "1.1m × 1.1m × 1.1m",
    material: { color: "#14b8a6", roughness: 0.4, metalness: 0.1, label: "Matte" }
  };
}

function makeAsset(
  id: string,
  name: string,
  dimensions: string,
  position: [number, number, number],
  locked = false
): SceneNode {
  return {
    id,
    name,
    kind: "asset",
    assetId: "asset-studio-desk",
    modelUrl: "/assets/models/studio-desk.glb",
    format: "glb",
    dimensions,
    source: "Starter",
    license: "CC0-1.0",
    attribution: "PromptSpace",
    parentId: null,
    visible: true,
    locked,
    position,
    rotation: [0, 0, 0],
    scale: [1, 1, 1]
  };
}

describe("Step 14 — Scene spatial validation & placement assistance", () => {
  it("reports a clean status for grounded furniture and surface-mounted props on a desk", () => {
    const desk = makeAsset("desk-1", "Studio Desk", "1.6m × 0.77m × 0.78m", [0, 0, 0]);
    const monitor = makeAsset("mon-1", "Studio Monitor", "0.76m × 0.55m × 0.36m", [0, 0.77, -0.1]);
    const lamp = makeAsset("lamp-1", "Floor Lamp", "0.52m × 1.68m × 0.44m", [-1.45, 0, -0.3]);

    const report = validateSceneSpatial([desk, monitor, lamp]);
    expect(report.status).toBe("valid");
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);
    expect(report.nodeBoxes["mon-1"]?.min[1]).toBeCloseTo(0.77, 2);
  });

  it("distinguishes severe floor penetration (failure) from slight floor clip (warning) and computes snap fix", () => {
    const deepClip = makeBox("box-deep", "Deep Box", [0, 0.1, 0]);
    const deepReport = validateSceneSpatial([deepClip]);
    expect(deepReport.status).toBe("invalid");
    expect(deepReport.errorCount).toBe(1);
    expect(deepReport.issues[0]).toMatchObject({
      severity: "error",
      code: "FLOOR_PENETRATION",
      suggestion: { targetNodeId: "box-deep", nextPosition: [0, 0.55, 0] }
    });

    const slightClip = makeBox("box-mild", "Mild Box", [0, 0.52, 0]);
    const mildReport = validateSceneSpatial([slightClip]);
    expect(mildReport.status).toBe("warnings");
    expect(mildReport.errorCount).toBe(0);
    expect(mildReport.warningCount).toBe(1);
    expect(mildReport.issues[0]?.severity).toBe("warning");
  });

  it("detects object intersections, out-of-bounds placement, near-wall warnings, and floating objects", () => {
    const cubeA = makeBox("cube-a", "Cube A", [0, 0.55, 0]);
    const cubeB = makeBox("cube-b", "Cube B", [0.4, 0.55, 0]); // overlaps by 0.7m -> failure
    const farChair = makeBox("far-cube", "Out Cube", [8.0, 0.55, 0]); // outside ±6.5m -> failure
    const wallBox = makeBox("wall-cube", "Wall Cube", [5.85, 0.55, 2.0]); // 0.1m from wall -> warning
    const floatingLamp = makeAsset(
      "float-lamp",
      "Floating Lamp",
      "0.5m × 1.5m × 0.5m",
      [-2.5, 1.4, -2]
    );

    const report = validateSceneSpatial([cubeA, cubeB, farChair, wallBox, floatingLamp]);
    const codes = report.issues.map((i) => i.code);
    expect(report.status).toBe("invalid");
    expect(codes).toContain("OBJECT_INTERSECTION");
    expect(codes).toContain("OUT_OF_ROOM_BOUNDS");
    expect(codes).toContain("NEAR_ROOM_BOUNDARY");
    expect(codes).toContain("FLOATING_OBJECT");

    const floatIssue = report.issues.find((i) => i.code === "FLOATING_OBJECT");
    expect(floatIssue?.severity).toBe("warning");
    expect(floatIssue?.suggestion?.nextPosition[1]).toBe(0);

    const overlapIssue = report.issues.find((i) => i.code === "OBJECT_INTERSECTION");
    expect(overlapIssue?.severity).toBe("error");
    expect(overlapIssue?.suggestion?.targetNodeId).toBe("cube-b");
  });

  it("respects locked objects cleanly without suggesting illegal moves", () => {
    const lockedA = makeBox("locked-a", "Locked A", [0, 0.55, 0], true);
    const unlockedB = makeBox("unlocked-b", "Unlocked B", [0.3, 0.55, 0], false);
    const reportPartialLock = validateSceneSpatial([lockedA, unlockedB]);
    expect(reportPartialLock.issues[0]?.suggestion?.targetNodeId).toBe("unlocked-b");

    const lockedB = makeBox("locked-b", "Locked B", [0.3, 0.55, 0], true);
    const reportBothLocked = validateSceneSpatial([lockedA, lockedB]);
    expect(reportBothLocked.issues[0]?.lockedBlocked).toBe(true);
    expect(reportBothLocked.issues[0]?.suggestion).toBeUndefined();
  });
});
