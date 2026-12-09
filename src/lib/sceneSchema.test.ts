import { beforeEach, describe, expect, it } from "vitest";
import {
  clearRecoverySnapshot,
  deleteLocalScene,
  listLocalScenes,
  loadLocalScene,
  loadRecoverySnapshot,
  saveLocalScene,
  saveRecoverySnapshot
} from "./localPersistence";
import {
  parseSceneJsonText,
  SCENE_SCHEMA_VERSION,
  serializeSceneDocument,
  validateSceneDocument
} from "./sceneSchema";
import { createStarterSceneNodes } from "./starterScene";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    }
  };
}

describe("sceneSchema & localPersistence", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: createMemoryStorage() },
      configurable: true,
      writable: true
    });
  });

  it("serializes and validates a complete scene round-trip without losing data", () => {
    const nodes = createStarterSceneNodes("sample-room");
    const serialized = serializeSceneDocument({
      sceneId: "studio-1",
      sceneName: "Test Studio",
      starterMode: "sample-room",
      selectedId: "primitive-studio-cube",
      nodes
    });

    const jsonText = JSON.stringify(serialized);
    const parsed = parseSceneJsonText(jsonText);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.document.schemaVersion).toBe(SCENE_SCHEMA_VERSION);
      expect(parsed.document.nodes).toHaveLength(6);
      expect(parsed.document.selectedId).toBe("primitive-studio-cube");
    }
  });

  it("rejects malformed JSON, unsupported schema versions, and invalid transforms", () => {
    expect(parseSceneJsonText("{broken").ok).toBe(false);

    const nodes = createStarterSceneNodes("sample-room");
    const valid = serializeSceneDocument({
      sceneId: "studio-1",
      sceneName: "Test",
      starterMode: "sample-room",
      selectedId: null,
      nodes
    });

    expect(validateSceneDocument({ ...valid, schemaVersion: 99 }).ok).toBe(false);

    const badScaleNodes = valid.nodes.map((node, i) =>
      i === 1 ? { ...node, scale: [0, 1, 1] as [number, number, number] } : node
    );
    expect(validateSceneDocument({ ...valid, nodes: badScaleNodes }).ok).toBe(false);
  });

  it("rejects duplicate IDs, missing parents, and hierarchy cycles", () => {
    const nodes = createStarterSceneNodes("sample-room");
    const base = serializeSceneDocument({
      sceneId: "studio-1",
      sceneName: "Test",
      starterMode: "sample-room",
      selectedId: null,
      nodes
    });

    // Duplicate ID
    const dup = [...base.nodes, base.nodes[0]!];
    expect(validateSceneDocument({ ...base, nodes: dup }).ok).toBe(false);

    // Self-parenting cycle
    const selfCycle = base.nodes.map((n, idx) => (idx === 0 ? { ...n, parentId: n.id } : n));
    expect(validateSceneDocument({ ...base, nodes: selfCycle }).ok).toBe(false);

    // Missing parent
    const missingParent = base.nodes.map((n, idx) =>
      idx === 1 ? { ...n, parentId: "does-not-exist" } : n
    );
    expect(validateSceneDocument({ ...base, nodes: missingParent }).ok).toBe(false);
  });

  it("saves, loads, lists, deletes, and handles recovery drafts in localStorage", () => {
    const nodes = createStarterSceneNodes("sample-room");
    const doc = serializeSceneDocument({
      sceneId: "local-room",
      sceneName: "Local Room",
      starterMode: "sample-room",
      selectedId: "primitive-glass-sphere",
      nodes
    });

    expect(saveLocalScene(doc)).toEqual({ ok: true });
    const loaded = loadLocalScene("local-room");
    expect(loaded.status).toBe("found");
    if (loaded.status === "found") {
      expect(loaded.document.sceneName).toBe("Local Room");
      expect(loaded.document.nodes).toHaveLength(6);
    }

    expect(listLocalScenes()).toHaveLength(1);

    saveRecoverySnapshot({ ...doc, sceneName: "Unsaved Draft" });
    expect(loadRecoverySnapshot("local-room")?.sceneName).toBe("Unsaved Draft");
    clearRecoverySnapshot("local-room");
    expect(loadRecoverySnapshot("local-room")).toBeNull();

    deleteLocalScene("local-room");
    expect(loadLocalScene("local-room")).toEqual({ status: "missing" });
  });

  it("validates GLB asset nodes and blocks unsafe data or script model URLs", () => {
    const assetNode = {
      id: "asset-1",
      name: "Modular Studio Desk",
      kind: "asset" as const,
      parentId: null,
      visible: true,
      locked: false,
      position: [0, 0, 0] as [number, number, number],
      rotation: [0, 0, 0] as [number, number, number],
      scale: [1, 1, 1] as [number, number, number],
      assetId: "asset-studio-desk",
      modelUrl: "/assets/models/studio-desk.glb",
      format: "glb" as const,
      dimensions: "1.6m × 0.77m × 0.78m",
      source: "PromptSpace 3D Starter Pack (Self-hosted GLB)",
      license: "CC0-1.0",
      attribution: "Authored for PromptSpace 3D (CC0 1.0 Universal)"
    };

    const valid = serializeSceneDocument({
      sceneId: "asset-scene",
      sceneName: "Asset Scene",
      starterMode: "sample-room",
      selectedId: "asset-1",
      nodes: [assetNode]
    });

    const parsed = parseSceneJsonText(JSON.stringify(valid));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.document.nodes[0]).toMatchObject({
        kind: "asset",
        assetId: "asset-studio-desk",
        modelUrl: "/assets/models/studio-desk.glb"
      });
    }

    const unsafe = {
      ...valid,
      nodes: [{ ...assetNode, modelUrl: "data:model/gltf-binary;base64,AAAA" }]
    };
    expect(validateSceneDocument(unsafe).ok).toBe(false);
  });

  it("serializes and validates environment, lighting, and camera settings with backward-compatible defaults", () => {
    const nodes = createStarterSceneNodes("sample-room");
    const serialized = serializeSceneDocument({
      sceneId: "studio-lighting",
      sceneName: "Lighting Studio",
      starterMode: "sample-room",
      selectedId: null,
      nodes,
      environment: {
        backgroundColor: "#120e16",
        groundColor: "#1b1424",
        fogEnabled: false,
        fogColor: "#120e16",
        fogNear: 16,
        fogFar: 42
      },
      lighting: {
        ambient: { enabled: true, color: "#fed7aa", intensity: 0.35 },
        hemisphere: { enabled: true, skyColor: "#fbbf24", groundColor: "#1e1b4b", intensity: 0.45 },
        keyLight: {
          type: "spot",
          enabled: true,
          color: "#fbbf24",
          intensity: 2.2,
          position: [4, 8, 4],
          castShadow: true
        },
        fillLight: { enabled: true, color: "#818cf8", intensity: 0.55, position: [-5, 4, -4] }
      },
      camera: {
        projection: "perspective",
        fov: 35,
        orthoZoom: 80,
        preset: "front",
        position: [0, 1.85, 7.5],
        target: [0, 0.75, 0]
      }
    });

    const parsed = parseSceneJsonText(JSON.stringify(serialized));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.document.environment.fogEnabled).toBe(false);
      expect(parsed.document.lighting.keyLight.type).toBe("spot");
      expect(parsed.document.camera.fov).toBe(35);
      expect(parsed.document.camera.preset).toBe("front");
    }

    // Legacy document omitting environment/lighting/camera still parses with safe defaults
    const legacy = { ...serialized };
    delete (legacy as Record<string, unknown>).environment;
    delete (legacy as Record<string, unknown>).lighting;
    delete (legacy as Record<string, unknown>).camera;
    const legacyParsed = validateSceneDocument(legacy);
    expect(legacyParsed.ok).toBe(true);
    if (legacyParsed.ok) {
      expect(legacyParsed.document.lighting.keyLight.type).toBe("directional");
      expect(legacyParsed.document.camera.projection).toBe("perspective");
    }
  });
});
