import { create } from "zustand";
import { ApiClientError } from "../lib/apiClient";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  updateCurrentUserProfile
} from "../lib/authApi";
import type { LoginRequest, RegisterRequest, UserProfileDto } from "../types/api";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthStoreState {
  user: UserProfileDto | null;
  status: AuthStatus;
  error: string | null;

  checkSession: () => Promise<void>;
  login: (input: LoginRequest) => Promise<boolean>;
  register: (input: RegisterRequest) => Promise<boolean>;
  logout: () => Promise<void>;
  updateProfile: (name: string) => Promise<boolean>;
  clearError: () => void;
}

export const useAuthStore = create<AuthStoreState>((set) => ({
  user: null,
  status: "loading",
  error: null,

  checkSession: async () => {
    try {
      const user = await getCurrentUser();
      set({ user, status: "authenticated", error: null });
    } catch (error) {
      if (
        error instanceof ApiClientError &&
        (error.isUnauthorized || error.isOfflineOrDbUnavailable)
      ) {
        set({ user: null, status: "unauthenticated", error: null });
        return;
      }
      set({
        user: null,
        status: "unauthenticated",
        error: error instanceof Error ? error.message : "Failed to verify session."
      });
    }
  },

  login: async (input) => {
    set({ error: null });
    try {
      const user = await loginUser(input);
      set({ user, status: "authenticated", error: null });
      return true;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Unable to sign in."
      });
      return false;
    }
  },

  register: async (input) => {
    set({ error: null });
    try {
      const user = await registerUser(input);
      set({ user, status: "authenticated", error: null });
      return true;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Unable to register account."
      });
      return false;
    }
  },

  logout: async () => {
    try {
      await logoutUser();
    } finally {
      set({ user: null, status: "unauthenticated", error: null });
    }
  },

  updateProfile: async (name) => {
    set({ error: null });
    try {
      const user = await updateCurrentUserProfile({ name });
      set({ user, status: "authenticated", error: null });
      return true;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Unable to update profile."
      });
      return false;
    }
  },

  clearError: () => set({ error: null })
}));
