import type { Group, Material, Mesh, MeshStandardMaterial, Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { SceneMaterial } from "../../types/scene";

const loader = new GLTFLoader();
const templateCache = new Map<string, Promise<Group>>();

/**
 * Loads and caches a glTF/GLB template group by URL.
 * Failed URLs are evicted from cache so subsequent retries can re-attempt fetching.
 */
export function loadGlbTemplate(modelUrl: string, forceReload = false): Promise<Group> {
  if (forceReload) {
    templateCache.delete(modelUrl);
  }

  const cached = templateCache.get(modelUrl);
  if (cached) {
    return cached;
  }

  const pending = loader
    .loadAsync(modelUrl)
    .then((gltf) => gltf.scene)
    .catch((error: unknown) => {
      templateCache.delete(modelUrl);
      const message = error instanceof Error ? error.message : "Failed to load GLB model.";
      throw new Error(message);
    });

  templateCache.set(modelUrl, pending);
  return pending;
}

/**
 * Clones a loaded GLB scene graph with independent material instances and shadow flags.
 */
export function cloneGlbInstance(template: Group): Group {
  const clone = template.clone(true);
  clone.traverse((child) => {
    const mesh = child as Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((mat) => mat.clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
    }
  });
  return clone;
}

/**
 * Applies a uniform PBR override onto all MeshStandardMaterial children of a GLB instance,
 * or restores defaults from the original cached GLB template when cleared.
 */
export function syncGlbMaterialOverride(
  instance: Group,
  template: Group,
  override?: SceneMaterial
): void {
  const templateMeshes: Mesh[] = [];
  template.traverse((obj) => {
    if ((obj as Mesh).isMesh) templateMeshes.push(obj as Mesh);
  });

  const instanceMeshes: Mesh[] = [];
  instance.traverse((obj) => {
    if ((obj as Mesh).isMesh) instanceMeshes.push(obj as Mesh);
  });

  instanceMeshes.forEach((mesh, idx) => {
    const applyToMat = (mat: Material, sourceMat?: Material) => {
      const std = mat as MeshStandardMaterial;
      if (!("color" in std) || typeof std.roughness !== "number") return;
      if (override) {
        std.color.set(override.color);
        std.roughness = override.roughness;
        std.metalness = override.metalness;
      } else if (sourceMat && "color" in (sourceMat as MeshStandardMaterial)) {
        const src = sourceMat as MeshStandardMaterial;
        std.color.copy(src.color);
        std.roughness = src.roughness;
        std.metalness = src.metalness;
      }
      std.needsUpdate = true;
    };

    const refMesh = templateMeshes[idx];
    if (Array.isArray(mesh.material)) {
      const srcArr = refMesh && Array.isArray(refMesh.material) ? refMesh.material : [];
      mesh.material.forEach((m, matIdx) => applyToMat(m, srcArr[matIdx]));
    } else if (mesh.material) {
      const srcMat = refMesh && !Array.isArray(refMesh.material) ? refMesh.material : undefined;
      applyToMat(mesh.material, srcMat);
    }
  });
}

function disposeMaterial(material: Material) {
  material.dispose();
}

/**
 * Releases cloned geometries and materials for a dynamically loaded GLB subtree on unmount.
 */
export function disposeObject3DResources(root: Object3D): void {
  root.traverse((child) => {
    const mesh = child as Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach(disposeMaterial);
    } else if (mesh.material) {
      disposeMaterial(mesh.material);
    }
  });
}
