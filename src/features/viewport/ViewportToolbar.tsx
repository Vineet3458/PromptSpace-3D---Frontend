import { useEffect, useMemo } from "react";
import { Copy, Magnet, Maximize2, Move, PackagePlus, Plus, RotateCw } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { buildNodeMap, isEffectivelyLocked } from "../../lib/sceneGraph";
import { PRIMITIVE_ORDER, PRIMITIVE_PRESETS } from "../../lib/transform";
import { useSceneStore } from "../../stores/useSceneStore";
import type { TransformMode } from "../../types/scene";

const TRANSFORM_TOOLS: Array<{
  mode: TransformMode;
  label: string;
  shortcut: string;
  icon: typeof Move;
}> = [
  { mode: "translate", label: "Move", shortcut: "W", icon: Move },
  { mode: "rotate", label: "Rotate", shortcut: "E", icon: RotateCw },
  { mode: "scale", label: "Scale", shortcut: "R", icon: Maximize2 }
];

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

interface ViewportToolbarProps {
  isAssetDrawerOpen?: boolean;
  onToggleAssetDrawer?: () => void;
}

/**
 * Studio viewport tool strip for gizmo mode switching (W/E/R), snapping,
 * duplicating the selected object, and inserting new primitives or curated GLB assets.
 */
export function ViewportToolbar({
  isAssetDrawerOpen = false,
  onToggleAssetDrawer
}: ViewportToolbarProps) {
  const nodes = useSceneStore((state) => state.nodes);
  const selectedId = useSceneStore((state) => state.selectedId);
  const transformMode = useSceneStore((state) => state.transformMode);
  const snapEnabled = useSceneStore((state) => state.snapEnabled);
  const setTransformMode = useSceneStore((state) => state.setTransformMode);
  const toggleSnap = useSceneStore((state) => state.toggleSnap);
  const duplicateNode = useSceneStore((state) => state.duplicateNode);
  const addPrimitive = useSceneStore((state) => state.addPrimitive);

  const canDuplicate = useMemo(() => {
    if (!selectedId) return false;
    const nodeMap = buildNodeMap(nodes);
    return nodeMap.has(selectedId) && !isEffectivelyLocked(selectedId, nodeMap);
  }, [nodes, selectedId]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || isEditableElement(event.target)) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "w") setTransformMode("translate");
      else if (key === "e") setTransformMode("rotate");
      else if (key === "r") setTransformMode("scale");
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setTransformMode]);

  return (
    <div
      role="toolbar"
      aria-label="Object transform and creation tools"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-700 bg-surface-900/95 px-3 py-1.5"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="inline-flex rounded-lg border border-surface-700 bg-surface-950 p-0.5">
          {TRANSFORM_TOOLS.map(({ mode, label, shortcut, icon: Icon }) => {
            const active = transformMode === mode;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={active}
                title={`${label} (${shortcut})`}
                onClick={() => setTransformMode(mode)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "bg-surface-800 text-accent-400"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <Button
          size="sm"
          variant={snapEnabled ? "primary" : "ghost"}
          aria-pressed={snapEnabled}
          onClick={toggleSnap}
          title="Toggle grid/angle/scale snapping (0.25m, 15°, 0.1×)"
          icon={<Magnet className="h-3.5 w-3.5" />}
        >
          Snap
        </Button>

        <Button
          size="sm"
          variant="secondary"
          disabled={!canDuplicate}
          onClick={() => {
            if (selectedId) duplicateNode(selectedId);
          }}
          title={
            canDuplicate ? "Duplicate selected object" : "Select an unlocked object to duplicate"
          }
          icon={<Copy className="h-3.5 w-3.5" />}
        >
          Duplicate
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <span className="mr-1 inline-flex items-center gap-1 text-[11px] text-ink-muted">
          <Plus className="h-3 w-3" />
          Add:
        </span>
        {PRIMITIVE_ORDER.map((kind) => {
          const preset = PRIMITIVE_PRESETS[kind];
          return (
            <Button
              key={kind}
              size="sm"
              variant="ghost"
              onClick={() => addPrimitive(kind)}
              title={`Add ${preset.label} primitive`}
            >
              {preset.label}
            </Button>
          );
        })}
        {onToggleAssetDrawer && (
          <>
            <span className="mx-1 h-4 w-px bg-surface-700" aria-hidden="true" />
            <Button
              size="sm"
              variant={isAssetDrawerOpen ? "primary" : "secondary"}
              aria-expanded={isAssetDrawerOpen}
              onClick={onToggleAssetDrawer}
              title="Browse and insert curated GLB 3D assets"
              icon={<PackagePlus className="h-3.5 w-3.5" />}
            >
              Assets
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
