import { requestJson } from "./apiClient";
import type {
  Generated3dAssetDto,
  Generation3dMode,
  Generation3dStatusDto,
  GenerationJobDto,
  JobQueueHealthDto
} from "../types/jobs";
import type { SceneNode } from "../types/scene";

const SESSION_STORAGE_KEY = "promptspace3d_job_client_session";

/**
 * Generates or restores a stable per-browser client session token used to scope guest jobs
 * and Socket.IO project rooms when the user has not signed in with a full JWT account yet.
 */
export function getJobClientSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `gs_${crypto.randomUUID().replace(/-/g, "")}`
        : `gs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, generated);
    return generated;
  } catch {
    return "gs_default_local_session_01";
  }
}

function sessionHeaders(): Record<string, string> {
  return {
    "x-client-session": getJobClientSessionId()
  };
}

export async function getJobQueueHealth(): Promise<JobQueueHealthDto> {
  return requestJson<JobQueueHealthDto>("/api/jobs/health", {
    headers: sessionHeaders()
  });
}

export async function listSceneJobs(sceneId: string, limit = 8): Promise<GenerationJobDto[]> {
  const params = new URLSearchParams({
    sceneId,
    limit: String(limit)
  });
  const data = await requestJson<{ jobs: GenerationJobDto[] }>(`/api/jobs?${params.toString()}`, {
    headers: sessionHeaders()
  });
  return data.jobs;
}

function buildSceneContextPayload(input: {
  sceneId: string;
  sceneName: string;
  selectedId: string | null;
  nodes: readonly SceneNode[];
}) {
  return {
    sceneId: input.sceneId,
    sceneName: input.sceneName,
    selectedId: input.selectedId,
    nodes: input.nodes.map((node) => ({
      id: node.id,
      name: node.name,
      kind: node.kind,
      parentId: node.parentId,
      visible: node.visible,
      locked: node.locked,
      position: node.position,
      rotation: node.rotation,
      scale: node.scale,
      ...(node.kind === "mesh" ? { primitive: node.primitive } : {}),
      ...(node.kind === "asset" ? { assetId: node.assetId } : {})
    }))
  };
}

export async function enqueueScenePlanJob(input: {
  prompt: string;
  sceneId: string;
  sceneName: string;
  selectedId: string | null;
  nodes: readonly SceneNode[];
}): Promise<{ job: GenerationJobDto; deduplicated: boolean }> {
  return requestJson<{ job: GenerationJobDto; deduplicated: boolean }>("/api/jobs", {
    method: "POST",
    headers: sessionHeaders(),
    body: JSON.stringify({
      kind: "ai-scene-plan",
      prompt: input.prompt,
      sceneContext: buildSceneContextPayload(input)
    })
  });
}

export async function getJobStatus(jobId: string): Promise<GenerationJobDto> {
  const data = await requestJson<{ job: GenerationJobDto }>(
    `/api/jobs/${encodeURIComponent(jobId)}`,
    {
      headers: sessionHeaders()
    }
  );
  return data.job;
}

export async function cancelSceneJob(jobId: string): Promise<GenerationJobDto> {
  const data = await requestJson<{ job: GenerationJobDto }>(
    `/api/jobs/${encodeURIComponent(jobId)}/cancel`,
    {
      method: "POST",
      headers: sessionHeaders()
    }
  );
  return data.job;
}

export async function enqueue3dGenerationJob(input: {
  mode: Generation3dMode;
  prompt: string;
  imageDataUrl?: string;
  sceneId: string;
  sceneName: string;
  selectedId: string | null;
  nodes: readonly SceneNode[];
}): Promise<{ job: GenerationJobDto; deduplicated: boolean }> {
  return requestJson<{ job: GenerationJobDto; deduplicated: boolean }>("/api/jobs", {
    method: "POST",
    headers: sessionHeaders(),
    body: JSON.stringify({
      kind: "generate-3d-asset",
      mode: input.mode,
      prompt: input.prompt,
      ...(input.imageDataUrl ? { imageDataUrl: input.imageDataUrl } : {}),
      sceneContext: buildSceneContextPayload(input)
    })
  });
}

export async function getGeneration3dStatus(): Promise<Generation3dStatusDto> {
  return requestJson<Generation3dStatusDto>("/api/3d/status", {
    headers: sessionHeaders()
  });
}

export async function listGenerated3dAssets(
  sceneId: string,
  limit = 8
): Promise<Generated3dAssetDto[]> {
  const params = new URLSearchParams({
    sceneId,
    limit: String(limit)
  });
  const data = await requestJson<{ assets: Generated3dAssetDto[] }>(
    `/api/3d/assets?${params.toString()}`,
    {
      headers: sessionHeaders()
    }
  );
  return data.assets;
}
