import type { CameraViewPresetId, KeyLightType, PrimitiveKind, Vec3 } from "./scene";

export interface AiMaterialPatch {
  color?: string;
  roughness?: number;
  metalness?: number;
  label?: string;
}

export interface AiStyleFields {
  targetNodeId?: string;
  materialPresetId?: string;
  material?: AiMaterialPatch;
  environmentPresetId?: string;
  backgroundColor?: string;
  groundColor?: string;
  fogEnabled?: boolean;
  keyLightType?: KeyLightType;
  keyLightColor?: string;
  keyLightIntensity?: number;
  ambientIntensity?: number;
  cameraPreset?: Exclude<CameraViewPresetId, "custom">;
}

export type AiObjectSpec =
  | {
      targetKind: "mesh";
      primitive: PrimitiveKind;
      name?: string;
      position?: Vec3;
      rotation?: Vec3;
      scale?: Vec3;
      material?: AiMaterialPatch;
    }
  | {
      targetKind: "asset";
      assetId: string;
      name?: string;
      position?: Vec3;
      rotation?: Vec3;
      scale?: Vec3;
      material?: AiMaterialPatch;
    };

export type ScenePlanAction =
  | (AiObjectSpec & { type: "add" })
  | {
      type: "create";
      starterMode: "blank" | "sample-room";
      sceneName?: string;
      items: AiObjectSpec[];
      style?: AiStyleFields;
    }
  | {
      type: "edit";
      targetNodeId: string;
      name?: string;
      position?: Vec3;
      rotation?: Vec3;
      scale?: Vec3;
      visible?: boolean;
      material?: AiMaterialPatch;
    }
  | {
      type: "remove";
      targetNodeId: string;
    }
  | {
      type: "replace";
      targetNodeId: string;
      replacement: AiObjectSpec;
      preserveTransform: boolean;
    }
  | ({ type: "style" } & AiStyleFields);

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
  ollamaHasApiKey?: boolean;
  supportedActions: string[];
}
