import type {
  SceneCameraSettings,
  SceneEnvironmentSettings,
  SceneLightingSettings,
  SceneNode
} from "./scene";
import type { ProjectCategory } from "./studio";

export const APP_NAME = "PromptSpace 3D";
export const APP_VERSION = "0.1.0";

export interface HealthResponse {
  status: "ok";
  service: string;
  version: string;
  database?: "connected" | "disconnected";
  timestamp: string;
}

export interface UserProfileDto {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UpdateProfileRequest {
  name: string;
}

export interface ApiScenePayload {
  schemaVersion: 1;
  starterMode: "blank" | "sample-room";
  selectedId: string | null;
  nodes: SceneNode[];
  environment?: SceneEnvironmentSettings;
  lighting?: SceneLightingSettings;
  camera?: SceneCameraSettings;
  updatedAt?: string;
}

export interface ProjectSummaryDto {
  projectId: string;
  ownerId: string;
  name: string;
  category: ProjectCategory;
  description: string;
  objectCount: number;
  starterMode: "blank" | "sample-room";
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDetailDto extends ProjectSummaryDto {
  scene: ApiScenePayload;
}

export interface CreateProjectRequest {
  projectId?: string;
  name: string;
  category?: ProjectCategory;
  description?: string;
  scene?: ApiScenePayload;
}

export interface UpdateProjectRequest {
  name?: string;
  category?: ProjectCategory;
  description?: string;
  scene?: ApiScenePayload;
}

export interface ProjectVersionSummaryDto {
  versionId: string;
  projectId: string;
  label: string;
  kind: "manual" | "auto";
  objectCount: number;
  schemaVersion: number;
  createdAt: string;
  source?: "backend" | "local";
}

export interface RestoreProjectVersionResponse {
  project: ProjectDetailDto;
  backupVersion: ProjectVersionSummaryDto;
  restoredFromVersionId: string;
}
