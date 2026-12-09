import type {
  ApiScenePayload,
  CreateProjectRequest,
  ProjectDetailDto,
  ProjectSummaryDto,
  UpdateProjectRequest
} from "../types/api";
import type { ProjectCategory } from "../types/studio";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }

  get isOfflineOrDbUnavailable(): boolean {
    return this.status === 0 || this.status === 503;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers
      }
    });
  } catch (error) {
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      error instanceof Error ? error.message : "Backend API is unreachable."
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const errObj =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof (body as { error?: unknown }).error === "object" &&
      (body as { error?: unknown }).error !== null
        ? (body as { error: { code?: string; message?: string } }).error
        : null;

    throw new ApiClientError(
      response.status,
      errObj?.code ?? `HTTP_${response.status}`,
      errObj?.message ?? `Request failed with HTTP ${response.status}.`
    );
  }

  return body as T;
}

export async function listProjects(): Promise<ProjectSummaryDto[]> {
  const data = await requestJson<{ projects: ProjectSummaryDto[] }>("/api/projects");
  return data.projects;
}

export async function createProject(input: CreateProjectRequest): Promise<ProjectDetailDto> {
  const data = await requestJson<{ project: ProjectDetailDto }>("/api/projects", {
    method: "POST",
    body: JSON.stringify(input)
  });
  return data.project;
}

export async function getProject(projectId: string): Promise<ProjectDetailDto> {
  const data = await requestJson<{ project: ProjectDetailDto }>(
    `/api/projects/${encodeURIComponent(projectId)}`
  );
  return data.project;
}

export async function updateProject(
  projectId: string,
  input: UpdateProjectRequest
): Promise<ProjectDetailDto> {
  const data = await requestJson<{ project: ProjectDetailDto }>(
    `/api/projects/${encodeURIComponent(projectId)}`,
    {
      method: "PUT",
      body: JSON.stringify(input)
    }
  );
  return data.project;
}

export async function deleteProject(projectId: string): Promise<void> {
  await requestJson<{ deleted: boolean }>(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: "DELETE"
  });
}

/** Updates an existing backend project or creates it if it does not yet exist in MongoDB. */
export async function upsertProject(
  projectId: string,
  input: { name: string; category?: ProjectCategory; scene: ApiScenePayload }
): Promise<ProjectDetailDto> {
  try {
    return await updateProject(projectId, {
      name: input.name,
      category: input.category,
      scene: input.scene
    });
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      return await createProject({
        projectId,
        name: input.name,
        category: input.category,
        scene: input.scene
      });
    }
    throw error;
  }
}
