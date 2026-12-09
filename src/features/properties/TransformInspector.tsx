import { useState } from "react";
import { Lock } from "lucide-react";
import {
  degToRad,
  parseFiniteNumber,
  radToDeg,
  roundToThree,
  TRANSFORM_BOUNDS
} from "../../lib/transform";
import { useSceneStore } from "../../stores/useSceneStore";
import type { SceneNode, Vec3 } from "../../types/scene";

interface AxisNumberInputProps {
  axisLabel: string;
  fieldLabel: string;
  value: number;
  step: number;
  min: number;
  max: number;
  disabled: boolean;
  onCommit: (nextValue: number) => void;
}

function AxisNumberInput({
  axisLabel,
  fieldLabel,
  value,
  step,
  min,
  max,
  disabled,
  onCommit
}: AxisNumberInputProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const displayValue = isEditing ? draft : String(roundToThree(value));

  function commitDraft() {
    setIsEditing(false);
    const parsed = parseFiniteNumber(draft);
    if (parsed === null) return;
    onCommit(parsed);
  }

  return (
    <label className="flex items-center gap-1 rounded-md border border-surface-700 bg-surface-950 px-2 py-1 focus-within:border-accent-500">
      <span className="text-[11px] font-medium text-ink-muted select-none">{axisLabel}</span>
      <input
        type="number"
        aria-label={`${fieldLabel} ${axisLabel}`}
        step={step}
        min={min}
        max={max}
        disabled={disabled}
        value={displayValue}
        onFocus={() => {
          setIsEditing(true);
          setDraft(String(roundToThree(value)));
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitDraft}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commitDraft();
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            e.preventDefault();
            setIsEditing(false);
            e.currentTarget.blur();
          }
        }}
        className="w-full min-w-0 bg-transparent text-right font-mono text-xs text-ink-primary outline-none disabled:cursor-not-allowed disabled:opacity-50"
      />
    </label>
  );
}

interface TransformInspectorProps {
  node: SceneNode;
  effectivelyLocked: boolean;
}

const AXES: Array<{ index: 0 | 1 | 2; label: string }> = [
  { index: 0, label: "X" },
  { index: 1, label: "Y" },
  { index: 2, label: "Z" }
];

/** Numeric Position / Rotation / Scale inputs with validation and lock protection. */
export function TransformInspector({ node, effectivelyLocked }: TransformInspectorProps) {
  const updateNodeTransform = useSceneStore((state) => state.updateNodeTransform);

  function updateAxis(
    field: "position" | "rotation" | "scale",
    index: 0 | 1 | 2,
    rawValue: number
  ) {
    const nextVec: Vec3 = [...node[field]];
    nextVec[index] = field === "rotation" ? degToRad(rawValue) : rawValue;
    updateNodeTransform(node.id, { [field]: nextVec });
  }

  return (
    <div className="space-y-3">
      {effectivelyLocked && (
        <div className="flex items-center gap-2 rounded-md border border-status-warning/40 bg-status-warning/10 px-2.5 py-1.5 text-[11px] text-status-warning">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>Locked — unlock in Scene Hierarchy to edit transforms.</span>
        </div>
      )}

      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-ink-secondary">Position (m)</span>
        <div className="grid grid-cols-3 gap-1.5">
          {AXES.map(({ index, label }) => (
            <AxisNumberInput
              key={`${node.id}-pos-${label}`}
              axisLabel={label}
              fieldLabel="Position"
              value={node.position[index]}
              step={0.1}
              min={TRANSFORM_BOUNDS.positionMin}
              max={TRANSFORM_BOUNDS.positionMax}
              disabled={effectivelyLocked}
              onCommit={(val) => updateAxis("position", index, val)}
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-ink-secondary">Rotation (°)</span>
        <div className="grid grid-cols-3 gap-1.5">
          {AXES.map(({ index, label }) => (
            <AxisNumberInput
              key={`${node.id}-rot-${label}`}
              axisLabel={label}
              fieldLabel="Rotation"
              value={radToDeg(node.rotation[index])}
              step={5}
              min={TRANSFORM_BOUNDS.rotationDegMin}
              max={TRANSFORM_BOUNDS.rotationDegMax}
              disabled={effectivelyLocked}
              onCommit={(val) => updateAxis("rotation", index, val)}
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-ink-secondary">Scale</span>
        <div className="grid grid-cols-3 gap-1.5">
          {AXES.map(({ index, label }) => (
            <AxisNumberInput
              key={`${node.id}-scale-${label}`}
              axisLabel={label}
              fieldLabel="Scale"
              value={node.scale[index]}
              step={0.1}
              min={TRANSFORM_BOUNDS.scaleMin}
              max={TRANSFORM_BOUNDS.scaleMax}
              disabled={effectivelyLocked}
              onCommit={(val) => updateAxis("scale", index, val)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
