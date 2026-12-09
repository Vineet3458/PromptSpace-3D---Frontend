import type { PrimitiveKind, PrimitiveSpec } from "./primitives";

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

/** Renders a list of primitive objects uniformly with shadow casting and receiving. */
export function ScenePrimitives({ primitives }: { primitives: PrimitiveSpec[] }) {
  return (
    <group name="starter-primitives">
      {primitives.map((item) => (
        <mesh
          key={item.id}
          name={item.name}
          position={item.position}
          rotation={item.rotation}
          castShadow
          receiveShadow
        >
          <PrimitiveGeometry kind={item.kind} />
          <meshStandardMaterial
            color={item.color}
            roughness={item.roughness}
            metalness={item.metalness}
          />
        </mesh>
      ))}
    </group>
  );
}
