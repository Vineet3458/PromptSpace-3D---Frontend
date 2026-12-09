import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TransformControls, useHelper } from "@react-three/drei";
import { BoxHelper, type Mesh } from "three";
import { buildNodeMap, isEffectivelyLocked, isEffectivelyVisible } from "../../lib/sceneGraph";
import { SNAP_INCREMENTS } from "../../lib/transform";
import { useSceneStore } from "../../stores/useSceneStore";
import type { PrimitiveKind, SceneMeshNode, TransformMode, Vec3 } from "../../types/scene";

function PrimitiveGeometry({ kind }: { kind: PrimitiveKind }) {
  switch (kind) {
    case "box":
      return <boxGeometry args={[1.1, 1.1, 1.1]} />;
    case "sphere":
      return <sphereGeometry args={[0.6, 32, 32]} />;
    case "cylinder":
      return <cylinderGeometry args={[0.48, 0.48, 1.5, 32]} />;
    case "cone":
      return <coneGeometry args={[0.55, 1.3, 32]} />;
    case "torus":
      return <torusGeometry args={[0.42, 0.14, 20, 48]} />;
    case "plane":
      return <boxGeometry args={[1.6, 0.04, 1.6]} />;
  }
}

function SelectionBox({ targetRef }: { targetRef: RefObject<Mesh | null> }) {
  useHelper(targetRef as RefObject<Mesh>, BoxHelper, "#2dd4bf");
  return null;
}

interface SceneMeshItemProps {
  node: SceneMeshNode;
  isSelected: boolean;
  effectivelyLocked: boolean;
  transformMode: TransformMode;
  snapEnabled: boolean;
  isDraggingGizmoRef: RefObject<boolean>;
  onSelect: (id: string) => void;
  onGizmoDragStateChange: (dragging: boolean) => void;
  onCommitTransform: (id: string, patch: { position: Vec3; rotation: Vec3; scale: Vec3 }) => void;
}

function SceneMeshItem({
  node,
  isSelected,
  effectivelyLocked,
  transformMode,
  snapEnabled,
  isDraggingGizmoRef,
  onSelect,
  onGizmoDragStateChange,
  onCommitTransform
}: SceneMeshItemProps) {
  const meshRef = useRef<Mesh | null>(null);
  const [gizmoTarget, setGizmoTarget] = useState<Mesh | null>(null);

  const attachMeshRef = useCallback((instance: Mesh | null) => {
    meshRef.current = instance;
    setGizmoTarget(instance);
  }, []);

  return (
    <>
      <mesh
        ref={attachMeshRef}
        name={node.name}
        position={node.position}
        rotation={node.rotation}
        scale={node.scale}
        castShadow
        receiveShadow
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
        <PrimitiveGeometry kind={node.primitive} />
        <meshStandardMaterial
          color={node.material.color}
          roughness={node.material.roughness}
          metalness={node.material.metalness}
          emissive={isSelected ? "#14b8a6" : "#000000"}
          emissiveIntensity={isSelected ? 0.24 : 0}
        />
      </mesh>

      {isSelected && <SelectionBox targetRef={meshRef} />}

      {isSelected && !effectivelyLocked && gizmoTarget && (
        <TransformControls
          key={`${node.id}-${transformMode}`}
          object={gizmoTarget}
          mode={transformMode}
          translationSnap={snapEnabled ? SNAP_INCREMENTS.translate : null}
          rotationSnap={snapEnabled ? SNAP_INCREMENTS.rotate : null}
          scaleSnap={snapEnabled ? SNAP_INCREMENTS.scale : null}
          size={0.75}
          onMouseDown={() => onGizmoDragStateChange(true)}
          onMouseUp={() => {
            onCommitTransform(node.id, {
              position: [gizmoTarget.position.x, gizmoTarget.position.y, gizmoTarget.position.z],
              rotation: [gizmoTarget.rotation.x, gizmoTarget.rotation.y, gizmoTarget.rotation.z],
              scale: [gizmoTarget.scale.x, gizmoTarget.scale.y, gizmoTarget.scale.z]
            });
            onGizmoDragStateChange(false);
          }}
        />
      )}
    </>
  );
}

interface ScenePrimitivesProps {
  isDraggingGizmoRef: RefObject<boolean>;
  onGizmoDragStateChange: (dragging: boolean) => void;
}

/**
 * Renders visible mesh nodes from the Zustand scene store, attaches the active
 * TransformControls gizmo to the selected unlocked mesh, and commits transforms safely.
 */
export function ScenePrimitives({
  isDraggingGizmoRef,
  onGizmoDragStateChange
}: ScenePrimitivesProps) {
  const nodes = useSceneStore((state) => state.nodes);
  const selectedId = useSceneStore((state) => state.selectedId);
  const transformMode = useSceneStore((state) => state.transformMode);
  const snapEnabled = useSceneStore((state) => state.snapEnabled);
  const selectNode = useSceneStore((state) => state.selectNode);
  const updateNodeTransform = useSceneStore((state) => state.updateNodeTransform);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
    };
  }, []);

  const nodeMap = useMemo(() => buildNodeMap(nodes), [nodes]);

  const visibleMeshes = useMemo(
    () =>
      nodes.filter(
        (node): node is SceneMeshNode =>
          node.kind === "mesh" && isEffectivelyVisible(node.id, nodeMap)
      ),
    [nodes, nodeMap]
  );

  return (
    <group name="scene-objects">
      {visibleMeshes.map((node) => (
        <SceneMeshItem
          key={node.id}
          node={node}
          isSelected={node.id === selectedId}
          effectivelyLocked={isEffectivelyLocked(node.id, nodeMap)}
          transformMode={transformMode}
          snapEnabled={snapEnabled}
          isDraggingGizmoRef={isDraggingGizmoRef}
          onSelect={selectNode}
          onGizmoDragStateChange={onGizmoDragStateChange}
          onCommitTransform={updateNodeTransform}
        />
      ))}
    </group>
  );
}
