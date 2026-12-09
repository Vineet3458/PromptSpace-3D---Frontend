import { requestJson } from "./apiClient";
import type {
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  UserProfileDto
} from "../types/api";

export async function registerUser(input: RegisterRequest): Promise<UserProfileDto> {
  const data = await requestJson<{ user: UserProfileDto }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(input)
  });
  return data.user;
}

export async function loginUser(input: LoginRequest): Promise<UserProfileDto> {
  const data = await requestJson<{ user: UserProfileDto }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input)
  });
  return data.user;
}

export async function logoutUser(): Promise<void> {
  await requestJson<{ ok: boolean }>("/api/auth/logout", {
    method: "POST"
  });
}

export async function getCurrentUser(): Promise<UserProfileDto> {
  const data = await requestJson<{ user: UserProfileDto }>("/api/auth/me");
  return data.user;
}

export async function updateCurrentUserProfile(
  input: UpdateProfileRequest
): Promise<UserProfileDto> {
  const data = await requestJson<{ user: UserProfileDto }>("/api/auth/me", {
    method: "PATCH",
    body: JSON.stringify(input)
  });
  return data.user;
}
