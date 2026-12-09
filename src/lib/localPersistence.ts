import { validateSceneDocument, type SceneDocument } from "./sceneSchema";

const PROJECTS_STORAGE_KEY = "promptspace3d:projects:v1";
const RECOVERY_STORAGE_KEY = "promptspace3d:recovery:v1";

export type LocalLoadResult =
  | { status: "found"; document: SceneDocument }
  | { status: "missing" }
  | { status: "corrupted"; error: string };

function getSafeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readProjectsMap(): Record<string, unknown> {
  const storage = getSafeStorage();
  if (!storage) return {};

  const raw = storage.getItem(PROJECTS_STORAGE_KEY);
  if (!raw) return {};

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return {};
  }
  return {};
}

/** Persists a validated SceneDocument into local browser storage keyed by `sceneId`. */
export function saveLocalScene(doc: SceneDocument): { ok: true } | { ok: false; error: string } {
  const storage = getSafeStorage();
  if (!storage) {
    return { ok: false, error: "Browser localStorage is unavailable." };
  }

  try {
    const map = readProjectsMap();
    map[doc.sceneId] = doc;
    storage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(map));
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `Unable to save locally (${error.message}).`
          : "Unable to save scene to localStorage."
    };
  }
}

/** Loads and validates a saved local scene by `sceneId`. */
export function loadLocalScene(sceneId: string): LocalLoadResult {
  const storage = getSafeStorage();
  if (!storage) return { status: "missing" };

  const raw = storage.getItem(PROJECTS_STORAGE_KEY);
  if (!raw) return { status: "missing" };

  let map: unknown;
  try {
    map = JSON.parse(raw);
  } catch {
    return { status: "corrupted", error: "Local saved project storage contains invalid JSON." };
  }

  if (typeof map !== "object" || map === null || Array.isArray(map)) {
    return { status: "corrupted", error: "Local saved project index is malformed." };
  }

  const entry = (map as Record<string, unknown>)[sceneId];
  if (entry === undefined) return { status: "missing" };

  const validated = validateSceneDocument(entry);
  if (!validated.ok) {
    return { status: "corrupted", error: validated.error };
  }

  return { status: "found", document: validated.document };
}

/** Lists all valid saved local projects sorted by most recently updated first. */
export function listLocalScenes(): SceneDocument[] {
  const map = readProjectsMap();
  const docs: SceneDocument[] = [];

  for (const rawDoc of Object.values(map)) {
    const validated = validateSceneDocument(rawDoc);
    if (validated.ok) {
      docs.push(validated.document);
    }
  }

  return docs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function deleteLocalScene(sceneId: string): void {
  const storage = getSafeStorage();
  if (!storage) return;

  try {
    const map = readProjectsMap();
    if (!(sceneId in map)) return;
    delete map[sceneId];
    storage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage write errors during cleanup
  }
}

function readRecoveryMap(): Record<string, unknown> {
  const storage = getSafeStorage();
  if (!storage) return {};
  const raw = storage.getItem(RECOVERY_STORAGE_KEY);
  if (!raw) return {};

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return {};
  }
  return {};
}

export function saveRecoverySnapshot(doc: SceneDocument): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    const map = readRecoveryMap();
    map[doc.sceneId] = doc;
    storage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Best-effort draft recovery should never crash editing
  }
}

export function loadRecoverySnapshot(sceneId: string): SceneDocument | null {
  const map = readRecoveryMap();
  const entry = map[sceneId];
  if (!entry) return null;

  const validated = validateSceneDocument(entry);
  return validated.ok ? validated.document : null;
}

export function clearRecoverySnapshot(sceneId: string): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    const map = readRecoveryMap();
    if (!(sceneId in map)) return;
    delete map[sceneId];
    storage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore cleanup errors
  }
}
