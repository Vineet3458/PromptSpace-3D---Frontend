import type { Group, Material, Mesh, Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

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
