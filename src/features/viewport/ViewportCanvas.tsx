import { useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Axis3D, Grid3x3, RotateCcw } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ErrorState } from "../../components/ui/StatePanel";
import { useSceneStore } from "../../stores/useSceneStore";
import { SceneContent, type ViewportProjection } from "./SceneContent";
import { ViewportErrorBoundary } from "./ViewportErrorBoundary";
import { detectWebGLSupport } from "./webgl";

interface ViewportCanvasProps {
  projection: ViewportProjection;
}

/**
 * Interactive Three.js / React Three Fiber viewport container.
 * Synchronizes object selection & gizmo transforms with `useSceneStore` and handles WebGL safety.
 */
export function ViewportCanvas({ projection }: ViewportCanvasProps) {
  const [webglSupport, setWebglSupport] = useState(() => detectWebGLSupport());
  const [contextLost, setContextLost] = useState(false);
  const [canvasKey, setCanvasKey] = useState(0);
  const [resetSignal, setResetSignal] = useState(0);
  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(true);

  const nodes = useSceneStore((state) => state.nodes);
  const selectedId = useSceneStore((state) => state.selectedId);
  const transformMode = useSceneStore((state) => state.transformMode);
  const snapEnabled = useSceneStore((state) => state.snapEnabled);
  const selectNode = useSceneStore((state) => state.selectNode);
  const selectedNode = nodes.find((node) => node.id === selectedId) ?? null;

  const canvasElementRef = useRef<HTMLCanvasElement | null>(null);
  const isDraggingGizmoRef = useRef(false);

  const handleGizmoDragStateChange = useCallback((dragging: boolean) => {
    if (dragging) {
      isDraggingGizmoRef.current = true;
      return;
    }
    // Defer reset so the pointerup/click completing a gizmo drag does not trigger deselection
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
        <div className="w-full max-w-md">
          <ErrorState
            title="WebGL Not Available"
            description={
              webglSupport.reason ??
              "This browser or device cannot initialize a WebGL 3D context. Enable hardware acceleration or try a WebGL-capable browser."
            }
            action={
              <Button size="sm" variant="secondary" onClick={handleRetryViewport}>
                Retry WebGL Check
              </Button>
            }
          />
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
          gl={{ antialias: true, powerPreference: "high-performance" }}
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
            projection={projection}
            showGrid={showGrid}
            showAxes={showAxes}
            resetSignal={resetSignal}
            isDraggingGizmoRef={isDraggingGizmoRef}
            onGizmoDragStateChange={handleGizmoDragStateChange}
          />
        </Canvas>
      </ViewportErrorBoundary>

      {/* Top-left Status Badges */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
        <Badge variant="accent">R3F Viewport (Step 4)</Badge>
        <Badge variant="neutral">Camera: {projection}</Badge>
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
      <div className="absolute top-3 right-3 flex flex-wrap items-center gap-1.5 rounded-lg border border-surface-700 bg-surface-900/90 p-1 backdrop-blur">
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
          onClick={() => setResetSignal((prev) => prev + 1)}
          title="Reset camera to default view"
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
