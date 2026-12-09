import { afterEach, describe, expect, it, vi } from "vitest";
import { cancelSceneJob, enqueueScenePlanJob, getJobClientSessionId } from "./jobsApi";

describe("jobsApi client helpers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("generates a stable guest session ID format cleanly", () => {
    const sessionId = getJobClientSessionId();
    expect(sessionId).toMatch(/^[a-zA-Z0-9_-]{12,64}$/);
  });

  it("sends x-client-session header and scene context when enqueueing or cancelling jobs", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        deduplicated: false,
        job: {
          jobId: "job-abc123",
          sceneId: "scene-1",
          kind: "ai-scene-plan",
          prompt: "Add a lamp",
          provider: "local-heuristic",
          queueBackend: "memory",
          status: "queued",
          progress: 5,
          stage: "Queued",
          attempt: 1,
          maxAttempts: 2,
          timeoutMs: 60000,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      })
    }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await enqueueScenePlanJob({
      prompt: "Add a lamp",
      sceneId: "scene-1",
      sceneName: "Study",
      selectedId: null,
      nodes: []
    });

    expect(res.job.jobId).toBe("job-abc123");
    const firstCall = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(firstCall[0]).toMatch(/\/api\/jobs$/);
    expect((firstCall[1].headers as Record<string, string>)["x-client-session"]).toBeTruthy();

    await cancelSceneJob("job-abc123");
    const cancelCall = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(cancelCall[0]).toMatch(/\/api\/jobs\/job-abc123\/cancel$/);
    expect(cancelCall[1].method).toBe("POST");
  });
});
