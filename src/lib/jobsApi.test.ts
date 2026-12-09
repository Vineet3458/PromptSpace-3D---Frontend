import { afterEach, describe, expect, it, vi } from "vitest";
import { useSceneStore } from "../stores/useSceneStore";
import {
  cancelSceneJob,
  enqueue3dGenerationJob,
  enqueueScenePlanJob,
  getJobClientSessionId
} from "./jobsApi";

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

  it("enqueues 3D asset generation jobs and inserts normalized GLB nodes into useSceneStore", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        deduplicated: false,
        job: {
          jobId: "job-3d01",
          sceneId: "scene-1",
          kind: "generate-3d-asset",
          prompt: "Wooden armchair",
          provider: "procedural-glb",
          queueBackend: "memory",
          status: "succeeded",
          progress: 100,
          stage: "Ready",
          attempt: 1,
          maxAttempts: 2,
          timeoutMs: 60000,
          generatedAsset: {
            assetId: "gen-aabbcc112233",
            sceneId: "scene-1",
            name: "Wooden armchair",
            prompt: "Wooden armchair",
            mode: "text-to-3d",
            provider: "procedural-glb",
            modelName: "PromptSpace3D Procedural GLB v1",
            fallbackUsed: false,
            format: "glb",
            modelUrl: "http://localhost:4000/api/3d/assets/gen-aabbcc112233.glb",
            objectKey: "generated-3d/gen-aabbcc112233.glb",
            storageBackend: "local-fs",
            dimensions: "0.7m × 1m × 0.65m",
            byteSize: 2048,
            meshCount: 1,
            source: "PromptSpace 3D Local Procedural GLB Synthesizer",
            license: "CC0-1.0",
            attribution: "Synthesized locally for PromptSpace 3D",
            warnings: [],
            createdAt: new Date().toISOString()
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      })
    }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await enqueue3dGenerationJob({
      mode: "text-to-3d",
      prompt: "Wooden armchair",
      sceneId: "scene-1",
      sceneName: "Studio",
      selectedId: null,
      nodes: []
    });

    expect(res.job.generatedAsset?.license).toBe("CC0-1.0");
    const insertedId = useSceneStore.getState().addGeneratedAssetNode(res.job.generatedAsset!);
    const node = useSceneStore.getState().nodes.find((n) => n.id === insertedId);
    expect(node?.kind).toBe("asset");
    if (node?.kind === "asset") {
      expect(node.modelUrl).toContain("gen-aabbcc112233.glb");
      expect(node.license).toBe("CC0-1.0");
      expect(node.attribution).toContain("PromptSpace 3D");
    }
  });
});
