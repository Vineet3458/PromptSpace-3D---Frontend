import type { RefObject } from "react";
import { TransformControls, useHelper } from "@react-three/drei";
import { BoxHelper, type Object3D } from "three";
import { SNAP_INCREMENTS } from "../../lib/transform";
import type { TransformMode, Vec3 } from "../../types/scene";

function SelectionBox({ targetRef }: { targetRef: RefObject<Object3D | null> }) {
  useHelper(targetRef as RefObject<Object3D>, BoxHelper, "#2dd4bf");
  return null;
}

interface SceneTransformControlsProps {
  nodeId: string;
  targetRef: RefObject<Object3D | null>;
  gizmoTarget: Object3D | null;
  isSelected: boolean;
  effectivelyLocked: boolean;
  transformMode: TransformMode;
  snapEnabled: boolean;
  onGizmoDragStateChange: (dragging: boolean) => void;
  onCommitTransform: (id: string, patch: { position: Vec3; rotation: Vec3; scale: Vec3 }) => void;
}

/**
 * Shared selection BoxHelper and TransformControls gizmo wrapper used by both
 * parametric primitive meshes and loaded GLB asset groups.
 */
export function SceneTransformControls({
  nodeId,
  targetRef,
  gizmoTarget,
  isSelected,
  effectivelyLocked,
  transformMode,
  snapEnabled,
  onGizmoDragStateChange,
  onCommitTransform
}: SceneTransformControlsProps) {
  return (
    <>
      {isSelected && gizmoTarget && <SelectionBox targetRef={targetRef} />}

      {isSelected && !effectivelyLocked && gizmoTarget && (
        <TransformControls
          key={`${nodeId}-${transformMode}`}
          object={gizmoTarget}
          mode={transformMode}
          translationSnap={snapEnabled ? SNAP_INCREMENTS.translate : null}
          rotationSnap={snapEnabled ? SNAP_INCREMENTS.rotate : null}
          scaleSnap={snapEnabled ? SNAP_INCREMENTS.scale : null}
          size={0.75}
          onMouseDown={() => onGizmoDragStateChange(true)}
          onMouseUp={() => {
            onCommitTransform(nodeId, {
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
