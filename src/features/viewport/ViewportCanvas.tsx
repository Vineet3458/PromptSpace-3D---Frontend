import { useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Axis3D, Camera, Grid3x3, RotateCcw } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ErrorState } from "../../components/ui/StatePanel";
import { CAMERA_VIEW_PRESETS } from "../../lib/visualPresets";
import { useSceneStore } from "../../stores/useSceneStore";
import { SceneContent } from "./SceneContent";
import { ViewportErrorBoundary } from "./ViewportErrorBoundary";
import { detectWebGLSupport } from "./webgl";

/**
 * Interactive Three.js / React Three Fiber viewport container.
 * Synchronizes object selection, gizmos, dynamic lighting, environment, and camera presets.
 */
export function ViewportCanvas() {
  const [webglSupport, setWebglSupport] = useState(() => detectWebGLSupport());
  const [contextLost, setContextLost] = useState(false);
  const [canvasKey, setCanvasKey] = useState(0);
  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(true);

  const nodes = useSceneStore((state) => state.nodes);
  const selectedId = useSceneStore((state) => state.selectedId);
  const transformMode = useSceneStore((state) => state.transformMode);
  const snapEnabled = useSceneStore((state) => state.snapEnabled);
  const camera = useSceneStore((state) => state.camera);
  const selectNode = useSceneStore((state) => state.selectNode);
  const applyCameraPreset = useSceneStore((state) => state.applyCameraPreset);
  const selectedNode = nodes.find((node) => node.id === selectedId) ?? null;

  const canvasElementRef = useRef<HTMLCanvasElement | null>(null);
  const isDraggingGizmoRef = useRef(false);

  const handleGizmoDragStateChange = useCallback((dragging: boolean) => {
    if (dragging) {
      isDraggingGizmoRef.current = true;
      return;
    }
    window.setTimeout(() => {
      isDraggingGizmoRef.current = false;
    }, 0);
  }, []);

  const handleContextLost = useCallback((event: Event) => {
    event.preventDefault();
    setContextLost(true);
  }, []);

  const handleContextRestored = useCallback(() => {
    setContextLost(false);
  }, []);

  useEffect(() => {
    const el = canvasElementRef.current;
    if (!el) return;
    return () => {
      el.removeEventListener("webglcontextlost", handleContextLost);
      el.removeEventListener("webglcontextrestored", handleContextRestored);
    };
  }, [canvasKey, handleContextLost, handleContextRestored]);

  function handleRetryViewport() {
    setContextLost(false);
    setWebglSupport(detectWebGLSupport());
    setCanvasKey((prev) => prev + 1);
  }

  if (!webglSupport.supported) {
    return (
      <div className="flex h-full w-full items-center justify-center p-6">
        <div className="w-full max-w-lg space-y-3">
          <ErrorState
            title="WebGL Not Available"
            description={
              webglSupport.reason ??
              "This browser or device cannot initialize a WebGL 3D context. Enable graphics acceleration in your browser settings and relaunch."
            }
            action={
              <Button size="sm" variant="secondary" onClick={handleRetryViewport}>
                Retry WebGL Check
              </Button>
            }
          />
          <div className="rounded-lg border border-surface-700 bg-surface-900/90 p-3 text-xs text-ink-secondary">
            <p className="font-semibold text-ink-primary">How to enable WebGL in Chrome:</p>
            <ol className="mt-1.5 list-inside list-decimal space-y-1 text-[11px] text-ink-muted">
              <li>
                Open <code className="text-ink-primary">chrome://settings/system</code> in a new
                tab.
              </li>
              <li>
                Turn on{" "}
                <strong className="text-ink-primary">
                  &ldquo;Use graphics acceleration when available&rdquo;
                </strong>{" "}
                and click <strong className="text-ink-primary">Relaunch</strong>.
              </li>
              <li>
                If running headless/software-only Chrome without a GPU, launch with{" "}
                <code className="text-ink-primary">--enable-unsafe-swiftshader</code>.
              </li>
            </ol>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-surface-950">
      <ViewportErrorBoundary onReset={handleRetryViewport}>
        <Canvas
          key={canvasKey}
          shadows
          dpr={[1, 2]}
          gl={{
            antialias: true,
            powerPreference: "default",
            failIfMajorPerformanceCaveat: false
          }}
          className="h-full w-full outline-none"
          onPointerMissed={() => {
            if (!isDraggingGizmoRef.current) {
              selectNode(null);
            }
          }}
          onCreated={({ gl }) => {
            const previous = canvasElementRef.current;
            if (previous && previous !== gl.domElement) {
              previous.removeEventListener("webglcontextlost", handleContextLost);
              previous.removeEventListener("webglcontextrestored", handleContextRestored);
            }
            canvasElementRef.current = gl.domElement;
            gl.domElement.addEventListener("webglcontextlost", handleContextLost);
            gl.domElement.addEventListener("webglcontextrestored", handleContextRestored);
          }}
        >
          <SceneContent
            showGrid={showGrid}
            showAxes={showAxes}
            isDraggingGizmoRef={isDraggingGizmoRef}
            onGizmoDragStateChange={handleGizmoDragStateChange}
          />
        </Canvas>
      </ViewportErrorBoundary>

      {/* Top-left Status Badges */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
        <Badge variant="accent">R3F Viewport</Badge>
        <Badge variant="neutral">
          Camera: {camera.projection} · {camera.preset}
        </Badge>
        <Badge variant="neutral">
          Gizmo: {transformMode}
          {snapEnabled ? " · Snap" : ""}
        </Badge>
        {nodes.length === 0 && <Badge variant="neutral">Empty Stage</Badge>}
        {selectedNode && (
          <Badge variant={selectedNode.locked ? "warning" : "success"}>
            Selected: {selectedNode.name}
            {selectedNode.locked ? " (Locked)" : ""}
          </Badge>
        )}
      </div>

      {/* Top-right Viewport Controls */}
      <div className="absolute top-3 right-3 flex flex-wrap items-center gap-1 rounded-lg border border-surface-700 bg-surface-900/90 p-1 backdrop-blur">
        <span className="hidden items-center gap-1 px-1.5 text-[11px] text-ink-muted sm:inline-flex">
          <Camera className="h-3 w-3" />
        </span>
        {CAMERA_VIEW_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => applyCameraPreset(preset.id)}
            title={`Switch to ${preset.label} view preset`}
            className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              camera.preset === preset.id
                ? "bg-surface-800 text-accent-400"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {preset.label}
          </button>
        ))}
        <span className="mx-0.5 h-4 w-px bg-surface-700" aria-hidden="true" />
        <Button
          size="sm"
          variant={showGrid ? "secondary" : "ghost"}
          onClick={() => setShowGrid((prev) => !prev)}
          aria-pressed={showGrid}
          title="Toggle viewport grid"
          icon={<Grid3x3 className="h-3.5 w-3.5" />}
        >
          Grid
        </Button>
        <Button
          size="sm"
          variant={showAxes ? "secondary" : "ghost"}
          onClick={() => setShowAxes((prev) => !prev)}
          aria-pressed={showAxes}
          title="Toggle world origin axes (X/Y/Z)"
          icon={<Axis3D className="h-3.5 w-3.5" />}
        >
          Axes
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => applyCameraPreset("isometric")}
          title="Reset camera to default Isometric view"
          icon={<RotateCcw className="h-3.5 w-3.5" />}
        >
          Reset View
        </Button>
      </div>

      {/* Bottom-left Navigation Hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded-md border border-surface-700/80 bg-surface-900/80 px-2.5 py-1 text-[11px] text-ink-secondary backdrop-blur sm:block">
        W/E/R: Move/Rotate/Scale · Click: Select · Drag Gizmo: Transform · Left-drag: Orbit
      </div>

      {/* WebGL Context Lost Overlay */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-surface-950/90 p-6 backdrop-blur-sm">
          <div className="w-full max-w-md">
            <ErrorState
              title="WebGL Context Lost"
              description="The browser paused or reset the 3D graphics context. Reload the viewport to restore rendering."
              action={
                <Button size="sm" variant="secondary" onClick={handleRetryViewport}>
                  Reload Viewport
                </Button>
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
