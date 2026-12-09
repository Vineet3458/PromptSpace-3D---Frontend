import { useCallback, useEffect, useState } from "react";
import type { HealthResponse } from "../types/api";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

export type ApiHealthState =
  | { status: "loading" }
  | { status: "ok"; data: HealthResponse }
  | { status: "error"; message: string };

async function fetchApiHealth(): Promise<ApiHealthState> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/health`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = (await response.json()) as HealthResponse;
    return { status: "ok", data };
  } catch (err) {
    return {
      status: "error",
      message: err instanceof Error ? err.message : "Failed to reach API"
    };
  }
}

/** Polls the Express `/api/health` endpoint on mount and on manual refresh. */
export function useApiHealth() {
  const [health, setHealth] = useState<ApiHealthState>({ status: "loading" });

  useEffect(() => {
    let active = true;

    void fetchApiHealth().then((nextState) => {
      if (active) {
        setHealth(nextState);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    setHealth({ status: "loading" });
    const nextState = await fetchApiHealth();
    setHealth(nextState);
  }, []);

  return { health, refresh, apiBaseUrl: API_BASE_URL };
}
