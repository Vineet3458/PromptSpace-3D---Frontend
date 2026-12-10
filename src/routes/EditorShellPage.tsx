import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  History,
  Loader2,
  Redo2,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Sliders,
  Undo2,
  Upload,
  X
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState, LoadingState } from "../components/ui/StatePanel";
import { AiAssistantPanel } from "../features/assistant/AiAssistantPanel";
import { AssetBrowserPanel } from "../features/assets/AssetBrowserPanel";
import { SceneOutliner } from "../features/outliner/SceneOutliner";
import { MaterialInspector } from "../features/properties/MaterialInspector";
import { SceneSettingsInspector } from "../features/properties/SceneSettingsInspector";
import { SpatialValidationPanel } from "../features/properties/SpatialValidationPanel";
import { TransformInspector } from "../features/properties/TransformInspector";
import { VersionHistoryPanel } from "../features/properties/VersionHistoryPanel";
import { ViewportToolbar } from "../features/viewport/ViewportToolbar";
import { SAMPLE_PROJECTS } from "../lib/sampleData";
import { buildNodeMap, isEffectivelyLocked } from "../lib/sceneGraph";
import { validateSceneSpatial } from "../lib/spatialValidation";
import { useSceneStore } from "../stores/useSceneStore";
import type { CuratedAsset } from "../types/studio";

const ViewportCanvas = lazy(() =>
  import("../features/viewport/ViewportCanvas").then((mod) => ({ default: mod.ViewportCanvas }))
);

type MobileTab = "viewport" | "outliner" | "properties" | "assistant";
type InspectorTab = "object" | "scene" | "spatial" | "versions";

/**
 * Desktop-first dark 3D editor shell with live React Three Fiber viewport,
 * transform gizmos, numeric inspector, duplicate, and primitive insertion (Step 4).
 */
export function EditorShellPage() {
  const { projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const matchedSample = SAMPLE_PROJECTS.find((p) => p.id === projectId);
  const projectTitle = searchParams.get("name") ?? matchedSample?.name ?? "Untitled Studio Scene";
  const starterMode = searchParams.get("starter") === "blank" ? "blank" : "sample-room";
  const initialPrompt = searchParams.get("prompt") ?? "";
  const pendingAssetParam = searchParams.get("addAsset");

  const nodes = useSceneStore((state) => state.nodes);
  const selectedId = useSceneStore((state) => state.selectedId);
  const sceneName = useSceneStore((state) => state.sceneName);
  const isDirty = useSceneStore((state) => state.isDirty);
  const isSyncing = useSceneStore((state) => state.isSyncing);
  const syncTarget = useSceneStore((state) => state.syncTarget);
  const lastSavedAt = useSceneStore((state) => state.lastSavedAt);
  const storageError = useSceneStore((state) => state.storageError);
  const recoveryCandidate = useSceneStore((state) => state.recoveryCandidate);
  const initializeScene = useSceneStore((state) => state.initializeScene);
  const loadRemoteScene = useSceneStore((state) => state.loadRemoteScene);
  const saveScene = useSceneStore((state) => state.saveScene);
  const persistRecoveryDraft = useSceneStore((state) => state.persistRecoveryDraft);
  const restoreRecovery = useSceneStore((state) => state.restoreRecovery);
  const dismissRecovery = useSceneStore((state) => state.dismissRecovery);
  const importSceneJson = useSceneStore((state) => state.importSceneJson);
  const exportSceneJson = useSceneStore((state) => state.exportSceneJson);
  const resetScene = useSceneStore((state) => state.resetScene);
  const clearStorageError = useSceneStore((state) => state.clearStorageError);
  const addAssetFromCatalog = useSceneStore((state) => state.addAssetFromCatalog);
  const assetLoadStates = useSceneStore((state) => state.assetLoadStates);
  const camera = useSceneStore((state) => state.camera);
  const updateCamera = useSceneStore((state) => state.updateCamera);
  const historyPast = useSceneStore((state) => state.historyPast);
  const historyFuture = useSceneStore((state) => state.historyFuture);
  const versions = useSceneStore((state) => state.versions);
  const undo = useSceneStore((state) => state.undo);
  const redo = useSceneStore((state) => state.redo);
  const loadVersions = useSceneStore((state) => state.loadVersions);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>("viewport");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("object");
  const [confirmReset, setConfirmReset] = useState(false);
  const [assetDrawerOpen, setAssetDrawerOpen] = useState(false);
  const [recentlyInsertedAssetId, setRecentlyInsertedAssetId] = useState<string | null>(null);
  const [sceneHydratedKey, setSceneHydratedKey] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const consumedAssetTokenRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const targetSceneId = projectId ?? "default-studio";
    const hydrationKey = `${targetSceneId}:${starterMode}:${projectTitle}`;
    initializeScene({
      sceneId: targetSceneId,
      sceneName: projectTitle,
      starterMode
    });
    void loadRemoteScene(targetSceneId).finally(() => {
      if (!cancelled) {
        setSceneHydratedKey(hydrationKey);
        void loadVersions();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [initializeScene, loadRemoteScene, loadVersions, projectId, projectTitle, starterMode]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        if (undo()) {
          event.preventDefault();
        }
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        if (redo()) {
          event.preventDefault();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);

  useEffect(() => {
    const targetSceneId = projectId ?? "default-studio";
    const hydrationKey = `${targetSceneId}:${starterMode}:${projectTitle}`;
    if (!pendingAssetParam || sceneHydratedKey !== hydrationKey) {
      return;
    }

    const token = `${hydrationKey}:${pendingAssetParam}`;
    if (consumedAssetTokenRef.current === token) {
      return;
    }
    consumedAssetTokenRef.current = token;

    addAssetFromCatalog(pendingAssetParam);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("addAsset");
        return next;
      },
      { replace: true }
    );
  }, [
    addAssetFromCatalog,
    pendingAssetParam,
    projectId,
    projectTitle,
    sceneHydratedKey,
    setSearchParams,
    starterMode
  ]);

  useEffect(() => {
    if (!recentlyInsertedAssetId) return;
    const timer = window.setTimeout(() => setRecentlyInsertedAssetId(null), 1600);
    return () => window.clearTimeout(timer);
  }, [recentlyInsertedAssetId]);

  useEffect(() => {
    if (!isDirty) return;
    const timer = window.setTimeout(() => {
      persistRecoveryDraft();
    }, 400);
    return () => window.clearTimeout(timer);
  }, [isDirty, nodes, selectedId, persistRecoveryDraft]);

  useEffect(() => {
    if (!saveFeedback) return;
    const timer = window.setTimeout(() => setSaveFeedback(null), 2200);
    return () => window.clearTimeout(timer);
  }, [saveFeedback]);

  const selectedNode = nodes.find((node) => node.id === selectedId) ?? null;
  const selectedEffectivelyLocked = selectedNode
    ? isEffectivelyLocked(selectedNode.id, buildNodeMap(nodes))
    : false;
  const spatialReport = useMemo(() => validateSceneSpatial(nodes), [nodes]);
  const spatialIssueTotal = spatialReport.errorCount + spatialReport.warningCount;

  async function handleSaveScene() {
    const result = await saveScene();
    if (result.ok) {
      if (result.target === "backend") {
        setSaveFeedback("Saved to MongoDB");
      } else {
        setSaveFeedback(
          result.reason === "unauthenticated"
            ? "Saved locally (sign in for DB sync)"
            : "Saved locally (DB offline)"
        );
      }
      setImportError(null);
    }
  }

  function handleExportJson() {
    const jsonText = exportSceneJson();
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const slug = sceneName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    anchor.href = url;
    anchor.download = `${slug || "promptspace-scene"}.promptspace.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const result = importSceneJson(text);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      setImportError(null);
      setSaveFeedback("Imported JSON scene");
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Failed to read JSON file.");
    }
  }

  function handleInsertCatalogAsset(asset: CuratedAsset) {
    const createdId = addAssetFromCatalog(asset.id);
    if (createdId) {
      setRecentlyInsertedAssetId(asset.id);
      setSaveFeedback(`Added ${asset.name}`);
      setMobileTab("viewport");
    }
  }

  const selectedAssetLoadState =
    selectedNode?.kind === "asset" ? assetLoadStates[selectedNode.id] : undefined;

  return (
    <div className="flex flex-1 flex-col bg-surface-950">
      {/* Editor Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-700 bg-surface-900 px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2.5">
          <Link to="/" aria-label="Back to dashboard">
            <Button size="sm" variant="ghost" icon={<ArrowLeft className="h-3.5 w-3.5" />}>
              Projects
            </Button>
          </Link>
          <span className="h-4 w-px bg-surface-700" aria-hidden="true" />
          <h1 className="text-sm font-semibold text-ink-primary">{sceneName}</h1>
          {isDirty ? (
            <Badge variant="warning">Unsaved Changes</Badge>
          ) : lastSavedAt && syncTarget === "backend" ? (
            <Badge variant="success">Synced to DB</Badge>
          ) : lastSavedAt ? (
            <Badge variant="success">Saved Locally</Badge>
          ) : (
            <Badge variant="neutral">Starter Scene</Badge>
          )}
          {saveFeedback && <span className="text-xs text-status-success">{saveFeedback}</span>}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportFileChange(e)}
            className="hidden"
            aria-label="Import scene JSON file"
          />
          <Button
            size="sm"
            variant={isDirty ? "primary" : "secondary"}
            disabled={isSyncing}
            onClick={() => void handleSaveScene()}
            title="Save scene to backend MongoDB (with local browser fallback)"
            icon={<Save className="h-3.5 w-3.5" />}
          >
            {isSyncing ? "Saving..." : "Save"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => fileInputRef.current?.click()}
            title="Load and validate a PromptSpace scene JSON file"
            icon={<Upload className="h-3.5 w-3.5" />}
          >
            Load JSON
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={handleExportJson}
            title="Download scene as versioned JSON (GLB/GLTF arrives in Step 16)"
            icon={<Download className="h-3.5 w-3.5" />}
          >
            Save JSON
          </Button>
          {confirmReset ? (
            <div className="inline-flex items-center gap-1 rounded-md border border-status-danger/40 bg-status-danger/10 px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => {
                  resetScene();
                  setConfirmReset(false);
                }}
                className="cursor-pointer px-1.5 py-0.5 text-[11px] font-semibold text-status-danger hover:underline"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="cursor-pointer px-1.5 py-0.5 text-[11px] text-ink-secondary hover:text-ink-primary"
              >
                Cancel
              </button>
            </div>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setConfirmReset(true)}
              title="Reset scene back to starter template"
              icon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Reset
            </Button>
          )}
          <span
            className="mx-1 hidden h-4 w-px bg-surface-700 sm:inline-block"
            aria-hidden="true"
          />
          <Button
            size="sm"
            variant="ghost"
            disabled={historyPast.length === 0}
            onClick={() => undo()}
            title={
              historyPast.length > 0
                ? `Undo: ${historyPast[historyPast.length - 1]?.label} (Ctrl+Z)`
                : "Nothing to undo (Ctrl+Z)"
            }
            icon={<Undo2 className="h-3.5 w-3.5" />}
          >
            Undo
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={historyFuture.length === 0}
            onClick={() => redo()}
            title={
              historyFuture.length > 0
                ? `Redo: ${historyFuture[historyFuture.length - 1]?.label} (Ctrl+Shift+Z)`
                : "Nothing to redo (Ctrl+Shift+Z)"
            }
            icon={<Redo2 className="h-3.5 w-3.5" />}
          >
            Redo
          </Button>
          <Button
            size="sm"
            variant={inspectorTab === "versions" ? "secondary" : "ghost"}
            onClick={() => {
              setInspectorTab("versions");
              setMobileTab("properties");
            }}
            title="Open scene version checkpoints and restore history"
            icon={<History className="h-3.5 w-3.5" />}
          >
            Versions{versions.length > 0 ? ` (${versions.length})` : ""}
          </Button>
          <span
            className="mx-1 hidden h-4 w-px bg-surface-700 sm:inline-block"
            aria-hidden="true"
          />
          <div className="inline-flex rounded-lg border border-surface-700 bg-surface-950 p-0.5">
            <button
              type="button"
              onClick={() => updateCamera({ projection: "perspective" })}
              className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium ${
                camera.projection === "perspective"
                  ? "bg-surface-800 text-accent-400"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Perspective
            </button>
            <button
              type="button"
              onClick={() => updateCamera({ projection: "orthographic" })}
              className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium ${
                camera.projection === "orthographic"
                  ? "bg-surface-800 text-accent-400"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Ortho
            </button>
          </div>
          <Link to="/settings">
            <Button size="sm" variant="ghost" icon={<Settings className="h-3.5 w-3.5" />}>
              Settings
            </Button>
          </Link>
        </div>
      </div>

      {/* Recovery & Validation Banners */}
      {recoveryCandidate && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-status-warning/40 bg-status-warning/10 px-4 py-2 text-xs"
        >
          <span className="text-ink-primary">
            Unsaved recovery draft found ({recoveryCandidate.nodes.length} objects, updated{" "}
            {new Date(recoveryCandidate.updatedAt).toLocaleTimeString()}).
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="primary" onClick={() => restoreRecovery()}>
              Restore Draft
            </Button>
            <Button size="sm" variant="ghost" onClick={() => dismissRecovery()}>
              Discard
            </Button>
          </div>
        </div>
      )}

      {(importError || storageError) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-status-danger/40 bg-status-danger/10 px-4 py-2 text-xs text-status-danger"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {importError ?? storageError}
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setImportError(null);
              clearStorageError();
            }}
          >
            Dismiss
          </Button>
        </div>
      )}

      {/* Mobile / Tablet Panel Switcher */}
      <div
        role="tablist"
        aria-label="Editor panels"
        className="grid grid-cols-4 border-b border-surface-700 bg-surface-900 lg:hidden"
      >
        {(
          [
            ["viewport", "Viewport"],
            ["outliner", "Hierarchy"],
            ["properties", "Properties"],
            ["assistant", "AI Prompt"]
          ] as Array<[MobileTab, string]>
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={mobileTab === tab}
            onClick={() => setMobileTab(tab)}
            className={`cursor-pointer border-b-2 py-2.5 text-xs font-medium ${
              mobileTab === tab
                ? "border-accent-400 text-accent-400"
                : "border-transparent text-ink-secondary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main Workspace Grid */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)_300px]">
        {/* Left Panel: Scene Hierarchy */}
        <SceneOutliner className={`${mobileTab === "outliner" ? "flex" : "hidden"} lg:flex`} />

        {/* Center 3D Viewport + Bottom AI Assistant */}
        <div className="flex min-w-0 flex-col">
          <ViewportToolbar
            isAssetDrawerOpen={assetDrawerOpen}
            onToggleAssetDrawer={() => setAssetDrawerOpen((prev) => !prev)}
          />

          {assetDrawerOpen && (
            <section
              aria-label="In-editor 3D asset browser"
              className="max-h-80 overflow-y-auto border-b border-surface-700 bg-surface-900/95 p-4"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-semibold tracking-wider text-ink-primary uppercase">
                    Curated 3D Asset Library (GLB)
                  </h2>
                  <Badge variant="success">CC0-1.0</Badge>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Close asset drawer"
                  onClick={() => setAssetDrawerOpen(false)}
                  icon={<X className="h-3.5 w-3.5" />}
                >
                  Close
                </Button>
              </div>
              <AssetBrowserPanel
                compact
                onInsertAsset={handleInsertCatalogAsset}
                recentlyInsertedId={recentlyInsertedAssetId}
                actionLabel="Insert into Scene"
              />
            </section>
          )}

          <section
            aria-label="3D Viewport"
            className={`${
              mobileTab === "viewport" ? "flex" : "hidden"
            } relative min-h-[420px] flex-1 overflow-hidden lg:flex`}
          >
            <div className="absolute inset-0">
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center p-6">
                    <LoadingState
                      title="Initializing 3D Viewport..."
                      description="Loading Three.js renderer, scene grid, and starter geometry."
                    />
                  </div>
                }
              >
                <ViewportCanvas />
              </Suspense>
            </div>
          </section>

          {/* Bottom Docked AI Scene Assistant */}
          <AiAssistantPanel
            initialPrompt={initialPrompt}
            className={`${mobileTab === "assistant" ? "flex" : "hidden"} lg:flex`}
          />
        </div>

        {/* Right Panel: Properties Inspector */}
        <aside
          aria-label="Object properties"
          className={`${
            mobileTab === "properties" ? "flex" : "hidden"
          } flex-col border-l border-surface-700 bg-surface-900 lg:flex`}
        >
          <div className="flex items-center justify-between border-b border-surface-700 px-3 py-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-ink-secondary uppercase">
              <Sliders className="h-3.5 w-3.5" />
              Inspector
            </span>
            <div className="inline-flex rounded-md border border-surface-700 bg-surface-950 p-0.5">
              <button
                type="button"
                onClick={() => setInspectorTab("object")}
                className={`cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium ${
                  inspectorTab === "object"
                    ? "bg-surface-800 text-accent-400"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                Object
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("scene")}
                className={`cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium ${
                  inspectorTab === "scene"
                    ? "bg-surface-800 text-accent-400"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                Scene
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("spatial")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ${
                  inspectorTab === "spatial"
                    ? "bg-surface-800 text-accent-400"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <span>Spatial</span>
                {spatialIssueTotal > 0 && (
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-semibold ${
                      spatialReport.errorCount > 0
                        ? "bg-status-danger/20 text-status-danger"
                        : "bg-status-warning/20 text-status-warning"
                    }`}
                  >
                    {spatialIssueTotal}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("versions")}
                className={`cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium ${
                  inspectorTab === "versions"
                    ? "bg-surface-800 text-accent-400"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                Versions
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
            {inspectorTab === "scene" ? (
              <SceneSettingsInspector />
            ) : inspectorTab === "spatial" ? (
              <SpatialValidationPanel />
            ) : inspectorTab === "versions" ? (
              <VersionHistoryPanel />
            ) : !selectedNode ? (
              <EmptyState
                title="No object selected"
                description="Click an object in the 3D viewport or Scene Hierarchy to inspect transforms and materials, or switch to the Scene tab for lighting and camera."
              />
            ) : (
              <>
                <div className="rounded-lg border border-surface-700 bg-surface-950 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-ink-primary">
                      {selectedNode.name}
                    </span>
                    <Badge variant="accent">
                      {selectedNode.kind === "mesh"
                        ? selectedNode.primitive
                        : selectedNode.kind === "asset"
                          ? "GLB Asset"
                          : "group"}
                    </Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant={selectedNode.visible ? "success" : "warning"}>
                      {selectedNode.visible ? "Visible" : "Hidden"}
                    </Badge>
                    <Badge variant={selectedNode.locked ? "warning" : "neutral"}>
                      {selectedNode.locked ? "Locked" : "Unlocked"}
                    </Badge>
                  </div>
                  {(selectedNode.kind === "mesh" || selectedNode.kind === "asset") && (
                    <p className="mt-2 text-[11px] text-ink-muted">
                      Dimensions: {selectedNode.dimensions}
                    </p>
                  )}
                </div>

                {selectedNode.kind === "asset" && (
                  <div className="space-y-2 rounded-lg border border-surface-700 bg-surface-950 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink-secondary">GLB Stream Status</span>
                      {selectedAssetLoadState?.status === "error" ? (
                        <Badge variant="danger">Load Failed</Badge>
                      ) : selectedAssetLoadState?.status === "loaded" ? (
                        <Badge variant="success">Loaded</Badge>
                      ) : (
                        <Badge variant="warning">Loading...</Badge>
                      )}
                    </div>

                    {selectedAssetLoadState?.status === "error" ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-md border border-status-danger/40 bg-status-danger/10 p-2 text-[11px] text-status-danger"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          Failed to load {selectedNode.modelUrl}:{" "}
                          {selectedAssetLoadState.error ?? "Unknown error"}
                        </span>
                      </div>
                    ) : selectedAssetLoadState?.status === "loaded" ? (
                      <div className="flex items-center gap-1.5 text-[11px] text-status-success">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Binary glTF mesh stream active in viewport.</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                        <span>Fetching {selectedNode.modelUrl}...</span>
                      </div>
                    )}

                    <div className="space-y-1 border-t border-surface-800 pt-2 text-[11px] text-ink-muted">
                      <div>
                        <span className="text-ink-secondary">Source:</span> {selectedNode.source}
                      </div>
                      <div className="flex items-center gap-1">
                        <ShieldCheck className="h-3 w-3 text-status-success" />
                        <span className="text-ink-secondary">License:</span> {selectedNode.license}
                      </div>
                      <div>
                        <span className="text-ink-secondary">Attribution:</span>{" "}
                        {selectedNode.attribution}
                      </div>
                    </div>
                  </div>
                )}

                <TransformInspector
                  node={selectedNode}
                  effectivelyLocked={selectedEffectivelyLocked}
                />

                {(selectedNode.kind === "mesh" || selectedNode.kind === "asset") && (
                  <MaterialInspector
                    node={selectedNode}
                    effectivelyLocked={selectedEffectivelyLocked}
                  />
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
