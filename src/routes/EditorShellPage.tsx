import { Suspense, lazy, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import {
  ArrowLeft,
  Download,
  Redo2,
  Send,
  Settings,
  Sliders,
  Sparkles,
  Undo2,
  Upload
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { TextInput } from "../components/ui/Field";
import { EmptyState, LoadingState } from "../components/ui/StatePanel";
import { SceneOutliner } from "../features/outliner/SceneOutliner";
import type { ViewportProjection } from "../features/viewport/SceneContent";
import { SAMPLE_PROJECTS, SAMPLE_PROMPT_SUGGESTIONS } from "../lib/sampleData";
import { useSceneStore } from "../stores/useSceneStore";

const ViewportCanvas = lazy(() =>
  import("../features/viewport/ViewportCanvas").then((mod) => ({ default: mod.ViewportCanvas }))
);

type MobileTab = "viewport" | "outliner" | "properties" | "assistant";

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function radToDeg(rad: number): number {
  return Math.round((rad * 180) / Math.PI);
}

/**
 * Desktop-first dark 3D editor shell with live React Three Fiber viewport
 * and Zustand-backed Scene Hierarchy & selection synchronization (Step 3).
 */
export function EditorShellPage() {
  const { projectId } = useParams();
  const [searchParams] = useSearchParams();

  const matchedSample = SAMPLE_PROJECTS.find((p) => p.id === projectId);
  const projectTitle = searchParams.get("name") ?? matchedSample?.name ?? "Untitled Studio Scene";
  const starterMode = searchParams.get("starter") === "blank" ? "blank" : "sample-room";
  const initialPrompt = searchParams.get("prompt") ?? "";

  const nodes = useSceneStore((state) => state.nodes);
  const selectedId = useSceneStore((state) => state.selectedId);
  const initializeScene = useSceneStore((state) => state.initializeScene);

  const [projection, setProjection] = useState<ViewportProjection>("perspective");
  const [mobileTab, setMobileTab] = useState<MobileTab>("viewport");
  const [promptInput, setPromptInput] = useState(initialPrompt);
  const [promptHistory, setPromptHistory] = useState<string[]>(
    initialPrompt ? [initialPrompt] : []
  );

  useEffect(() => {
    initializeScene({
      sceneId: projectId ?? "default-studio",
      sceneName: projectTitle,
      starterMode
    });
  }, [initializeScene, projectId, projectTitle, starterMode]);

  const selectedNode = nodes.find((node) => node.id === selectedId) ?? null;

  function handlePromptPreview() {
    const trimmed = promptInput.trim();
    if (!trimmed) return;
    setPromptHistory((prev) => [trimmed, ...prev].slice(0, 4));
    setPromptInput("");
  }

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
          <h1 className="text-sm font-semibold text-ink-primary">{projectTitle}</h1>
          <Badge variant="warning">Local Scene · Unsaved</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            disabled
            title="Undo arrives in Step 15"
            icon={<Undo2 className="h-3.5 w-3.5" />}
          >
            Undo
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled
            title="Redo arrives in Step 15"
            icon={<Redo2 className="h-3.5 w-3.5" />}
          >
            Redo
          </Button>
          <span
            className="mx-1 hidden h-4 w-px bg-surface-700 sm:inline-block"
            aria-hidden="true"
          />
          <div className="inline-flex rounded-lg border border-surface-700 bg-surface-950 p-0.5">
            <button
              type="button"
              onClick={() => setProjection("perspective")}
              className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium ${
                projection === "perspective"
                  ? "bg-surface-800 text-accent-400"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Perspective
            </button>
            <button
              type="button"
              onClick={() => setProjection("orthographic")}
              className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium ${
                projection === "orthographic"
                  ? "bg-surface-800 text-accent-400"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Ortho
            </button>
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled
            title="GLB/GLTF import & export arrives in Step 16"
            icon={<Upload className="h-3.5 w-3.5" />}
          >
            Import
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled
            title="GLB/GLTF import & export arrives in Step 16"
            icon={<Download className="h-3.5 w-3.5" />}
          >
            Export
          </Button>
          <Link to="/settings">
            <Button size="sm" variant="ghost" icon={<Settings className="h-3.5 w-3.5" />}>
              Settings
            </Button>
          </Link>
        </div>
      </div>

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
                <ViewportCanvas projection={projection} />
              </Suspense>
            </div>
          </section>

          {/* Bottom Docked AI Scene Assistant Shell */}
          <section
            aria-label="AI Scene Assistant"
            className={`${
              mobileTab === "assistant" ? "flex" : "hidden"
            } flex-col border-t border-surface-700 bg-surface-900 p-3.5 lg:flex`}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent-400" />
                <span className="text-xs font-semibold">AI Scene Assistant</span>
                <Badge variant="warning">Shell Preview · AI in Step 10</Badge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_PROMPT_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setPromptInput(suggestion)}
                    className="cursor-pointer rounded-md border border-surface-700 bg-surface-950 px-2 py-0.5 text-[11px] text-ink-secondary hover:border-accent-500/40 hover:text-ink-primary"
                  >
                    {suggestion.slice(0, 34)}...
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <TextInput
                aria-label="AI scene prompt input"
                placeholder="Describe a scene or modification (Step 1 prompt shell)..."
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handlePromptPreview();
                  }
                }}
              />
              <Button
                variant="primary"
                onClick={handlePromptPreview}
                disabled={!promptInput.trim()}
                icon={<Send className="h-3.5 w-3.5" />}
              >
                Queue Preview
              </Button>
            </div>

            {promptHistory.length > 0 && (
              <p className="mt-2 truncate text-[11px] text-ink-muted">
                Recent shell prompt: &ldquo;{promptHistory[0]}&rdquo; (structured AI execution
                begins in Steps 10–11)
              </p>
            )}
          </section>
        </div>

        {/* Right Panel: Properties Inspector */}
        <aside
          aria-label="Object properties"
          className={`${
            mobileTab === "properties" ? "flex" : "hidden"
          } flex-col border-l border-surface-700 bg-surface-900 lg:flex`}
        >
          <div className="flex items-center justify-between border-b border-surface-700 px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-ink-secondary uppercase">
              <Sliders className="h-3.5 w-3.5" />
              Properties
            </span>
            <Badge variant="neutral">Inspector</Badge>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
            {!selectedNode ? (
              <EmptyState
                title="No object selected"
                description="Click an object in the 3D viewport or Scene Hierarchy to inspect its properties."
              />
            ) : (
              <>
                <div className="rounded-lg border border-surface-700 bg-surface-950 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-ink-primary">
                      {selectedNode.name}
                    </span>
                    <Badge variant="accent">
                      {selectedNode.kind === "mesh" ? selectedNode.primitive : "group"}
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
                  {selectedNode.kind === "mesh" && (
                    <p className="mt-2 text-[11px] text-ink-muted">
                      Dimensions: {selectedNode.dimensions}
                    </p>
                  )}
                </div>

                {(
                  [
                    ["Position (m)", selectedNode.position.map(formatNumber)],
                    ["Rotation (°)", selectedNode.rotation.map((r) => String(radToDeg(r)))],
                    ["Scale", selectedNode.scale.map(formatNumber)]
                  ] as Array<[string, string[]]>
                ).map(([label, vec]) => (
                  <div key={label} className="space-y-1.5">
                    <span className="block text-[11px] font-medium text-ink-secondary">
                      {label}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {["X", "Y", "Z"].map((axis, idx) => (
                        <div
                          key={axis}
                          className="flex items-center justify-between rounded-md border border-surface-700 bg-surface-950 px-2 py-1.5 font-mono text-xs"
                        >
                          <span className="text-ink-muted">{axis}</span>
                          <span>{vec[idx]}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {selectedNode.kind === "mesh" && (
                  <div className="space-y-1.5 border-t border-surface-700 pt-3">
                    <span className="block text-[11px] font-medium text-ink-secondary">
                      Material
                    </span>
                    <div className="flex items-center gap-2.5 rounded-md border border-surface-700 bg-surface-950 px-2.5 py-2 text-xs">
                      <span
                        className="h-4 w-4 rounded border border-surface-700"
                        style={{ backgroundColor: selectedNode.material.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate text-ink-primary">
                        {selectedNode.material.label}
                      </span>
                    </div>
                  </div>
                )}

                <p className="text-[11px] leading-relaxed text-ink-muted">
                  Numeric transform editing and gizmos arrive in Step 4.
                </p>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
