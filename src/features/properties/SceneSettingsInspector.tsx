import { Camera, CloudFog, Sparkles, Sun } from "lucide-react";
import { CAMERA_VIEW_PRESETS, ENVIRONMENT_PRESETS } from "../../lib/visualPresets";
import { useSceneStore } from "../../stores/useSceneStore";
import type { KeyLightType, Vec3 } from "../../types/scene";

const KEY_LIGHT_TYPES: Array<{ id: KeyLightType; label: string }> = [
  { id: "directional", label: "Directional" },
  { id: "point", label: "Point" },
  { id: "spot", label: "Spot" }
];

/**
 * Scene-wide Environment, Studio Lighting, and Camera View inspector controls.
 * Every control maps directly to persisted Three.js state without placeholder stubs.
 */
export function SceneSettingsInspector() {
  const environment = useSceneStore((state) => state.environment);
  const lighting = useSceneStore((state) => state.lighting);
  const camera = useSceneStore((state) => state.camera);
  const updateEnvironment = useSceneStore((state) => state.updateEnvironment);
  const applyEnvironmentPreset = useSceneStore((state) => state.applyEnvironmentPreset);
  const updateLighting = useSceneStore((state) => state.updateLighting);
  const updateCamera = useSceneStore((state) => state.updateCamera);
  const applyCameraPreset = useSceneStore((state) => state.applyCameraPreset);

  function updateKeyPositionAxis(axisIndex: 0 | 1 | 2, val: number) {
    const nextPos: Vec3 = [...lighting.keyLight.position];
    nextPos[axisIndex] = val;
    updateLighting({ keyLight: { position: nextPos } });
  }

  return (
    <div className="space-y-4">
      {/* Studio Mood Presets */}
      <div className="space-y-1.5">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
          <Sparkles className="h-3.5 w-3.5 text-accent-400" />
          Studio Mood Presets
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {ENVIRONMENT_PRESETS.map((preset) => {
            const active =
              environment.backgroundColor.toLowerCase() ===
                preset.environment.backgroundColor.toLowerCase() &&
              lighting.keyLight.type === preset.lighting.keyLight.type;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyEnvironmentPreset(preset.id)}
                className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors ${
                  active
                    ? "border-accent-500/50 bg-accent-500/15 text-accent-400"
                    : "border-surface-700 bg-surface-950 text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded border border-surface-700"
                  style={{ backgroundColor: preset.environment.backgroundColor }}
                  aria-hidden="true"
                />
                <span className="truncate">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Background & Atmospheric Fog */}
      <div className="space-y-2 border-t border-surface-700 pt-3">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
          <CloudFog className="h-3.5 w-3.5 text-accent-400" />
          Environment &amp; Fog
        </span>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex items-center justify-between rounded-md border border-surface-700 bg-surface-950 px-2 py-1 text-[11px]">
            <span className="text-ink-secondary">Sky</span>
            <input
              type="color"
              aria-label="Scene background color"
              value={environment.backgroundColor}
              onChange={(e) =>
                updateEnvironment({ backgroundColor: e.target.value, fogColor: e.target.value })
              }
              className="h-5 w-7 cursor-pointer rounded border border-surface-700 bg-transparent p-0"
            />
          </label>
          <label className="flex items-center justify-between rounded-md border border-surface-700 bg-surface-950 px-2 py-1 text-[11px]">
            <span className="text-ink-secondary">Ground</span>
            <input
              type="color"
              aria-label="Ground plane color"
              value={environment.groundColor}
              onChange={(e) => updateEnvironment({ groundColor: e.target.value })}
              className="h-5 w-7 cursor-pointer rounded border border-surface-700 bg-transparent p-0"
            />
          </label>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-md border border-surface-700 bg-surface-950 px-2.5 py-1.5 text-[11px]">
          <span className="text-ink-secondary">Distance Fog</span>
          <input
            type="checkbox"
            aria-label="Enable distance fog"
            checked={environment.fogEnabled}
            onChange={(e) => updateEnvironment({ fogEnabled: e.target.checked })}
            className="accent-accent-400"
          />
        </label>

        {environment.fogEnabled && (
          <div className="space-y-1.5 rounded-md border border-surface-800 bg-surface-950/60 p-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-ink-muted">Fog Range</span>
              <span className="font-mono text-ink-secondary">
                {environment.fogNear}m – {environment.fogFar}m
              </span>
            </div>
            <input
              type="range"
              aria-label="Fog far distance"
              min={15}
              max={100}
              step={1}
              value={environment.fogFar}
              onChange={(e) => updateEnvironment({ fogFar: Number(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-accent-400"
            />
          </div>
        )}
      </div>

      {/* Studio Lighting */}
      <div className="space-y-2.5 border-t border-surface-700 pt-3">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
          <Sun className="h-3.5 w-3.5 text-amber-400" />
          Lighting
        </span>

        {/* Key Light */}
        <div className="space-y-2 rounded-lg border border-surface-700 bg-surface-950 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-ink-primary">Key Light</span>
            <label className="flex cursor-pointer items-center gap-1.5 text-ink-secondary">
              <input
                type="checkbox"
                aria-label="Enable key light"
                checked={lighting.keyLight.enabled}
                onChange={(e) => updateLighting({ keyLight: { enabled: e.target.checked } })}
                className="accent-accent-400"
              />
              On
            </label>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-md border border-surface-800 bg-surface-900 p-0.5">
            {KEY_LIGHT_TYPES.map((lt) => (
              <button
                key={lt.id}
                type="button"
                onClick={() => updateLighting({ keyLight: { type: lt.id } })}
                className={`cursor-pointer rounded py-1 text-[11px] font-medium ${
                  lighting.keyLight.type === lt.id
                    ? "bg-surface-800 text-accent-400"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {lt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-ink-secondary">Color &amp; Shadows</span>
            <div className="flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1 text-ink-muted">
                <input
                  type="checkbox"
                  aria-label="Key light shadows"
                  checked={lighting.keyLight.castShadow}
                  onChange={(e) => updateLighting({ keyLight: { castShadow: e.target.checked } })}
                  className="accent-accent-400"
                />
                Shadows
              </label>
              <input
                type="color"
                aria-label="Key light color"
                value={lighting.keyLight.color}
                onChange={(e) => updateLighting({ keyLight: { color: e.target.value } })}
                className="h-5 w-7 cursor-pointer rounded border border-surface-700 bg-transparent p-0"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-ink-secondary">Key Intensity</span>
              <span className="font-mono text-ink-primary">
                {lighting.keyLight.intensity.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              aria-label="Key light intensity"
              min={0}
              max={5}
              step={0.05}
              value={lighting.keyLight.intensity}
              onChange={(e) => updateLighting({ keyLight: { intensity: Number(e.target.value) } })}
              className="h-1.5 w-full cursor-pointer accent-accent-400"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[10px] text-ink-muted">
            {(
              [
                [0, "X"],
                [1, "Y"],
                [2, "Z"]
              ] as const
            ).map(([idx, axis]) => (
              <label key={axis} className="space-y-0.5">
                <span className="block text-center">
                  {axis}: {lighting.keyLight.position[idx].toFixed(1)}
                </span>
                <input
                  type="range"
                  aria-label={`Key light ${axis} position`}
                  min={idx === 1 ? 1 : -12}
                  max={14}
                  step={0.5}
                  value={lighting.keyLight.position[idx]}
                  onChange={(e) => updateKeyPositionAxis(idx, Number(e.target.value))}
                  className="h-1 w-full cursor-pointer accent-accent-400"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Ambient & Hemisphere Fill */}
        <div className="space-y-2 rounded-lg border border-surface-700 bg-surface-950 p-2.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-ink-primary">Ambient Light</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Ambient light color"
                value={lighting.ambient.color}
                onChange={(e) => updateLighting({ ambient: { color: e.target.value } })}
                className="h-4 w-6 cursor-pointer rounded border border-surface-700 bg-transparent p-0"
              />
              <input
                type="checkbox"
                aria-label="Enable ambient light"
                checked={lighting.ambient.enabled}
                onChange={(e) => updateLighting({ ambient: { enabled: e.target.checked } })}
                className="accent-accent-400"
              />
            </div>
          </div>
          <input
            type="range"
            aria-label="Ambient light intensity"
            min={0}
            max={2}
            step={0.05}
            value={lighting.ambient.intensity}
            onChange={(e) => updateLighting({ ambient: { intensity: Number(e.target.value) } })}
            className="h-1.5 w-full cursor-pointer accent-accent-400"
          />

          <div className="flex items-center justify-between border-t border-surface-800 pt-2">
            <span className="font-semibold text-ink-primary">Hemisphere Sky</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Hemisphere sky color"
                value={lighting.hemisphere.skyColor}
                onChange={(e) => updateLighting({ hemisphere: { skyColor: e.target.value } })}
                className="h-4 w-6 cursor-pointer rounded border border-surface-700 bg-transparent p-0"
              />
              <input
                type="checkbox"
                aria-label="Enable hemisphere light"
                checked={lighting.hemisphere.enabled}
                onChange={(e) => updateLighting({ hemisphere: { enabled: e.target.checked } })}
                className="accent-accent-400"
              />
            </div>
          </div>
          <input
            type="range"
            aria-label="Hemisphere light intensity"
            min={0}
            max={2}
            step={0.05}
            value={lighting.hemisphere.intensity}
            onChange={(e) => updateLighting({ hemisphere: { intensity: Number(e.target.value) } })}
            className="h-1.5 w-full cursor-pointer accent-accent-400"
          />
        </div>
      </div>

      {/* Camera Settings & View Presets */}
      <div className="space-y-2.5 border-t border-surface-700 pt-3">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
          <Camera className="h-3.5 w-3.5 text-accent-400" />
          Camera &amp; View Presets
        </span>

        <div className="grid grid-cols-4 gap-1">
          {CAMERA_VIEW_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyCameraPreset(preset.id)}
              className={`cursor-pointer rounded-md border py-1 text-[11px] font-medium ${
                camera.preset === preset.id
                  ? "border-accent-500/50 bg-accent-500/15 text-accent-400"
                  : "border-surface-700 bg-surface-950 text-ink-secondary hover:text-ink-primary"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-md border border-surface-700 bg-surface-950 p-0.5">
          <button
            type="button"
            onClick={() => updateCamera({ projection: "perspective" })}
            className={`cursor-pointer rounded py-1 text-[11px] font-medium ${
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
            className={`cursor-pointer rounded py-1 text-[11px] font-medium ${
              camera.projection === "orthographic"
                ? "bg-surface-800 text-accent-400"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Orthographic
          </button>
        </div>

        {camera.projection === "perspective" ? (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-ink-secondary">Field of View (FOV)</span>
              <span className="font-mono text-ink-primary">{camera.fov}°</span>
            </div>
            <input
              type="range"
              aria-label="Camera FOV"
              min={20}
              max={90}
              step={1}
              value={camera.fov}
              onChange={(e) => updateCamera({ fov: Number(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-accent-400"
            />
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-ink-secondary">Orthographic Zoom</span>
              <span className="font-mono text-ink-primary">{camera.orthoZoom}×</span>
            </div>
            <input
              type="range"
              aria-label="Orthographic zoom"
              min={20}
              max={180}
              step={5}
              value={camera.orthoZoom}
              onChange={(e) => updateCamera({ orthoZoom: Number(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-accent-400"
            />
          </div>
        )}
      </div>
    </div>
  );
}
