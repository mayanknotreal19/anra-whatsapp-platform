"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const bubbles = [
  { position: [-2.45, 1.3, 0] as const, color: "#25d366", scale: 0.82, phase: 0 },
  { position: [1.9, 1.45, -1] as const, color: "#f1fff6", scale: 0.62, phase: 1.5 },
  { position: [2.55, -1.35, 0] as const, color: "#25d366", scale: 0.68, phase: 3 },
  { position: [-2.15, -1.65, -1.4] as const, color: "#f1fff6", scale: 0.48, phase: 4.2 },
];

function makeBubble() {
  const shape = new THREE.Shape();
  const w = 1.8, h = 1.05, r = 0.25;
  shape.moveTo(-w / 2 + r, -h / 2);
  shape.lineTo(w / 2 - r, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r);
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r);
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 6 });
  geometry.center();
  return geometry;
}

function World() {
  const group = useRef<THREE.Group>(null);
  const particles = useRef<THREE.InstancedMesh>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const geometry = useMemo(() => makeBubble(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const points = useMemo(() => Array.from({ length: 84 }, (_, i) => ({
    x: Math.sin(i * 78.23) * 4.6,
    y: Math.cos(i * 23.45) * 3.1,
    z: Math.sin(i * 38.1) * 2.3 - 1,
    speed: 0.09 + (i % 5) * 0.018,
    size: 0.025 + (i % 4) * 0.008,
  })), []);

  useEffect(() => {
    const move = (event: PointerEvent) => {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -(event.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); geometry.dispose(); };
  }, [geometry]);

  useFrame(({ clock }, delta) => {
    const time = clock.elapsedTime;
    if (group.current) {
      group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, pointer.current.x * 0.16, 2, delta);
      group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, -pointer.current.y * 0.1, 2, delta);
      group.current.children.forEach((child, i) => {
        const bubble = bubbles[i];
        if (!bubble) return;
        child.position.y = bubble.position[1] + Math.sin(time * 0.55 + bubble.phase) * 0.13;
        child.position.x = bubble.position[0] + pointer.current.x * (i % 2 ? -0.15 : 0.15);
        child.rotation.z = Math.sin(time * 0.4 + bubble.phase) * 0.09;
      });
    }
    if (particles.current) {
      points.forEach((p, i) => {
        const y = ((p.y + time * p.speed + 3.2) % 6.4) - 3.2;
        const dx = p.x - pointer.current.x * 4;
        const dy = y - pointer.current.y * 3;
        const ripple = Math.max(0, 1 - Math.hypot(dx, dy) / 1.3);
        dummy.position.set(p.x + dx * ripple * 0.16, y + dy * ripple * 0.16, p.z);
        dummy.scale.setScalar(p.size * (1 + ripple));
        dummy.updateMatrix();
        particles.current!.setMatrixAt(i, dummy.matrix);
      });
      particles.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <ambientLight intensity={1.3} />
      <directionalLight position={[2, 4, 7]} intensity={3} color="#d8ffe9" />
      <pointLight position={[-4, 0, 3]} intensity={22} color="#25d366" distance={10} />
      <group ref={group}>
        {bubbles.map((bubble, i) => (
          <group key={i} position={bubble.position} scale={bubble.scale}>
            <mesh geometry={geometry}><meshStandardMaterial color={bubble.color} roughness={0.24} metalness={0.18} /></mesh>
            {[0, 1, 2].map((line) => (
              <mesh key={line} position={[-0.12 - line * 0.09, 0.22 - line * 0.22, 0.16]} scale={[line === 2 ? 0.55 : 0.9, 0.055, 0.025]}>
                <sphereGeometry args={[0.5, 12, 8]} /><meshBasicMaterial color={i % 2 ? "#075e54" : "#effff5"} transparent opacity={0.74} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      <mesh position={[3.3, 0.1, -2]}><sphereGeometry args={[0.42, 24, 24]} /><meshStandardMaterial color="#25d366" emissive="#0b8c5e" emissiveIntensity={0.6} roughness={0.2} /></mesh>
      <mesh position={[-3.5, -0.4, -2.4]}><sphereGeometry args={[0.23, 24, 24]} /><meshStandardMaterial color="#30bb9a" emissive="#075e54" emissiveIntensity={0.8} roughness={0.2} /></mesh>
      <instancedMesh ref={particles} args={[undefined, undefined, points.length]}><sphereGeometry args={[1, 6, 6]} /><meshBasicMaterial color="#9cfbc3" transparent opacity={0.72} /></instancedMesh>
    </>
  );
}

export default function LivingScene({ active }: { active: boolean }) {
  return <Canvas dpr={[1, 1.5]} frameloop={active ? "always" : "never"} camera={{ position: [0, 0, 7], fov: 48 }} gl={{ antialias: false, powerPreference: "low-power", alpha: true }} aria-hidden="true"><World /></Canvas>;
}
