import { ApiClientError, requestJson } from "./apiClient";
import type {
  ApiScenePayload,
  CreateProjectRequest,
  ProjectDetailDto,
  ProjectSummaryDto,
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
