import { Palette, RotateCcw } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { MATERIAL_PRESETS } from "../../lib/visualPresets";
import { useSceneStore } from "../../stores/useSceneStore";
import type { SceneAssetNode, SceneMeshNode } from "../../types/scene";

interface MaterialInspectorProps {
  node: SceneMeshNode | SceneAssetNode;
  effectivelyLocked: boolean;
}

/**
 * Editable PBR material inspector (color, roughness, metalness, and starter presets)
 * supporting parametric meshes and optional GLB asset material overrides.
 */
export function MaterialInspector({ node, effectivelyLocked }: MaterialInspectorProps) {
  const updateNodeMaterial = useSceneStore((state) => state.updateNodeMaterial);
  const clearAssetMaterial = useSceneStore((state) => state.clearAssetMaterial);
  const applyMaterialPreset = useSceneStore((state) => state.applyMaterialPreset);

  const activeMaterial = node.material ?? {
    color: "#cbd5e1",
    roughness: 0.5,
    metalness: 0.1,
    label: "Embedded GLB"
  };

  const hasCustomOverride = node.kind === "asset" && node.material !== undefined;

  return (
    <div className="space-y-3 border-t border-surface-700 pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
          <Palette className="h-3.5 w-3.5 text-accent-400" />
          Material
        </span>
        <div className="flex items-center gap-1.5">
          <Badge variant={hasCustomOverride ? "accent" : "neutral"}>{activeMaterial.label}</Badge>
          {hasCustomOverride && (
            <Button
              size="sm"
              variant="ghost"
              disabled={effectivelyLocked}
              onClick={() => clearAssetMaterial(node.id)}
              title="Revert to embedded GLB material colors"
              icon={<RotateCcw className="h-3 w-3" />}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {node.kind === "asset" && !hasCustomOverride && (
        <p className="text-[11px] text-ink-muted">
          Using embedded GLB PBR materials. Choose a preset or tweak color below to override.
        </p>
      )}

      {/* Color Picker */}
      <label className="flex items-center justify-between gap-2 rounded-md border border-surface-700 bg-surface-950 px-2.5 py-1.5 text-xs">
        <span className="text-ink-secondary">Base Color</span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-ink-muted uppercase">
            {activeMaterial.color}
          </span>
          <input
            type="color"
            aria-label="Material color"
            disabled={effectivelyLocked}
            value={activeMaterial.color}
            onChange={(e) =>
              updateNodeMaterial(node.id, { color: e.target.value, label: "Custom Material" })
            }
            className="h-6 w-8 cursor-pointer rounded border border-surface-700 bg-transparent p-0 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
      </label>

      {/* Roughness Slider */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-ink-secondary">Roughness</span>
          <span className="font-mono text-ink-primary">{activeMaterial.roughness.toFixed(2)}</span>
        </div>
        <input
          type="range"
          aria-label="Material roughness"
          min={0}
          max={1}
          step={0.02}
          disabled={effectivelyLocked}
          value={activeMaterial.roughness}
          onChange={(e) =>
            updateNodeMaterial(node.id, {
              roughness: Number(e.target.value),
              label: "Custom Material"
            })
          }
          className="h-1.5 w-full cursor-pointer accent-accent-400 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      {/* Metalness Slider */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-ink-secondary">Metalness</span>
          <span className="font-mono text-ink-primary">{activeMaterial.metalness.toFixed(2)}</span>
        </div>
        <input
          type="range"
          aria-label="Material metalness"
          min={0}
          max={1}
          step={0.02}
          disabled={effectivelyLocked}
          value={activeMaterial.metalness}
          onChange={(e) =>
            updateNodeMaterial(node.id, {
              metalness: Number(e.target.value),
              label: "Custom Material"
            })
          }
          className="h-1.5 w-full cursor-pointer accent-accent-400 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      {/* Curated Material Presets */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-ink-secondary">Material Presets</span>
        <div className="grid grid-cols-2 gap-1.5">
          {MATERIAL_PRESETS.map((preset) => {
            const active =
              activeMaterial.label === preset.material.label &&
              activeMaterial.color.toLowerCase() === preset.material.color.toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                disabled={effectivelyLocked}
                onClick={() => applyMaterialPreset(node.id, preset.id)}
                className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  active
                    ? "border-accent-500/50 bg-accent-500/15 text-accent-400"
                    : "border-surface-700 bg-surface-950 text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full border border-surface-700"
                  style={{ backgroundColor: preset.material.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{preset.material.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
