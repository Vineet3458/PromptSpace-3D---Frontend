import type { PrimitiveKind, Vec3 } from "./scene";

export type ScenePlanAction =
  | {
      type: "add";
      targetKind: "mesh";
      primitive: PrimitiveKind;
      name?: string;
      position?: Vec3;
      rotation?: Vec3;
      scale?: Vec3;
      material?: { color?: string; roughness?: number; metalness?: number; label?: string };
    }
  | {
      type: "add";
      targetKind: "asset";
      assetId: string;
      name?: string;
      position?: Vec3;
      rotation?: Vec3;
      scale?: Vec3;
      material?: { color?: string; roughness?: number; metalness?: number; label?: string };
    }
  | {
      type: "create";
      starterMode: "blank" | "sample-room";
      sceneName?: string;
      items: Array<
        | { targetKind: "mesh"; primitive: PrimitiveKind; name?: string; position?: Vec3 }
        | { targetKind: "asset"; assetId: string; name?: string; position?: Vec3 }
      >;
    }
  | {
      type: "edit";
      targetNodeId: string;
      name?: string;
      position?: Vec3;
      rotation?: Vec3;
      scale?: Vec3;
      visible?: boolean;
      material?: { color?: string; roughness?: number; metalness?: number; label?: string };
    }
  | {
      type: "remove";
      targetNodeId: string;
    }
  | {
      type: "replace";
      targetNodeId: string;
      replacement:
        { targetKind: "mesh"; primitive: PrimitiveKind } | { targetKind: "asset"; assetId: string };
      preserveTransform: boolean;
    }
  | {
      type: "style";
      targetNodeId?: string;
      materialPresetId?: string;
      environmentPresetId?: string;
      keyLightType?: "directional" | "point" | "spot";
      cameraPreset?: "isometric" | "front" | "side" | "top";
      fogEnabled?: boolean;
    };

export interface ScenePlanResponseDto {
  status: "ready" | "needs_clarification";
  provider: "local-heuristic" | "ollama";
  fallbackUsed: boolean;
  fallbackReason?: string;
  intent: "create" | "add" | "edit" | "remove" | "replace" | "style" | "clarify";
  summary: string;
  clarificationQuestion?: string;
  warnings: string[];
  plan: {
    planId: string;
    schemaVersion: 1;
    actions: ScenePlanAction[];
  };
}

export interface AiStatusDto {
  provider: "local-heuristic" | "ollama";
  ollamaConfigured: boolean;
  ollamaModel: string;
  supportedActions: string[];
}
