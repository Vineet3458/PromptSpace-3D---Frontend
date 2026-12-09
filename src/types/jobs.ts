import type { ScenePlanResponseDto } from "./ai";

export type GenerationJobStatus = "queued" | "processing" | "succeeded" | "failed" | "cancelled";
export type GenerationJobKind = "ai-scene-plan" | "generate-3d-asset";
export type QueueBackendMode = "bullmq" | "memory";
export type Generation3dMode = "text-to-3d" | "image-to-3d";
export type GenerationJobProviderId =
  "local-heuristic" | "ollama" | "huggingface-gradio" | "procedural-glb";

export interface Generated3dAssetDto {
  assetId: string;
  sceneId: string;
  name: string;
  prompt: string;
  mode: Generation3dMode;
  provider: "huggingface-gradio" | "procedural-glb";
  modelName: string;
  fallbackUsed: boolean;
  fallbackReason?: string;
  format: "glb";
  modelUrl: string;
  objectKey: string;
  storageBackend: "s3" | "local-fs";
  dimensions: string;
  byteSize: number;
  meshCount: number;
  source: string;
  license: string;
  attribution: string;
  warnings: string[];
  createdAt: string;
}

export interface Generation3dStatusDto {
  providerMode: "auto" | "huggingface" | "procedural";
  supportedModes: Generation3dMode[];
  hfTextSpace: string;
  hfImageSpace: string;
  hfHasToken: boolean;
  fallbackLocalEnabled: boolean;
  storageBackend: "s3" | "local-fs";
  maxGlbMb: number;
  costPolicy: string;
}

export interface GenerationJobDto {
  jobId: string;
  sceneId: string;
  kind: GenerationJobKind;
  prompt: string;
  provider: GenerationJobProviderId;
  queueBackend: QueueBackendMode;
  status: GenerationJobStatus;
  progress: number;
  stage: string;
  attempt: number;
  maxAttempts: number;
  timeoutMs: number;
  result?: ScenePlanResponseDto;
  generatedAsset?: Generated3dAssetDto;
  errorSummary?: string;
  errorCode?: string;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
}

export interface JobQueueHealthDto {
  queueBackend: QueueBackendMode;
  initialized: boolean;
  maxAttempts: number;
  timeoutMs: number;
}
