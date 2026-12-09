import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { Group } from "three";
import { useSceneStore } from "../../stores/useSceneStore";
import type { SceneAssetNode, TransformMode, Vec3 } from "../../types/scene";
import {
  cloneGlbInstance,
  disposeObject3DResources,
  loadGlbTemplate,
  syncGlbMaterialOverride
} from "./glbLoader";
import { SceneTransformControls } from "./SceneTransformControls";

interface SceneAssetItemProps {
  node: SceneAssetNode;
  isSelected: boolean;
  effectivelyLocked: boolean;
  transformMode: TransformMode;
  snapEnabled: boolean;
  isDraggingGizmoRef: RefObject<boolean>;
  onSelect: (id: string) => void;
  onGizmoDragStateChange: (dragging: boolean) => void;
  onCommitTransform: (id: string, patch: { position: Vec3; rotation: Vec3; scale: Vec3 }) => void;
}

/**
 * Renders a curated GLB asset node in the Three.js viewport with explicit
 * loading wireframe, error fallback box, optional PBR material overrides, and transform gizmos.
 */
export function SceneAssetItem({
  node,
  isSelected,
  effectivelyLocked,
  transformMode,
  snapEnabled,
  isDraggingGizmoRef,
  onSelect,
  onGizmoDragStateChange,
  onCommitTransform
}: SceneAssetItemProps) {
  const setAssetLoadState = useSceneStore((state) => state.setAssetLoadState);

  const groupRef = useRef<Group | null>(null);
  const [gizmoTarget, setGizmoTarget] = useState<Group | null>(null);
  const [loadedPair, setLoadedPair] = useState<{ instance: Group; template: Group } | null>(null);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");

  const attachGroupRef = useCallback((instance: Group | null) => {
    groupRef.current = instance;
    setGizmoTarget(instance);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let instanceToDispose: Group | null = null;

    setAssetLoadState(node.id, { status: "loading" });

    loadGlbTemplate(node.modelUrl)
      .then((template) => {
        if (cancelled) return;
        const instance = cloneGlbInstance(template);
        instanceToDispose = instance;
        setLoadedPair({ instance, template });
        setStatus("loaded");
        setAssetLoadState(node.id, { status: "loaded" });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : `Could not load ${node.modelUrl}`;
        setLoadedPair(null);
        setStatus("error");
        setAssetLoadState(node.id, { status: "error", error: message });
      });

    return () => {
      cancelled = true;
      if (instanceToDispose) {
        disposeObject3DResources(instanceToDispose);
      }
    };
  }, [node.id, node.modelUrl, setAssetLoadState]);

  useEffect(() => {
    if (!loadedPair) return;
    syncGlbMaterialOverride(loadedPair.instance, loadedPair.template, node.material);
  }, [loadedPair, node.material]);

  return (
    <>
      <group
        ref={attachGroupRef}
        name={node.name}
        position={node.position}
        rotation={node.rotation}
        scale={node.scale}
        onClick={(event) => {
          event.stopPropagation();
          if (!effectivelyLocked && !isDraggingGizmoRef.current) {
            onSelect(node.id);
          }
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          document.body.style.cursor = effectivelyLocked ? "not-allowed" : "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        {status === "loaded" && loadedPair ? (
          <primitive object={loadedPair.instance} />
        ) : status === "error" ? (
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.9, 0.9, 0.9]} />
            <meshStandardMaterial color="#ef4444" transparent opacity={0.45} roughness={0.5} />
          </mesh>
        ) : (
          <mesh position={[0, 0.45, 0]}>
            <boxGeometry args={[0.85, 0.85, 0.85]} />
            <meshStandardMaterial color="#2dd4bf" wireframe transparent opacity={0.6} />
          </mesh>
        )}
      </group>

      <SceneTransformControls
        nodeId={node.id}
        targetRef={groupRef}
        gizmoTarget={gizmoTarget}
        isSelected={isSelected}
        effectivelyLocked={effectivelyLocked}
        transformMode={transformMode}
        snapEnabled={snapEnabled}
        onGizmoDragStateChange={onGizmoDragStateChange}
        onCommitTransform={onCommitTransform}
      />
    </>
  );
}
