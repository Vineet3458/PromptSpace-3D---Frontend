import { type ComponentRef, type RefObject, useEffect, useRef } from "react";
import type * as THREE from "three";
import { Grid, OrbitControls, OrthographicCamera, PerspectiveCamera } from "@react-three/drei";
import { useSceneStore } from "../../stores/useSceneStore";
import type { Vec3 } from "../../types/scene";
import { ScenePrimitives } from "./ScenePrimitives";

export type ViewportProjection = "perspective" | "orthographic";

interface SceneContentProps {
  showGrid: boolean;
  showAxes: boolean;
  isDraggingGizmoRef: RefObject<boolean>;
  onGizmoDragStateChange: (dragging: boolean) => void;
}

function roundCamCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Core Three.js scene graph: dynamic cameras, lighting, environment, ground plane, and objects. */
export function SceneContent({
  showGrid,
  showAxes,
  isDraggingGizmoRef,
  onGizmoDragStateChange
}: SceneContentProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const perspCamRef = useRef<THREE.PerspectiveCamera>(null);
  const orthoCamRef = useRef<THREE.OrthographicCamera>(null);

  const selectNode = useSceneStore((state) => state.selectNode);
  const environment = useSceneStore((state) => state.environment);
  const lighting = useSceneStore((state) => state.lighting);
  const camera = useSceneStore((state) => state.camera);
  const cameraSyncNonce = useSceneStore((state) => state.cameraSyncNonce);
  const updateCamera = useSceneStore((state) => state.updateCamera);

  useEffect(() => {
    const camState = useSceneStore.getState().camera;
    const activeCam =
      camState.projection === "perspective" ? perspCamRef.current : orthoCamRef.current;

    if (activeCam) {
      activeCam.position.set(...camState.position);
      if ("fov" in activeCam && camState.projection === "perspective") {
        activeCam.fov = camState.fov;
      }
      if ("zoom" in activeCam) {
        activeCam.zoom = camState.projection === "orthographic" ? camState.orthoZoom : 1;
      }
      activeCam.updateProjectionMatrix();
    }

    if (controlsRef.current) {
      controlsRef.current.target.set(...camState.target);
      controlsRef.current.update();
    }
  }, [camera.projection, cameraSyncNonce]);

  useEffect(() => {
    const activeCam =
      camera.projection === "perspective" ? perspCamRef.current : orthoCamRef.current;
    if (!activeCam) return;
    if ("fov" in activeCam && camera.projection === "perspective") {
      activeCam.fov = camera.fov;
    }
    if ("zoom" in activeCam && camera.projection === "orthographic") {
      activeCam.zoom = camera.orthoZoom;
    }
    activeCam.updateProjectionMatrix();
  }, [camera.fov, camera.orthoZoom, camera.projection]);

  const { ambient, hemisphere, keyLight, fillLight } = lighting;

  return (
    <>
      <color attach="background" args={[environment.backgroundColor]} />
      {environment.fogEnabled && (
        <fog
          attach="fog"
          args={[
            environment.fogColor,
            environment.fogNear,
            Math.max(environment.fogNear + 2, environment.fogFar)
          ]}
        />
      )}

      {camera.projection === "perspective" ? (
        <PerspectiveCamera
          ref={perspCamRef}
          makeDefault
          position={camera.position}
          fov={camera.fov}
          near={0.1}
          far={120}
        />
      ) : (
        <OrthographicCamera
          ref={orthoCamRef}
          makeDefault
          position={camera.position}
          zoom={camera.orthoZoom}
          near={-100}
          far={120}
        />
      )}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={camera.target}
        enableDamping
        dampingFactor={0.08}
        minDistance={1.5}
        maxDistance={40}
        maxPolarAngle={Math.PI / 2 - 0.02}
        onEnd={() => {
          const activeCam =
            camera.projection === "perspective" ? perspCamRef.current : orthoCamRef.current;
          const ctrl = controlsRef.current;
          if (!activeCam || !ctrl) return;
          const nextPos: Vec3 = [
            roundCamCoord(activeCam.position.x),
            roundCamCoord(activeCam.position.y),
            roundCamCoord(activeCam.position.z)
          ];
          const nextTarget: Vec3 = [
            roundCamCoord(ctrl.target.x),
            roundCamCoord(ctrl.target.y),
            roundCamCoord(ctrl.target.z)
          ];
          updateCamera(
            { preset: "custom", position: nextPos, target: nextTarget },
            { applyToViewport: false, markDirty: true }
          );
        }}
      />

      {/* Dynamic Studio Lighting */}
      {ambient.enabled && <ambientLight color={ambient.color} intensity={ambient.intensity} />}
      {hemisphere.enabled && (
        <hemisphereLight
          args={[hemisphere.skyColor, hemisphere.groundColor, hemisphere.intensity]}
        />
      )}

      {keyLight.enabled && keyLight.type === "directional" && (
        <directionalLight
          position={keyLight.position}
          color={keyLight.color}
          intensity={keyLight.intensity}
          castShadow={keyLight.castShadow}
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
      )}

      {keyLight.enabled && keyLight.type === "point" && (
        <pointLight
          position={keyLight.position}
          color={keyLight.color}
          intensity={keyLight.intensity * 18}
          distance={45}
          decay={2}
          castShadow={keyLight.castShadow}
          shadow-bias={-0.0004}
        />
      )}

      {keyLight.enabled && keyLight.type === "spot" && (
        <spotLight
          position={keyLight.position}
          color={keyLight.color}
          intensity={keyLight.intensity * 26}
          angle={0.62}
          penumbra={0.45}
          distance={50}
          decay={2}
          castShadow={keyLight.castShadow}
          shadow-bias={-0.0004}
        />
      )}

      {fillLight.enabled && (
        <directionalLight
          position={fillLight.position}
          color={fillLight.color}
          intensity={fillLight.intensity}
        />
      )}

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
        <meshStandardMaterial color={environment.groundColor} roughness={0.92} metalness={0.05} />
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
