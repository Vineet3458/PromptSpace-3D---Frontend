import type { ScenePlanResponseDto } from "./ai";

export type GenerationJobStatus = "queued" | "processing" | "succeeded" | "failed" | "cancelled";
export type GenerationJobKind = "ai-scene-plan";
export type QueueBackendMode = "bullmq" | "memory";

export interface GenerationJobDto {
  jobId: string;
  sceneId: string;
  kind: GenerationJobKind;
  prompt: string;
  provider: "local-heuristic" | "ollama";
  queueBackend: QueueBackendMode;
  status: GenerationJobStatus;
  progress: number;
  stage: string;
  attempt: number;
  maxAttempts: number;
  timeoutMs: number;
  result?: ScenePlanResponseDto;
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
