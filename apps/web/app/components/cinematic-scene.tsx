"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

function bubbleGeometry() {
  const shape = new THREE.Shape();
  const w = 1.08, h = .65, r = .2;
  shape.moveTo(-w / 2 + r, -h / 2); shape.lineTo(w / 2 - r, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); shape.lineTo(w / 2, h / 2 - r);
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); shape.lineTo(-w / 2 + r, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); shape.lineTo(-w / 2, -h / 2 + r);
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: .18, bevelEnabled: true, bevelSize: .09, bevelThickness: .07, bevelSegments: 3, curveSegments: 7 });
  geometry.center();
  return geometry;
}

function Sculpture() {
  const group = useRef<THREE.Group>(null);
  const particles = useRef<THREE.InstancedMesh>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const scroll = useRef(0);
  const elapsed = useRef(0);
  const bubble = useMemo(() => bubbleGeometry(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const specks = useMemo(() => Array.from({ length: 80 }, (_, i) => ({ x: Math.sin(i * 13.7) * 4.3, y: Math.cos(i * 22.1) * 3, z: Math.sin(i * 49.3) * 2.2 - 1.5, size: .014 + (i % 5) * .006, speed: .06 + i % 5 * .018 })), []);
  useEffect(() => {
    const move = (event: PointerEvent) => { pointer.current.x = event.clientX / window.innerWidth * 2 - 1; pointer.current.y = event.clientY / window.innerHeight * 2 - 1; };
    const onScroll = () => { scroll.current = Math.min(window.scrollY / Math.max(window.innerHeight * 2, 1), 1); };
    window.addEventListener("pointermove", move, { passive: true }); window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("scroll", onScroll); bubble.dispose(); };
  }, [bubble]);
  useFrame((_state, delta) => {
    elapsed.current += Math.min(delta, .05);
    const t = elapsed.current;
    if (group.current) {
      group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, pointer.current.x * .35 + scroll.current * 1.6 + t * .07, 2, delta);
      group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, pointer.current.y * .18 + .12, 2, delta);
      group.current.position.y = Math.sin(t * .55) * .12;
    }
    if (particles.current) {
      specks.forEach((point, index) => {
        dummy.position.set(point.x, ((point.y + t * point.speed + 3) % 6) - 3, point.z);
        dummy.scale.setScalar(point.size); dummy.updateMatrix(); particles.current!.setMatrixAt(index, dummy.matrix);
      });
      particles.current.instanceMatrix.needsUpdate = true;
    }
  });
  return <>
    <ambientLight intensity={1.3} /><directionalLight position={[3, 5, 6]} intensity={3} color="#c8ffdf" /><pointLight position={[-4, -2, 3]} intensity={45} color="#25d366" />
    <group ref={group}>{Array.from({ length: 18 }, (_, i) => {
      const angle = i * .82; const y = (i - 8.5) * .22; const radius = .7 + .22 * Math.cos(y * 2);
      return <mesh key={i} geometry={bubble} position={[Math.cos(angle) * radius, y, Math.sin(angle) * radius]} rotation={[.15 * Math.sin(angle), -angle, -.4 + Math.sin(angle) * .25]} scale={.72 + (i % 3) * .09}>
        <meshPhysicalMaterial color={i % 4 === 0 ? "#7df6ac" : i % 3 === 0 ? "#075e54" : "#25d366"} metalness={.48} roughness={.24} clearcoat={1} clearcoatRoughness={.17} />
      </mesh>;
    })}</group>
    <instancedMesh ref={particles} args={[undefined, undefined, specks.length]}><sphereGeometry args={[1, 6, 6]} /><meshBasicMaterial color="#94ffc0" transparent opacity={.65} /></instancedMesh>
  </>;
}

export default function CinematicScene({ active }: { active: boolean }) {
  return <Canvas dpr={[1, 1.5]} frameloop={active ? "always" : "never"} camera={{ position: [0, 0, 6], fov: 42 }} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}><Sculpture /></Canvas>;
}
