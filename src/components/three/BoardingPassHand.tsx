"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { useCanvasTexture } from "@/lib/canvasTexture";
import { useAppStore } from "@/stores/useAppStore";

const ink = "#1d2a3a";
const paper = "#f8efd9";
const passWidth = .252;
const passHeight = .123;

function GripPiece({ position, size, color, rotation = 0, order = 100 }: {
  position: [number, number, number]; size: [number, number, number];
  color: string; rotation?: number; order?: number;
}) {
  const [width, height, depth] = size;
  const geometry = useMemo(() => new RoundedBoxGeometry(width, height, depth, 2, Math.min(width, height, depth) * .28), [width, height, depth]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} position={position} rotation={[0, 0, rotation]} renderOrder={order} frustumCulled={false}>
    <meshLambertMaterial color={color} transparent depthTest={false} depthWrite={false} />
  </mesh>;
}

/** A small camera-space prop. The DOM tutorial carries the same instructions. */
export default function BoardingPassHand() {
  const model = useRef<THREE.Group>(null!);
  const ticket = useCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, w, 52);
    ctx.fillStyle = paper;
    ctx.font = "700 23px system-ui";
    ctx.fillText("BOARDING PASS", 22, 35);
    ctx.textAlign = "right";
    ctx.fillText("HJ 001", w - 20, 35);
    ctx.textAlign = "left";
    ctx.fillStyle = ink;
    ctx.font = "700 22px system-ui";
    ctx.fillText("SEAT", 22, 91);
    ctx.font = "800 106px system-ui";
    ctx.fillText("2A", 15, 187);
    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = "#af9875";
    ctx.beginPath(); ctx.moveTo(169, 73); ctx.lineTo(169, 205); ctx.stroke();
    ctx.font = "700 25px system-ui";
    ctx.fillText("RIGHT SIDE", 190, 109);
    ctx.font = "600 22px system-ui";
    ctx.fillText("Forward lounge", 190, 143);
    for (let i = 0; i < 19; i++) ctx.fillRect(190 + i * 6, 173, i % 3 === 0 ? 3.5 : 1.5, 22);
  }, 480, 234, []);
  useEffect(() => () => ticket.dispose(), [ticket]);

  const offset = useRef(new THREE.Vector3());
  useFrame(({ camera, clock, size }) => {
    const state = useAppStore.getState();
    const group = model.current;
    group.visible = state.departure === "find-seat" &&
      !state.openPanel && !state.mapOpen && !state.helpOpen && !state.settingsOpen;
    if (!group.visible) return;
    const lens = camera as THREE.PerspectiveCamera;
    const distance = .68;
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(lens.fov / 2)) * distance;
    const halfWidth = halfHeight * lens.aspect;
    const compact = size.width <= 740;
    const lift = size.height <= 600 ? size.height * .40 : compact ? Math.min(255, size.height * .35) : size.height * .17;
    const ticketWidth = Math.min(compact ? 182 : 255, size.width * .43, size.height * .34);
    const scale = ticketWidth * 2 * halfWidth / (size.width * passWidth);
    const sway = state.reducedMotion ? 0 : Math.sin(clock.elapsedTime * 2.4) * .002;
    const inset = Math.max(22, size.width * .055);
    offset.current.set(
      halfWidth * (1 - (ticketWidth + inset * 2) / size.width),
      halfHeight * (lift * 2 / size.height - 1) + sway,
      -distance
    );
    group.position.copy(offset.current.applyQuaternion(camera.quaternion).add(camera.position));
    group.quaternion.copy(camera.quaternion);
    group.scale.setScalar(scale);
  });

  return <group ref={model} visible={false}>
    <group rotation={[.14, -.11, .07]}>
      <GripPiece position={[.166,-.206,-.037]} size={[.087,.31,.061]} rotation={.41} color="#26384d" />
      <GripPiece position={[.113,-.090,-.032]} size={[.087,.035,.065]} rotation={.22} color="#657d93" order={101} />
      <GripPiece position={[.107,-.059,-.024]} size={[.061,.082,.043]} rotation={.24} color="#ad7556" order={102} />
      <GripPiece position={[.116,-.020,-.015]} size={[.041,.056,.030]} rotation={.42} color="#be8b68" order={102} />
      <GripPiece position={[0,0,.002]} size={[passWidth,passHeight,.007]} color="#c8b899" order={103} />
      <mesh position={[0,0,.006]} renderOrder={104} frustumCulled={false}>
        <planeGeometry args={[passWidth-.003,passHeight-.003]} />
        <meshBasicMaterial map={ticket} toneMapped={false} transparent depthTest={false} depthWrite={false} />
      </mesh>
      <GripPiece position={[.115,-.040,.013]} size={[.023,.047,.028]} rotation={.47} color="#c49371" order={105} />
    </group>
  </group>;
}
