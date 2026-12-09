import { type ComponentRef, type RefObject, useEffect, useRef } from "react";
import type * as THREE from "three";
import { Grid, OrbitControls, OrthographicCamera, PerspectiveCamera } from "@react-three/drei";
import {
  DEFAULT_CAMERA_POSITION,
  DEFAULT_CAMERA_TARGET,
  DEFAULT_ORTHO_ZOOM,
  DEFAULT_PERSPECTIVE_FOV
} from "./primitives";
import { useSceneStore } from "../../stores/useSceneStore";
import { ScenePrimitives } from "./ScenePrimitives";

export type ViewportProjection = "perspective" | "orthographic";

interface SceneContentProps {
  projection: ViewportProjection;
  showGrid: boolean;
  showAxes: boolean;
  resetSignal: number;
  isDraggingGizmoRef: RefObject<boolean>;
  onGizmoDragStateChange: (dragging: boolean) => void;
}

/** Core Three.js scene graph: cameras, orbit controls, lighting, ground plane, grid, axes, and scene meshes. */
export function SceneContent({
  projection,
  showGrid,
  showAxes,
  resetSignal,
  isDraggingGizmoRef,
  onGizmoDragStateChange
}: SceneContentProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const perspCamRef = useRef<THREE.PerspectiveCamera>(null);
  const orthoCamRef = useRef<THREE.OrthographicCamera>(null);
  const selectNode = useSceneStore((state) => state.selectNode);

  useEffect(() => {
    const activeCam = projection === "perspective" ? perspCamRef.current : orthoCamRef.current;
    if (activeCam) {
      activeCam.position.set(...DEFAULT_CAMERA_POSITION);
      if ("zoom" in activeCam) {
        activeCam.zoom = projection === "orthographic" ? DEFAULT_ORTHO_ZOOM : 1;
        activeCam.updateProjectionMatrix();
      }
    }

    if (controlsRef.current) {
      controlsRef.current.target.set(...DEFAULT_CAMERA_TARGET);
      controlsRef.current.update();
    }
  }, [projection, resetSignal]);

  return (
    <>
      <color attach="background" args={["#090b10"]} />
      <fog attach="fog" args={["#090b10", 20, 48]} />

      {projection === "perspective" ? (
        <PerspectiveCamera
          ref={perspCamRef}
          makeDefault
          position={DEFAULT_CAMERA_POSITION}
          fov={DEFAULT_PERSPECTIVE_FOV}
          near={0.1}
          far={120}
        />
      ) : (
        <OrthographicCamera
          ref={orthoCamRef}
          makeDefault
          position={DEFAULT_CAMERA_POSITION}
          zoom={DEFAULT_ORTHO_ZOOM}
          near={-100}
          far={120}
        />
      )}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={DEFAULT_CAMERA_TARGET}
        enableDamping
        dampingFactor={0.08}
        minDistance={1.5}
        maxDistance={40}
        maxPolarAngle={Math.PI / 2 - 0.02}
      />

      {/* Studio 3-point lighting without external HDRI network fetches */}
      <ambientLight intensity={0.45} />
      <hemisphereLight args={["#dbeafe", "#0f172a", 0.55]} />
      <directionalLight
        position={[6, 9, 5]}
        intensity={1.35}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={30}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-5, 4, -4]} intensity={0.4} color="#93c5fd" />

      {/* Ground plane slightly below grid/axes to prevent z-fighting */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        name="ground-plane"
        onClick={(event) => {
          if (event.delta <= 4 && !isDraggingGizmoRef.current) {
            event.stopPropagation();
            selectNode(null);
          }
        }}
      >
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#0d1119" roughness={0.92} metalness={0.05} />
      </mesh>

      {showGrid && (
        <Grid
          args={[24, 24]}
          position={[0, 0.002, 0]}
          cellSize={0.5}
          cellThickness={0.6}
          cellColor="#1e293b"
          sectionSize={2.5}
          sectionThickness={1.1}
          sectionColor="#334155"
          fadeDistance={28}
          fadeStrength={1.2}
          infiniteGrid
        />
      )}

      {showAxes && <axesHelper args={[3]} position={[0, 0.005, 0]} />}

      <ScenePrimitives
        isDraggingGizmoRef={isDraggingGizmoRef}
        onGizmoDragStateChange={onGizmoDragStateChange}
      />
    </>
  );
}
