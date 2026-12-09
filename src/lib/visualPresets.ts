import type {
  CameraViewPresetId,
  SceneCameraSettings,
  SceneEnvironmentSettings,
  SceneLightingSettings,
  SceneMaterial,
  Vec3
} from "../types/scene";

export const DEFAULT_SCENE_ENVIRONMENT: SceneEnvironmentSettings = {
  backgroundColor: "#090b10",
  groundColor: "#0d1119",
  fogEnabled: true,
  fogColor: "#090b10",
  fogNear: 20,
  fogFar: 48
};

export const DEFAULT_SCENE_LIGHTING: SceneLightingSettings = {
  ambient: {
    enabled: true,
    color: "#ffffff",
    intensity: 0.45
  },
  hemisphere: {
    enabled: true,
    skyColor: "#dbeafe",
    groundColor: "#0f172a",
    intensity: 0.55
  },
  keyLight: {
    type: "directional",
    enabled: true,
    color: "#ffffff",
    intensity: 1.35,
    position: [6, 9, 5],
    castShadow: true
  },
  fillLight: {
    enabled: true,
    color: "#93c5fd",
    intensity: 0.4,
    position: [-5, 4, -4]
  }
};

export const DEFAULT_SCENE_CAMERA: SceneCameraSettings = {
  projection: "perspective",
  fov: 45,
  orthoZoom: 75,
  preset: "isometric",
  position: [5.5, 4.2, 6.2],
  target: [0, 0.65, 0]
};

export interface MaterialPreset {
  id: string;
  material: SceneMaterial;
}

export const MATERIAL_PRESETS: MaterialPreset[] = [
  {
    id: "matte-plaster",
    material: { label: "Matte Plaster", color: "#e2e8f0", roughness: 0.85, metalness: 0.02 }
  },
  {
    id: "ceramic-clay",
    material: { label: "Ceramic Clay", color: "#d97757", roughness: 0.42, metalness: 0.05 }
  },
  {
    id: "brushed-steel",
    material: { label: "Brushed Steel", color: "#94a3b8", roughness: 0.28, metalness: 0.88 }
  },
  {
    id: "anodized-brass",
    material: { label: "Anodized Brass", color: "#d4a24c", roughness: 0.24, metalness: 0.9 }
  },
  {
    id: "warm-walnut",
    material: { label: "Warm Walnut", color: "#7c4f32", roughness: 0.65, metalness: 0.04 }
  },
  {
    id: "studio-emerald",
    material: { label: "Emerald Acrylic", color: "#2dd4bf", roughness: 0.22, metalness: 0.12 }
  }
];

export interface EnvironmentPreset {
  id: string;
  label: string;
  environment: SceneEnvironmentSettings;
  lighting: SceneLightingSettings;
}

export const ENVIRONMENT_PRESETS: EnvironmentPreset[] = [
  {
    id: "midnight-studio",
    label: "Midnight Studio",
    environment: DEFAULT_SCENE_ENVIRONMENT,
    lighting: DEFAULT_SCENE_LIGHTING
  },
  {
    id: "warm-daylight",
    label: "Daylight Studio",
    environment: {
      backgroundColor: "#cbd5e1",
      groundColor: "#94a3b8",
      fogEnabled: true,
      fogColor: "#cbd5e1",
      fogNear: 24,
      fogFar: 60
    },
    lighting: {
      ambient: { enabled: true, color: "#fff7ed", intensity: 0.65 },
      hemisphere: { enabled: true, skyColor: "#e0f2fe", groundColor: "#64748b", intensity: 0.7 },
      keyLight: {
        type: "directional",
        enabled: true,
        color: "#fffbeb",
        intensity: 1.75,
        position: [7, 11, 5],
        castShadow: true
      },
      fillLight: { enabled: true, color: "#bae6fd", intensity: 0.5, position: [-6, 5, -5] }
    }
  },
  {
    id: "evening-amber",
    label: "Evening Amber",
    environment: {
      backgroundColor: "#120e16",
      groundColor: "#1b1424",
      fogEnabled: true,
      fogColor: "#120e16",
      fogNear: 16,
      fogFar: 42
    },
    lighting: {
      ambient: { enabled: true, color: "#fed7aa", intensity: 0.35 },
      hemisphere: { enabled: true, skyColor: "#fbbf24", groundColor: "#1e1b4b", intensity: 0.45 },
      keyLight: {
        type: "spot",
        enabled: true,
        color: "#fbbf24",
        intensity: 2.2,
        position: [4.5, 7.5, 4.5],
        castShadow: true
      },
      fillLight: { enabled: true, color: "#818cf8", intensity: 0.55, position: [-5, 4, -4] }
    }
  },
  {
    id: "clean-gallery",
    label: "Gallery Slate",
    environment: {
      backgroundColor: "#1a202c",
      groundColor: "#242c3d",
      fogEnabled: false,
      fogColor: "#1a202c",
      fogNear: 22,
      fogFar: 55
    },
    lighting: {
      ambient: { enabled: true, color: "#f8fafc", intensity: 0.55 },
      hemisphere: { enabled: true, skyColor: "#e2e8f0", groundColor: "#1e293b", intensity: 0.65 },
      keyLight: {
        type: "directional",
        enabled: true,
        color: "#ffffff",
        intensity: 1.5,
        position: [5, 10, 6],
        castShadow: true
      },
      fillLight: { enabled: true, color: "#cbd5e1", intensity: 0.45, position: [-5, 5, -4] }
    }
  }
];

export interface CameraViewPreset {
  id: Exclude<CameraViewPresetId, "custom">;
  label: string;
  position: Vec3;
  target: Vec3;
}

export const CAMERA_VIEW_PRESETS: CameraViewPreset[] = [
  { id: "isometric", label: "Iso", position: [5.5, 4.2, 6.2], target: [0, 0.65, 0] },
  { id: "front", label: "Front", position: [0, 1.85, 7.5], target: [0, 0.75, 0] },
  { id: "side", label: "Side", position: [7.5, 1.85, 0], target: [0, 0.75, 0] },
  { id: "top", label: "Top", position: [0.01, 9.5, 0.01], target: [0, 0, 0] }
];

export function cloneSceneEnvironment(env: SceneEnvironmentSettings): SceneEnvironmentSettings {
  return { ...env };
}

export function cloneSceneLighting(lighting: SceneLightingSettings): SceneLightingSettings {
  return {
    ambient: { ...lighting.ambient },
    hemisphere: { ...lighting.hemisphere },
    keyLight: {
      ...lighting.keyLight,
      position: [...lighting.keyLight.position] as Vec3
    },
    fillLight: {
      ...lighting.fillLight,
      position: [...lighting.fillLight.position] as Vec3
    }
  };
}

export function cloneSceneCamera(camera: SceneCameraSettings): SceneCameraSettings {
  return {
    ...camera,
    position: [...camera.position] as Vec3,
    target: [...camera.target] as Vec3
  };
}
