import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import {
  ArrowLeft,
  Box,
  Camera,
  Download,
  Eye,
  EyeOff,
  Folder,
  Lightbulb,
  Lock,
  Redo2,
  Search,
  Send,
  Settings,
  Sliders,
  Sparkles,
  Undo2,
  Unlock,
  Upload
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { TextInput } from "../components/ui/Field";
import { EmptyState } from "../components/ui/StatePanel";
import { SAMPLE_PROJECTS, SAMPLE_PROMPT_SUGGESTIONS, SAMPLE_SCENE_NODES } from "../lib/sampleData";
import type { SampleSceneNode } from "../types/studio";

type MobileTab = "viewport" | "outliner" | "properties" | "assistant";
type CameraProjection = "perspective" | "orthographic";

function NodeIcon({ kind }: { kind: SampleSceneNode["kind"] }) {
  if (kind === "group") return <Folder className="h-3.5 w-3.5 text-amber-400" />;
  if (kind === "light") return <Lightbulb className="h-3.5 w-3.5 text-yellow-400" />;
  if (kind === "camera") return <Camera className="h-3.5 w-3.5 text-sky-400" />;
  return <Box className="h-3.5 w-3.5 text-accent-400" />;
}

/**
 * Desktop-first dark 3D editor shell (Step 1 placeholder).
 * Intentionally renders a static viewport placeholder; Three.js / R3F arrives in Step 2.
 */
export function EditorShellPage() {
  const { projectId } = useParams();
  const [searchParams] = useSearchParams();

  const matchedSample = SAMPLE_PROJECTS.find((p) => p.id === projectId);
  const projectTitle = searchParams.get("name") ?? matchedSample?.name ?? "Untitled Studio Scene";
  const starterMode = searchParams.get("starter") ?? "sample-room";
  const initialPrompt = searchParams.get("prompt") ?? "";

  const [projection, setProjection] = useState<CameraProjection>("perspective");
  const [mobileTab, setMobileTab] = useState<MobileTab>("viewport");
  const [outlinerQuery, setOutlinerQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    starterMode === "blank" ? null : (SAMPLE_SCENE_NODES[1]?.id ?? null)
  );
  const [promptInput, setPromptInput] = useState(initialPrompt);
  const [promptHistory, setPromptHistory] = useState<string[]>(
    initialPrompt ? [initialPrompt] : []
  );

  const activeNodes = useMemo(
    () => (starterMode === "blank" ? [] : SAMPLE_SCENE_NODES),
    [starterMode]
  );

  const filteredNodes = useMemo(() => {
    const q = outlinerQuery.trim().toLowerCase();
    return activeNodes.filter((node) => !q || node.name.toLowerCase().includes(q));
  }, [activeNodes, outlinerQuery]);

  const selectedNode = activeNodes.find((n) => n.id === selectedId) ?? null;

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
          <Badge variant="warning">Shell Preview · Unsaved</Badge>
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
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)_300px]">
        {/* Left Panel: Scene Hierarchy */}
        <aside
          aria-label="Scene hierarchy"
          className={`${
            mobileTab === "outliner" ? "flex" : "hidden"
          } flex-col border-r border-surface-700 bg-surface-900 lg:flex`}
        >
          <div className="flex items-center justify-between border-b border-surface-700 px-3 py-2.5">
            <span className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
              Scene Hierarchy
            </span>
            <Badge variant="neutral">{activeNodes.length}</Badge>
          </div>
          <div className="border-b border-surface-700 p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-ink-muted" />
              <TextInput
                aria-label="Filter scene objects"
                placeholder="Filter outliner..."
                value={outlinerQuery}
                onChange={(e) => setOutlinerQuery(e.target.value)}
                className="py-1.5 pl-8 text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {filteredNodes.length === 0 ? (
              <EmptyState
                title={activeNodes.length === 0 ? "Empty scene tree" : "No objects found"}
                description={
                  activeNodes.length === 0
                    ? "Object creation & scene graph management arrive in Steps 3–4."
                    : "Try clearing the hierarchy filter."
                }
              />
            ) : (
              <ul className="space-y-1">
                {filteredNodes.map((node) => {
                  const isSelected = node.id === selectedId;
                  return (
                    <li key={node.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(node.id)}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                          node.parentId ? "pl-6" : ""
                        } ${
                          isSelected
                            ? "bg-accent-500/15 text-accent-400"
                            : "text-ink-secondary hover:bg-surface-850 hover:text-ink-primary"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <NodeIcon kind={node.kind} />
                          <span className="truncate">{node.name}</span>
                        </span>
                        <span className="flex items-center gap-1.5 text-ink-muted">
                          {node.visible ? (
                            <Eye className="h-3 w-3" />
                          ) : (
                            <EyeOff className="h-3 w-3" />
                          )}
                          {node.locked ? (
                            <Lock className="h-3 w-3" />
                          ) : (
                            <Unlock className="h-3 w-3 opacity-40" />
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Center Viewport Placeholder + Bottom AI Assistant */}
        <div className="flex min-w-0 flex-col">
          <section
            aria-label="3D Viewport Placeholder"
            className={`${
              mobileTab === "viewport" ? "flex" : "hidden"
            } studio-grid-bg relative min-h-[360px] flex-1 flex-col items-center justify-center p-6 lg:flex`}
          >
            <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
              <Badge variant="accent">Viewport Shell (Step 1)</Badge>
              <Badge variant="neutral">Camera: {projection}</Badge>
              {selectedNode && <Badge variant="success">Selected: {selectedNode.name}</Badge>}
            </div>

            <div className="max-w-md rounded-xl border border-surface-700 bg-surface-900/90 p-6 text-center shadow-lg backdrop-blur">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-accent-500/30 bg-accent-500/15 text-accent-400">
                <Box className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-base font-semibold">3D Viewport Placeholder</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                The interactive Three.js / React Three Fiber canvas, orbit controls, grid, axes, and
                primitives will be mounted here in <strong>Step 2</strong>.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link to="/assets">
                  <Button size="sm" variant="secondary">
                    Browse Sample Assets
                  </Button>
                </Link>
                {selectedId && (
                  <Button size="sm" variant="ghost" onClick={() => setSelectedId(null)}>
                    Clear Selection
                  </Button>
                )}
              </div>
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
                description="Select an item in the Scene Hierarchy to preview its transform and material properties."
              />
            ) : (
              <>
                <div className="rounded-lg border border-surface-700 bg-surface-950 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-primary">
                      {selectedNode.name}
                    </span>
                    <Badge variant="accent">{selectedNode.kind}</Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-ink-muted">
                    Dimensions: {selectedNode.dimensions}
                  </p>
                </div>

                {(
                  [
                    ["Position (m)", selectedNode.position],
                    ["Rotation (°)", selectedNode.rotation],
                    ["Scale", selectedNode.scale]
                  ] as Array<[string, [number, number, number]]>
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

                <div className="space-y-1.5 border-t border-surface-700 pt-3">
                  <span className="block text-[11px] font-medium text-ink-secondary">
                    Material (Placeholder)
                  </span>
                  <div className="flex items-center gap-2.5 rounded-md border border-surface-700 bg-surface-950 px-2.5 py-2 text-xs">
                    <span
                      className="h-4 w-4 rounded border border-surface-700"
                      style={{ backgroundColor: selectedNode.colorHex }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-ink-primary">{selectedNode.materialLabel}</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
