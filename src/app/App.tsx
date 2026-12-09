import { useEffect, useState } from "react";
import { APP_NAME, APP_VERSION, type HealthResponse } from "../types/api";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

type HealthState =
  | { status: "loading" }
  | { status: "ok"; data: HealthResponse }
  | { status: "error"; message: string };

export function App() {
  const [health, setHealth] = useState<HealthState>({ status: "loading" });

  useEffect(() => {
    let active = true;

    async function checkHealth() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/health`);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = (await response.json()) as HealthResponse;
        if (active) {
          setHealth({ status: "ok", data });
        }
      } catch (err) {
        if (active) {
          setHealth({
            status: "error",
            message: err instanceof Error ? err.message : "Failed to reach API"
          });
        }
      }
    }

    void checkHealth();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-neutral-950 px-6 text-neutral-100">
      <section className="w-full max-w-lg rounded-xl border border-neutral-800 bg-neutral-900/70 p-8 shadow-lg">
        <p className="text-xs font-medium tracking-widest text-emerald-400 uppercase">
          Step 0 — Environment Skeleton
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{APP_NAME}</h1>
        <p className="mt-2 text-sm text-neutral-400">
          Standalone client repository placeholder (v{APP_VERSION}). Product features begin in Step
          1.
        </p>

        <div className="mt-6 rounded-lg border border-neutral-800 bg-neutral-950/80 p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-neutral-400">Backend API Health</span>
            {health.status === "loading" && <span className="text-amber-400">Checking...</span>}
            {health.status === "ok" && (
              <span className="font-medium text-emerald-400">
                Connected ({health.data.service})
              </span>
            )}
            {health.status === "error" && (
              <span className="text-rose-400">Offline ({health.message})</span>
            )}
          </div>
          {health.status === "ok" && (
            <p className="mt-2 text-xs text-neutral-500">Timestamp: {health.data.timestamp}</p>
          )}
        </div>
      </section>
    </main>
  );
}
