import { ApiClientError, requestJson } from "./apiClient";
import type {
  ApiScenePayload,
  CreateProjectRequest,
  ProjectDetailDto,
  ProjectSummaryDto,
  ProjectVersionSummaryDto,
  RestoreProjectVersionResponse,
  UpdateProjectRequest
} from "../types/api";
import type { ProjectCategory } from "../types/studio";

export { ApiClientError };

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

export async function listProjectVersions(projectId: string): Promise<ProjectVersionSummaryDto[]> {
  const data = await requestJson<{ versions: ProjectVersionSummaryDto[] }>(
    `/api/projects/${encodeURIComponent(projectId)}/versions`
  );
  return data.versions.map((v) => ({ ...v, source: "backend" }));
}

export async function createProjectVersion(
  projectId: string,
  input: { label: string; kind?: "manual" | "auto"; scene?: ApiScenePayload }
): Promise<ProjectVersionSummaryDto> {
  const data = await requestJson<{ version: ProjectVersionSummaryDto }>(
    `/api/projects/${encodeURIComponent(projectId)}/versions`,
    {
      method: "POST",
      body: JSON.stringify(input)
    }
  );
  return { ...data.version, source: "backend" };
}

export async function restoreProjectVersion(
  projectId: string,
  versionId: string
): Promise<RestoreProjectVersionResponse> {
  return requestJson<RestoreProjectVersionResponse>(
    `/api/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(versionId)}/restore`,
    { method: "POST" }
  );
}
