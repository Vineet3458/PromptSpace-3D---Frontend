import { type RefObject, useEffect, useMemo, useRef } from "react";
import { useHelper } from "@react-three/drei";
import { BoxHelper, type Mesh } from "three";
import { buildNodeMap, isEffectivelyLocked, isEffectivelyVisible } from "../../lib/sceneGraph";
import { useSceneStore } from "../../stores/useSceneStore";
import type { PrimitiveKind, SceneMeshNode } from "../../types/scene";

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
  onSelect: (id: string) => void;
}

function SceneMeshItem({ node, isSelected, effectivelyLocked, onSelect }: SceneMeshItemProps) {
  const meshRef = useRef<Mesh>(null);

  return (
    <>
      <mesh
        ref={meshRef}
        name={node.name}
        position={node.position}
        rotation={node.rotation}
        scale={node.scale}
        castShadow
        receiveShadow
        onClick={(event) => {
          event.stopPropagation();
          if (!effectivelyLocked) {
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
    </>
  );
}

/**
 * Renders visible mesh nodes from the Zustand scene store and synchronizes
 * viewport click selection and bounding-box selection highlights with the outliner.
 */
export function ScenePrimitives() {
  const nodes = useSceneStore((state) => state.nodes);
  const selectedId = useSceneStore((state) => state.selectedId);
  const selectNode = useSceneStore((state) => state.selectNode);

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
          onSelect={selectNode}
        />
      ))}
    </group>
  );
}
