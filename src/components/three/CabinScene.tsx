"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { WalkingMotion } from "@/lib/walkingMotion";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { useFrame, useThree } from "@react-three/fiber";
import { useCursor, useTexture } from "@react-three/drei";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import StaticTrim from "./StaticTrim";
import { ClubSeats } from "./LuxurySeats";
import CabinFurnishings from "./CabinFurnishings";
import BoardingPassHand from "./BoardingPassHand";
import { SEAT_2A, useAppStore, inputBlocked } from "@/stores/useAppStore";
import { sections, getSection } from "@/data/sections";
import { cabinExhibits, getCabinExhibit, projectExhibits, roleExhibits, EXHIBIT_WALL_Z } from "@/data/cabinExhibits";
import CabinDisplayWall, { cabinLookGesture } from "./CabinDisplayWall";
import { skillGroups } from "@/data/skills";
import { useCanvasTexture, drawZoneSign } from "@/lib/canvasTexture";
import {
  drawSystemsPanel, drawComms,
} from "@/lib/cockpitDisplays";
import { touchMove, touchJump, resetTouchMove } from "@/lib/touchControls";
import { blocksCabinPosition, CABIN_DIVIDER_X, LOUNGE_SEAT_ROWS } from "@/lib/cabinCollision";
import { getCabinPose, recordCabinPose } from "@/lib/cabinSession";
import type { PerfProfile } from "@/lib/device";

// Fuselage runs along X, from the forward bulkhead at -26 to the rear at +22.

if (typeof window !== "undefined") useTexture.preload("/textures/cabin/walnut.jpg");
const EYE_Y = 0.55;

/* palette */
const WALL = "#74858d";
const WALL_SHADE = "#293b45";
const TRIM = "#b2a58e";
const WOOD = "#463228";
const CARPET = "#677e82";
const SEAT_BODY = "#b9a58b";
const BRASS = "#b78c59";
const INK = "#14161a";

const CABIN_ENTRANCES = [
  { x: 1.6, zone: "Research", tagline: "Materials lab", accent: "#538b8c" },
  { x: 7.4, zone: "Experience", tagline: "Briefing room", accent: "#9e7955" },
  { x: 13.2, zone: "Skills", tagline: "Systems bay", accent: "#548697" },
  { x: 17.8, zone: "Contact", tagline: "Aft lounge", accent: "#9c7657" },
] as const;

function SoftBox({args,radius=.07}:{args:[number,number,number];radius?:number}) {
  const geometry=useMemo(()=>new RoundedBoxGeometry(args[0],args[1],args[2],2,Math.min(radius,Math.min(...args)*.4)),[args[0],args[1],args[2],radius]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <primitive object={geometry} attach="geometry"/>;
}

function ClubTables() {
  return <group>
    {[-1.75,1.75].map(z=><group key={z} position={[-17.4,0,z]}>
      <mesh position={[0,-.28,0]}><SoftBox args={[1.06,.07,.8]}/><meshLambertMaterial color={WOOD}/></mesh>
      <mesh position={[0,-.33,0]}><SoftBox args={[1,.035,.75]}/><meshLambertMaterial color={BRASS}/></mesh>
      <mesh position={[0,-.66,0]}><cylinderGeometry args={[.07,.12,.63,10]}/><meshLambertMaterial color="#8b7963"/></mesh>
      <mesh position={[.25,-.18,0]}><cylinderGeometry args={[.065,.055,.14,12]}/><meshLambertMaterial color="#eee2cc"/></mesh>
    </group>)}
  </group>;
}

/* ───────────────────────────── textures ───────────────────────────── */

function useCarpetTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext("2d")!;
    // The full-width runner is baked with a herringbone weave, selvedge and light
    // from the side windows. There are no overlapping floor planes or line meshes.
    ctx.fillStyle = CARPET;
    ctx.fillRect(0,0,256,512);
    ctx.fillStyle="#b2a594";ctx.fillRect(0,159,256,194);
    for (let row=0;row<512;row+=8) {
      for(let x=-12;x<256;x+=12.8){
        ctx.strokeStyle = row%16 ? "#f5efe420" : "#38291a14";
        ctx.lineWidth=1.4;
        ctx.beginPath();ctx.moveTo(x,row);ctx.lineTo(x+6.4,row+4);ctx.lineTo(x,row+8);ctx.stroke();
      }
    }
    for (const edge of [0,512]) {
      ctx.save();ctx.translate(0,edge);ctx.scale(1,edge?-1:1);
      ctx.fillStyle="#3d535b";ctx.fillRect(0,155,256,12);
      ctx.fillStyle="#f9dba2";ctx.fillRect(0,160,256,2);
      ctx.fillStyle="#706655";ctx.fillRect(0,171,256,1.3);
      const shade = ctx.createLinearGradient(0,0,0,140);
      shade.addColorStop(0,"#211d2385");shade.addColorStop(1,"#32272300");
      ctx.fillStyle=shade;ctx.fillRect(0,0,256,140);
      const light = ctx.createRadialGradient(128,167,0,128,167,127);
      light.addColorStop(0,"rgba(255,240,203,.24)");light.addColorStop(1,"rgba(255,245,224,0)");
      ctx.fillStyle=light;ctx.fillRect(0,0,256,295);
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(15,1);
    tex.anisotropy = 4;
    return tex;
  }, []);
}

/**
 * The view out of the window: dawn sky with clouds that actually drift past.
 * One shared texture scrolled by UV offset — every window in the cabin uses
 * it, so the whole effect costs a single texture and no extra draw calls, and
 * it does more for "you are airborne" than any amount of extra geometry.
 */
function useWindowSkyTexture() {
  const time = useAppStore(s=>s.timeOfDay);
  const parked = useAppStore(s => s.departure === "find-seat" || s.departure === "belted");
  const texture = useMemo(() => {
    // Match the window's tall aspect ratio so clouds stay cloud-shaped.
    const W = 1024;
    const H = 384;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d")!;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    const colors=time==="midnight"?["#010208","#0b1428","#1c2d47","#11192c"]:time==="evening"?["#34496a","#ac8491","#d6a07a","#4c5267"]:["#4481ac","#a9c7dc","#e5e6dd","#899dad"];
    g.addColorStop(0, colors[0]);
    g.addColorStop(0.42, colors[1]);
    g.addColorStop(0.53, colors[2]);
    g.addColorStop(0.61, colors[3]);
    g.addColorStop(1, colors[3]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    if (parked) {
      ctx.fillStyle = time === "morning" ? "#77828d" : "#293341";
      ctx.fillRect(0, 205, W, H - 205);
      ctx.fillStyle = time === "morning" ? "#526579" : "#182334";
      ctx.fillRect(40, 187, 305, 18);
      ctx.fillRect(591, 186, 165, 19);
      ctx.fillRect(688, 157, 8, 33); ctx.fillRect(683, 152, 18, 8);
      // Terminal glazing and concrete joints remain visible from the window seats.
      const daylight = time === "morning";
      for (const [x, width] of [[40,305],[591,165]]) {
        ctx.fillStyle = daylight ? "#ccd6dc" : "#73757e";
        ctx.fillRect(x-1,185,width+2,2);
        for (let n=0; n<width-6; n+=7) {
          ctx.fillStyle = daylight ? (n%4===0 ? "#829caf" : "#94afbf") : (n%4===0 ? "#ffcf8e" : "#374456");
          ctx.fillRect(x+n+1,189,6,7);
          ctx.fillStyle = daylight ? "#303e4c" : "#0e192a";
          ctx.fillRect(x+n+1,198,6,6);
        }
      }
      ctx.fillStyle = daylight ? "#aebec9" : "#dcc69a";
      ctx.fillRect(683,153,18,3);
      ctx.fillStyle = daylight ? "#d3bd77" : "#776c54";
      ctx.fillRect(0,229,W,2);
      ctx.fillStyle = "#ffd18e";
      for (let i = 8; i < W; i += 23) ctx.fillRect(i, 204, 3, 2);
      ctx.fillStyle = "#a2bedf";
      for (let i = 4; i < W; i += 19) ctx.fillRect(i, 209 + (i % 11), 3, 2);
    }
    // wrap-around cloud puffs so the scroll never shows a seam
    let s = 4211;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; !parked && i < 32; i++) {
      const x = rnd() * W;
      const y = H * (0.64 + rnd() * 0.30);
      const r = 18 + rnd() * 42;
      const a = time==="midnight"?0.015:0.24 + rnd() * 0.34;
      for (const ox of [-W, 0, W]) {
        const rg = ctx.createRadialGradient(x + ox, y, 0, x + ox, y, r);
        rg.addColorStop(0, `rgba(255,255,255,${a})`);
        rg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(x + ox, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if(!parked && time==="midnight") {
      ctx.fillStyle="#8c9caf";
      for(let i=0;i<24;i++)ctx.fillRect(rnd()*W,rnd()*H*.6,1,1);
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }, [time, parked]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return texture;
}

/** A continuous, contoured liner with baked cove light and window spill.
 * The colour gradients are evaluated once when the lighting preset changes. */
function CabinLiner({ night, evening }: { night: boolean; evening: boolean }) {
  const geometry = useMemo(() => {
    const profile: [number,number,string][] = [
      [.07,2.81,"#645c57"], [.18,2.82,"#948478"], [.33,2.80,"#cbb9a1"],
      [.66,2.79,"#d9cdbb"], [1.02,2.70,"#d5cabc"], [1.25,2.59,"#c9bdb0"],
      [1.53,2.40,"#d1bfa5"], [1.69,2.26,"#f6d49f"], [1.8,2.13,"#ffe7bd"],
      [1.848,2.065,"#ffedce"], [1.88,2.015,"#8e7662"], [1.99,1.88,"#665e57"],
      [2.13,1.68,"#8e8b83"], [2.22,1.46,"#c5bca9"], [2.28,1.25,"#e0d6bc"],
      [2.31,1.1,"#ffe5b4"], [2.32,1.04,"#fbddb0"], [2.34,1.0,"#69533c"],
      [2.39,.96,"#384351"], [2.42,.86,"#526375"], [2.45,.7,"#344354"], [2.49,.4,"#233040"], [2.5,0,"#1c2937"]
    ];
    const positions: number[] = [], colors: number[] = [], indices: number[] = [];
    const count = profile.length;
    const highlight = new THREE.Color(evening ? "#ffa970" : "#cde8ff");
    const shade = new THREE.Color();
    for (const side of [-1, 1]) {
      const base = positions.length/3;
      for (let i=0; i<=240; i++) {
        const x = -26 + i*.2;
        const windowLight = Math.pow(.5 + .5*Math.cos((x+19)*Math.PI/ .8), 2);
        const bay = Math.abs(Math.cos((x+19)*Math.PI/1.6));
        for (const [j,[y,z,finish]] of profile.entries()) {
          positions.push(x, y, side*z);
          shade.set(finish);
          const cove = j === 8 || j === 9 || j === 15 || j === 16;
          const level = night ? .27 : evening ? .63 : .81;
          shade.multiplyScalar(cove ? (night ? .51 : 1) : level * (.86 + .14*bay));
          if (j < 7) shade.lerp(highlight, windowLight * (night ? .016 : .145));
          if (j > 17) shade.multiplyScalar(1.2 + .32 * Math.cos(x*3));
          if (bay < .01 && j < 8) shade.multiplyScalar(.86);
          colors.push(shade.r,shade.g,shade.b);
          if (i && j) {
            const p = base + i*count + j;
            indices.push(p-count-1,p-count,p,p-count-1,p,p-1);
          }
        }
      }
    }
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.Float32BufferAttribute(positions,3));
    result.setAttribute("color", new THREE.Float32BufferAttribute(colors,3));
    result.setIndex(indices);
    return result;
  }, [night, evening]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh renderOrder={8} geometry={geometry}><meshBasicMaterial vertexColors side={THREE.DoubleSide} toneMapped={false}/></mesh>;
}

/** A real cabin window silhouette, shared by every instanced window. */
function roundedWindow(width: number, height: number, radius: number) {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  s.moveTo(x + radius, y);
  s.lineTo(x + width - radius, y);
  s.quadraticCurveTo(x + width, y, x + width, y + radius);
  s.lineTo(x + width, y + height - radius);
  s.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  s.lineTo(x + radius, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - radius);
  s.lineTo(x, y + radius);
  s.quadraticCurveTo(x, y, x + radius, y);
  const geometry = new THREE.ShapeGeometry(s, 4);
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) + width / 2) / width, (uv.getY(i) + height / 2) / height);
  }
  uv.needsUpdate = true;
  return geometry;
}

/* ───────────────────────────── shell ───────────────────────────── */

/** An annular moulding with a shallow return from the cabin wall to the glass. */
function windowTrim(width: number, height: number, innerWidth: number, innerHeight: number, depth: number) {
  const xyz: number[] = [], indices: number[] = [];
  for (let i = 0; i <= 40; i++) {
    const angle = i * Math.PI / 20;
    const x = Math.sign(Math.cos(angle)) * Math.pow(Math.abs(Math.cos(angle)), .76);
    const y = Math.sign(Math.sin(angle)) * Math.pow(Math.abs(Math.sin(angle)), .76);
    xyz.push(x*width/2, y*height/2, 0, x*innerWidth/2, y*innerHeight/2, -depth);
    if (i) { const j=i*2; indices.push(j-2,j,j-1,j-1,j,j+1); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(xyz,3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

function CabinShell() {
  const time=useAppStore(s=>s.timeOfDay);
  const night=time==="midnight", evening=time==="evening";
  const carpet = useCarpetTexture();
  useEffect(()=>()=>carpet.dispose(),[carpet]);
  const veneer = useTexture("/textures/cabin/walnut.jpg");
  const wall = useMemo(()=>{const t=veneer.clone();t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(18,1);t.colorSpace=THREE.SRGBColorSpace;return t;},[veneer]);
  useEffect(()=>()=>wall.dispose(),[wall]);
  const windowSky = useWindowSkyTexture();
  const clouds = useTexture("/textures/sky/cloud-mask.png");
  const inAir = useAppStore(s=>s.departure==="unbuckle" || s.departure==="cruise");
  const panorama = useMemo(() => ({
    clouds: { value: clouds },
    airborne: { value: inAir ? 1 : 0 },
    panorama: { value: windowSky },
    drift: { value: 0 },
  }), [windowSky,clouds,inAir]);
  const glassGeometry = useMemo(() => roundedWindow(.60, .84, .226), []);
  const revealGeometry = useMemo(() => windowTrim(.76,.99,.57,.80,.104), []);
  const bezelGeometry = useMemo(() => {
    // Several concentric profiles share the same instanced draw. Shade the lip
    // and rubber seal separately to avoid a single flat extruded ring.
    const surfaces = [
      [1.2,1.44,-.40,"#b3a99e"], [.96,1.20,-.035,"#e0d5c8"],
      [.9,1.14,0,"#faf0dc"], [.83,1.065,.006,"#e6dfd3"],
      [.775,1.01,-.008,"#c1b5a2"], [.76,.99,-.016,"#817b70"],
    ] as const;
    const rings = surfaces.slice(1).map(([w,h,z,color],i)=>{
      const [outerW,outerH,outerZ,outerColor] = surfaces[i];
      const geo=windowTrim(outerW,outerH,w,h,outerZ-z).translate(0,0,outerZ);
      const colors=[new THREE.Color(outerColor),new THREE.Color(color)];
      const rgb=new Float32Array(geo.attributes.position.count*3);
      for(let j=0;j<rgb.length/3;j++) colors[j%2].toArray(rgb,j*3);
      geo.setAttribute("color",new THREE.BufferAttribute(rgb,3));
      return geo;
    });
    const frame=mergeGeometries(rings);
    rings.forEach(geo=>geo.dispose());
    return frame;
  }, []);
  useEffect(()=>()=>{ glassGeometry.dispose(); revealGeometry.dispose(); bezelGeometry.dispose(); },[glassGeometry,revealGeometry,bezelGeometry]);

  // clouds slide past the windows
  useFrame((_, dt) => {
    if (inAir && !useAppStore.getState().reducedMotion)
      panorama.drift.value = (panorama.drift.value + dt * .0028) % 1;
  });

  // windows: one instanced mesh for the glass, one for the surrounds
  const glass = useRef<THREE.InstancedMesh>(null!);
  const reveal = useRef<THREE.InstancedMesh>(null!);
  const bezel = useRef<THREE.InstancedMesh>(null!);
  const slots = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = -19; x <= 20; x += 1.6) for (const side of [-1, 1]) {
      const exhibitWall = cabinExhibits.some(item => item.side === side && Math.abs(x - item.x) < item.width/2 + .52);
      const systemsWall = x > 12.8 && x < 18.6;
      if (!exhibitWall && !systemsWall) out.push([x, side]);
    }
    return out;
  }, []);

  useLayoutEffect(() => {
    const d = new THREE.Object3D();
    slots.forEach(([x, s], i) => {
      d.position.set(x, .62, s * 2.548);
      d.rotation.set(-s*.20, s === 1 ? Math.PI : 0, 0);
      d.updateMatrix();
      bezel.current.setMatrixAt(i, d.matrix);
      // Offset along the tilted window normal so the layers meet at every viewing angle.
      d.translateZ(-.015);
      d.updateMatrix();
      reveal.current.setMatrixAt(i, d.matrix);
      d.translateZ(-.103);
      d.updateMatrix();
      glass.current.setMatrixAt(i, d.matrix);
    });
    glass.current.instanceMatrix.needsUpdate = true;
    reveal.current.instanceMatrix.needsUpdate = true;
    bezel.current.instanceMatrix.needsUpdate = true;
  }, [slots]);

  // Each window has three layers. Keep their complete transforms on the CPU
  // and submit only the group visible from this frame's camera. No distance cutoff.
  const windows = useMemo(() => ({
    bounds: slots.map(([x,side]) => new THREE.Sphere(new THREE.Vector3(x,.62,side*2.55),1.14)),
    visible: new Int16Array(slots.length).fill(-1),
    layers: [bezel, reveal, glass].map(ref => ({ ref, all: new Float32Array(slots.length * 16) })),
    previous: new THREE.Matrix4(), projection: new THREE.Matrix4(), frustum: new THREE.Frustum(),
  }), [slots]);
  useLayoutEffect(() => {
    for (const {ref,all} of windows.layers) all.set(ref.current.instanceMatrix.array);
    windows.visible.fill(-1);
    windows.previous.identity();
  },[windows]);
  useFrame(({camera}) => {
    camera.updateMatrixWorld();
    const {frustum,projection,visible,bounds,layers} = windows;
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if (windows.previous.equals(projection)) return;
    windows.previous.copy(projection);
    frustum.setFromProjectionMatrix(projection);
    let count=0, changed=false;
    for(let i=0;i<bounds.length;i++){
      if(!frustum.intersectsSphere(bounds[i])) continue;
      if (visible[count] !== i) {
        visible[count]=i;
        changed=true;
        for (const {ref,all} of layers) {
          const dest=ref.current.instanceMatrix.array;
          for(let j=0;j<16;j++) dest[count*16+j]=all[i*16+j];
        }
      }
      count++;
    }
    for(const {ref} of layers) {
      ref.current.count=count;
      if(changed) ref.current.instanceMatrix.needsUpdate=true;
    }
  });

  // recessed ceiling downlights
  const spots = useRef<THREE.InstancedMesh>(null!);
  const spotXs = useMemo(() => {
    const xs: number[] = [];
    for (let x = -22.5; x <= 20.5; x += 2.1) xs.push(x);
    return xs;
  }, []);
  useLayoutEffect(() => {
    const d = new THREE.Object3D();
    spotXs.forEach((x, i) => {
      // Ceiling panel ends at y=2.47. A visible gap prevents z-fighting.
      d.position.set(x, 2.435, 0);
      d.rotation.set(Math.PI / 2, 0, 0);
      d.updateMatrix();
      spots.current.setMatrixAt(i, d.matrix);
    });
    spots.current.instanceMatrix.needsUpdate = true;
  }, [spotXs]);

  return (
    <group>
      <CabinLiner night={night} evening={evening} />
      {/* fuselage tube */}
      <mesh renderOrder={10} position={[-2,0,0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[3.02, 3.02, 48, 48, 1, true]} />
        <meshLambertMaterial color="#888983" side={THREE.BackSide} />
      </mesh>

      <StaticTrim>
      {/* bulkheads */}
      {([[-26, Math.PI / 2], [22, -Math.PI / 2]] as const).map(([x, ry]) => (
        <group key={x} position={[x, 0, 0]} rotation={[0, ry, 0]}>
          <mesh>
            <circleGeometry args={[2.95, 28]} />
            <meshLambertMaterial color={WALL_SHADE} />
          </mesh>
          <mesh position={[0, 0.12, 0.035]}>
            <boxGeometry args={[1.78, 2.35, 0.05]} />
            <meshLambertMaterial color={TRIM} />
          </mesh>
          <mesh position={[0, 0.12, 0.075]}>
            <boxGeometry args={[1.59, 2.16, 0.035]} />
            <meshLambertMaterial color={WALL} />
          </mesh>
          <mesh position={[-0.56, 0.12, 0.105]}>
            <boxGeometry args={[0.08, 0.32, 0.03]} />
            <meshLambertMaterial color={SEAT_BODY} />
          </mesh>
          <mesh position={[0, 1.38, 0.08]}>
            <boxGeometry args={[1.36, 0.16, 0.05]} />
            <meshBasicMaterial color="#c4dcd0" toneMapped={false} />
          </mesh>
        </group>
      ))}

      </StaticTrim>
      {/* Floor pan + carpet runner. The carpet MUST sit clear of the pan's top
          face — coincident surfaces z-fight and the floor tears into flickering
          stripes as the camera moves. 8mm of separation is invisible and safe. */}
      <mesh renderOrder={9} position={[-2, -1.06, 0]}>
        <boxGeometry args={[48, 0.12, 5.6]} />
        <meshLambertMaterial color="#41555c" />
      </mesh>
      <mesh position={[-2, -0.992, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[48, 5.45]} />
        <meshLambertMaterial map={carpet} />
      </mesh>

      <StaticTrim key={time}>
      {/* sidewall panels + dado rail + wood accent */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[-2, -0.42, s * 2.72]}>
            <boxGeometry args={[48, 1.1, 0.06]} />
            <meshLambertMaterial map={wall} color="#ffe0b8" />
          </mesh>
          <mesh position={[-2, 0.16, s * 2.74]}>
            <boxGeometry args={[48, 0.09, 0.05]} />
            <meshLambertMaterial color={BRASS} />
          </mesh>
          <mesh position={[-2, -0.95, s * 2.66]}>
            <boxGeometry args={[48, 0.05, 0.05]} />
            <meshLambertMaterial color={TRIM} />
          </mesh>
          <mesh position={[-2, -0.885, s * 2.65]}>
            <boxGeometry args={[45.8, 0.018, 0.022]} />
            <meshBasicMaterial color="#c6a775" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {[-1, 1].map(side => <group key={side}>
        <mesh position={[-2, 1.868, side*2.068]} rotation={[-side*.42,0,0]}>
          <boxGeometry args={[47.85,.041,.13]} />
          <meshLambertMaterial color="#4d4036" />
        </mesh>
        <mesh position={[-2,1.838,side*2.055]}>
          <boxGeometry args={[47.85,.014,.036]} />
          <meshBasicMaterial color={night ? "#d09a59" : "#fff0d8"} toneMapped={false} />
        </mesh>
        <mesh position={[-2,2.31,side*1.015]}>
          <boxGeometry args={[47.85,.02,.036]} />
          <meshBasicMaterial color="#ffefcd" toneMapped={false} />
        </mesh>
      </group>)}
      </StaticTrim>
      <instancedMesh ref={spots} args={[undefined, undefined, spotXs.length]} frustumCulled={false}>
        <circleGeometry args={[0.1, 10]} />
        <meshBasicMaterial color="#fff0d8" side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>

      {/* windows — bright dawn outside */}
      <instancedMesh ref={bezel} args={[undefined, undefined, slots.length]} frustumCulled={false}>
        <primitive object={bezelGeometry} attach="geometry" />
        <meshLambertMaterial vertexColors side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={reveal} args={[undefined, undefined, slots.length]} frustumCulled={false}>
        <primitive object={revealGeometry} attach="geometry" />
        <meshLambertMaterial color="#8b989e" side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={glass} args={[undefined, undefined, slots.length]} frustumCulled={false}>
        <primitive object={glassGeometry} attach="geometry" />
        <shaderMaterial uniforms={panorama} toneMapped={false}
          vertexShader="varying vec3 world;varying vec2 glassPoint;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);world=p.xyz;glassPoint=position.xy;gl_Position=projectionMatrix*viewMatrix*p;}"
          fragmentShader={`uniform sampler2D panorama; uniform sampler2D clouds; uniform float airborne; uniform float drift;varying vec3 world;varying vec2 glassPoint;
            void main(){vec3 ray=normalize(world-cameraPosition);
              vec2 coord=vec2(atan(ray.x,ray.z)/6.28318+.5+drift+world.x*.003,clamp(.51-.145*airborne+ray.y*.72,.02,.97));
              gl_FragColor=texture2D(panorama,coord);
              if(airborne>.5) {
                vec2 uv=vec2(fract(coord.x*1.5+drift*2.),.35+coord.y*.72);
                float density=texture2D(clouds,uv).a;
                vec3 haze=texture2D(panorama,vec2(coord.x,.465)).rgb;
                gl_FragColor.rgb=mix(gl_FragColor.rgb,haze*1.19,density*.77);
              }
              float edge=smoothstep(.58,1.,length(glassPoint/vec2(.38,.52)));
              gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.075,.125,.17),.10+edge*.28);
              float reflection=1.-smoothstep(0.,.055,abs(glassPoint.x*.33+glassPoint.y-.25));
              gl_FragColor.rgb+=vec3(.17,.19,.19)*reflection*.18;
              #include <colorspace_fragment>
            }`} />
      </instancedMesh>


      {/* ── cabin lighting: three cheap, normal-independent sources ──
          Ambient does the heavy lifting because a BackSide fuselage tube has
          outward-facing normals, so any directional/hemisphere term lights the
          interior as if from outside and turns the walls muddy. Ambient is
          also the cheapest light there is — no per-fragment work at all. */}
      <ambientLight intensity={night?.92:evening?1.18:1.36} color={night?"#dcdfeb":"#e0e9ff"} />
      <hemisphereLight args={["#ffe3bf","#665953", night ? .55 : .84]} />
      <directionalLight position={[-6, 5, 16]} intensity={night?.28:evening?.6:.72} color={evening?"#fff0da":"#ffefd8"} />
      <directionalLight position={[6, 4, -16]} intensity={night?.15:.28} color={night?"#99afd3":"#c4d8e6"} />
    </group>
  );
}

function ZoneSign({ zone, tagline, accent, side }: { zone: string; tagline: string; accent: string; side?: -1 | 1 }) {
  const tex = useCanvasTexture((ctx, w, h) => drawZoneSign(ctx, w, h, { zone, tagline, accent }), 512, 128, [zone, tagline, accent]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <group>
      <mesh><SoftBox args={[.115,.32,1.26]} /><meshLambertMaterial color="#403a33" /></mesh>
      {(side ? [side] : [-1,1]).map(face => (
        <mesh key={face} rotation={[0, face * Math.PI / 2, 0]} position={[face * .06, 0, 0]}>
          <planeGeometry args={[1.13, .26]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function CabinWayfinding() {
  const shoulders = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-2.42,1.54);
    shape.quadraticCurveTo(-2.29,1.91,-1.75,2.26);
    shape.quadraticCurveTo(-1.31,2.54,-.73,2.54);
    shape.lineTo(.73,2.54);
    shape.quadraticCurveTo(1.31,2.54,1.75,2.26);
    shape.quadraticCurveTo(2.29,1.91,2.42,1.54);
    shape.quadraticCurveTo(2.17,1.62,1.64,1.94);
    shape.quadraticCurveTo(1.25,2.22,.71,2.23);
    shape.lineTo(-.71,2.23);
    shape.quadraticCurveTo(-1.25,2.22,-1.64,1.94);
    shape.quadraticCurveTo(-2.17,1.62,-2.42,1.54);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: .30, bevelEnabled: false, curveSegments: 8 }).translate(0,0,-.15);
  }, []);
  useEffect(() => () => shoulders.dispose(), [shoulders]);
  return <group>
    {CABIN_ENTRANCES.map(({ x, ...sign }) => <group key={x} position={[x,0,0]}>
      <mesh geometry={shoulders} rotation={[0,Math.PI/2,0]}>
        <meshLambertMaterial color="#a69884" />
      </mesh>
      <mesh position={[0,2.20,0]}><boxGeometry args={[.06,.12,.65]} /><meshLambertMaterial color="#403a33" /></mesh>
      <group position={[0,2.02,0]}><ZoneSign {...sign} /></group>
    </group>)}
  </group>;
}

/* ───────────────────────── instanced seating ───────────────────────── */

// Share the upholstered mesh across the forward lounge and briefing table.
const CLUB_SEATS = [
  ...LOUNGE_SEAT_ROWS.flatMap((x,i) => [-1.75,1.75].map(z => ({x,z,rotation:i%2===0?Math.PI:0}))),
  {x:9.37,z:1.68,rotation:Math.PI}, {x:11.83,z:1.68,rotation:0},
];

const BIN_BANKS = [[-17.95,4.7],[.05,2.34],[15.5,2.65]] as const;

function OverheadBins() {
  const seams = useRef<THREE.InstancedMesh>(null!);
  const seamPositions = useMemo(() => {
    const out: [number, number][] = [];
    for (const [bx, len] of BIN_BANKS) {
      for (let x = bx - len / 2 + 1.1; x < bx + len / 2; x += 1.1) {
        out.push([x, -1], [x, 1]);
      }
    }
    return out;
  }, []);
  useLayoutEffect(() => {
    const d = new THREE.Object3D();
    seamPositions.forEach(([x, s], i) => {
      d.position.set(x, 1.82, s * 2.12);
      d.rotation.set(s * -0.45, 0, 0);
      d.updateMatrix();
      seams.current.setMatrixAt(i, d.matrix);
    });
    seams.current.instanceMatrix.needsUpdate = true;
  }, [seamPositions]);
  return (
    <>
        {BIN_BANKS.map(([bx, len]) =>
        [-1, 1].map((s) => (
          <group key={`${bx}${s}`}>
            <mesh position={[bx, 1.82, s * 2.12]} rotation={[s * -0.45, 0, 0]}>
              <SoftBox args={[len, .42, .78]} radius={.11} />
              <meshLambertMaterial color="#969287" />
            </mesh>
            <mesh position={[bx, 1.62, s * 2.34]} rotation={[s * -0.45, 0, 0]}>
              <boxGeometry args={[len, 0.05, 0.05]} />
              <meshLambertMaterial color="#594a3a" />
            </mesh>
          </group>
        ))
      )}
      <instancedMesh ref={seams} args={[undefined, undefined, seamPositions.length]} frustumCulled={false}>
        <boxGeometry args={[0.016, 0.4, 0.79]} />
        <meshLambertMaterial color="#68665e" />
      </instancedMesh>
    </>
  );
}

function BriefingRoom() {
  return (
    <group>
      <mesh position={[10.6, -.56, 1.67]}>
        <SoftBox args={[1.44,.09,.86]} radius={.12} />
        <meshLambertMaterial color={WOOD} />
      </mesh>
      <mesh position={[10.6,-.619,1.67]}>
        <SoftBox args={[1.40,.025,.83]} radius={.03} />
        <meshLambertMaterial color={BRASS} />
      </mesh>
      <mesh position={[10.6,-.798,1.67]}>
        <SoftBox args={[.40,.36,.36]} radius={.07} />
        <meshLambertMaterial color={WALL_SHADE} />
      </mesh>
    </group>
  );
}

function SystemsPanel({
  x, side, label, items,
}: { x: number; side: number; label: string; items: string[] }) {
  const tex = useCanvasTexture(
    (ctx, w, h) => drawSystemsPanel(ctx, w, h, label.toUpperCase(), items),
    384, 480, [label]
  );
  return (
    <group position={[x, 0.5, side * 2.5]} rotation={[0, side === -1 ? 0 : Math.PI, 0]}>
      <DisplayTitle label="Skills" y={.92} width={1.3} />
      <mesh>
        <boxGeometry args={[1.3, 1.6, 0.07]} />
        <meshLambertMaterial color={INK} />
      </mesh>
      <mesh position={[0, 0, 0.042]}>
        <planeGeometry args={[1.18, 1.47]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.84, 0.02]}>
        <boxGeometry args={[1.3, 0.06, 0.08]} />
        <meshBasicMaterial color="#1b5081" toneMapped={false} />
      </mesh>
    </group>
  );
}

function SystemsBay() {
  const [hovered, setHovered] = useState(false);
  const setPanel = useAppStore((s) => s.setPanel);
  useCursor(hovered);
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta <= 6 && cabinLookGesture.distance <= 7) setPanel("systems");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {skillGroups.slice(0, 6).map((g, i) => (
        <SystemsPanel
          key={g.id}
          x={14 + Math.floor(i / 2) * 1.65}
          side={i % 2 === 0 ? -1 : 1}
          label={g.label}
          items={g.skills}
        />
      ))}
    </group>
  );
}

function CommsTerminal() {
  const [hovered, setHovered] = useState(false);
  const setPanel = useAppStore((s) => s.setPanel);
  useCursor(hovered);
  const tex = useCanvasTexture(drawComms, 640, 400, []);
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta <= 6 && cabinLookGesture.distance <= 7) setPanel("comms");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <group position={[20.9, 0.15, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[2.7, 1.75, 0.1]} />
          <meshLambertMaterial color={INK} />
        </mesh>
        <mesh position={[0, 0, 0.06]}>
          <planeGeometry args={[2.56, 1.6]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[20.68, -.83, 0]}>
        <boxGeometry args={[.38,.30,2.32]} />
        <meshLambertMaterial color="#333d45" />
      </mesh>
    </group>
  );
}

function ExitSign({ x }: { x: number }) {
  const tex = useCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = "#0f2417";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#34c759";
      ctx.font = "700 58px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("EXIT", w / 2, h / 2 + 2);
    },
    256, 96, []
  );
  return (
    <group position={[x, 2.08, 0]}>
      {[Math.PI / 2, -Math.PI / 2].map((ry, i) => (
        <mesh key={i} rotation={[0, ry, 0]} position={[i === 0 ? 0.016 : -0.016, 0, 0]}>
          <planeGeometry args={[0.5, 0.19]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/* ─────────────────────── movement + camera ─────────────────────── */

function InteriorRig({ curtain }: { curtain: React.RefObject<HTMLDivElement | null> }) {
  const { camera, gl, size } = useThree();
  useEffect(()=>{const cam=camera as THREE.PerspectiveCamera;cam.near=.08;cam.far=120;cam.fov=size.width<640?75:68;cam.updateProjectionMatrix();},[camera,size.width]);
  const currentSection = useAppStore((s) => s.currentSection);
  const keys = useRef<Record<string, boolean>>({});
  const arrivingAtDoor = useAppStore.getState().departure === "find-seat";
  const entering = useAppStore.getState().departure === "find-seat" || useAppStore.getState().departure === "unbuckle";
  const faceAft = entering || currentSection === "cockpit";
  const restored = !arrivingAtDoor ? getCabinPose() : null;
  const initialTurn = arrivingAtDoor ? Math.PI + .31 : faceAft ? Math.PI : 0;
  const yaw = useRef(restored?.yaw ?? initialTurn);
  const pitch = useRef(restored?.pitch ?? 0);
  const pos = useRef(new THREE.Vector3(restored?.x ?? (entering ? -21.6 : getSection(currentSection).x + 1.5), EYE_Y, restored?.z ?? (arrivingAtDoor ? .65 : 0)));
  const vel = useRef(new THREE.Vector3());
  const jumpHeight = useRef(0);
  const jumpVelocity = useRef(0);
  const jumpQueued = useRef(false);
  const lastSeat = useRef(restored ? useAppStore.getState().seatAt : null);
  const seatFrom = useRef(new THREE.Vector3());
  const seatingTime = useRef(1);
  const seatRoute = useRef({ x:0, z:0, yaw:0, endYaw:0, pitch:0, duration:1 });

  const lookPointer = useRef<number | null>(null);
  const lastPointer = useRef({ x: 0, y: 0 });
  const gait = useMemo(() => new WalkingMotion(), []);
  const entryBlend = useRef(arrivingAtDoor ? 1 : 0);
  const beltTime = useRef(0);
  /** scratch vector — reused so walking allocates nothing per frame */
  const desired = useRef(new THREE.Vector3());
  /** where the look is heading; yaw/pitch chase these so turning glides */
  const yawTarget = useRef(restored?.yaw ?? initialTurn);
  const pitchTarget = useRef(restored?.pitch ?? (arrivingAtDoor ? -.07 : 0));

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat || inputBlocked(useAppStore.getState()) || (e.target instanceof HTMLElement && e.target.closest("input,textarea,select"))) return;
      if (e.code === "Space") {
        if (e.target instanceof HTMLElement && e.target.closest("button,a")) return;
        e.preventDefault();
        if (!e.repeat) jumpQueued.current = true;
      }
      if (e.code === "KeyE" && !e.repeat && useAppStore.getState().departure === "cruise") {
        const state = useAppStore.getState();
        if (state.seatAt) state.setSeatAt(null);
        else if (!state.openPanel && !state.mapOpen && !state.helpOpen && !state.settingsOpen) {
          if (state.nearbyExhibit) state.openCabinExhibit(state.nearbyExhibit);
          else state.setPanel(state.currentSection);
        }
      }
      keys.current[e.code] = true;
    };
    const up = (e: KeyboardEvent) => (keys.current[e.code] = false);
    const blur = () => { keys.current = {}; jumpQueued.current=false; resetTouchMove(); vel.current.set(0,0,0); lookPointer.current=null; };
    const unsubscribe = useAppStore.subscribe(state => {
      if (inputBlocked(state) || state.seatAt) blur();
    });
    document.addEventListener("visibilitychange", blur);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", blur);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  useEffect(() => {
    const el = gl.domElement;
    const onDown = (e: PointerEvent) => {
      if (lookPointer.current !== null || inputBlocked(useAppStore.getState())) return;
      lookPointer.current = e.pointerId;
      cabinLookGesture.distance = 0;
      lastPointer.current = { x: e.clientX, y: e.clientY };
      // capture so the drag survives leaving the canvas or a stray UI element
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* capture is best-effort */
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== lookPointer.current) return;
      // Phones deliver several coalesced samples per frame; replaying them all
      // makes the turn track the finger exactly instead of stepping.
      const pts =
        typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
      const samples = pts.length ? pts : [e];
      const gain = e.pointerType === "touch" ? 0.0072 : 0.004;
      for (const p of samples) {
        const dx = p.clientX - lastPointer.current.x;
        const dy = p.clientY - lastPointer.current.y;
        cabinLookGesture.distance += Math.hypot(dx,dy);
        lastPointer.current.x = p.clientX; lastPointer.current.y = p.clientY;
        yawTarget.current += dx * gain;
        pitchTarget.current = THREE.MathUtils.clamp(
          pitchTarget.current - dy * gain * 0.75,
          -0.7,
          0.7
        );
      }
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== lookPointer.current) return;
      lookPointer.current = null;
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        /* already released */
      }
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
  }, [gl]);

  useFrame((_, dt) => {
    const state = useAppStore.getState();
    const canMove = !inputBlocked(state);
    if (state.departure === "belted" && canMove && !document.hidden) {
      beltTime.current += Math.min(dt,.12);
      if (curtain.current) curtain.current.style.opacity = String(THREE.MathUtils.smoothstep(beltTime.current, 1.86, 2.26));
      if (beltTime.current >= (state.reducedMotion ? .35 : 2.28)) {
        if (state.reducedMotion) state.finishTakeoff(true);
        else useAppStore.setState({ departure: "takeoff" });
      }
    }
    if (state.seatAt !== lastSeat.current) {
      lastSeat.current = state.seatAt;
      seatFrom.current.copy(camera.position);
      seatingTime.current = state.reducedMotion || state.departure === "unbuckle" ? 1 : 0;
      const route = seatRoute.current;
      route.yaw = yaw.current;
      route.pitch = pitch.current;
      jumpHeight.current = jumpVelocity.current = 0;
      if (state.seatAt) {
        const chair = CLUB_SEATS.find(s=>s.x===state.seatAt!.x && s.z===state.seatAt!.z);
        const forward = chair?.rotation === Math.PI ? 1 : -1;
        // Reach the open side of the cushion before leaving the aisle.
        route.x = state.seatAt.x + forward*.33;
        route.z = Math.sign(state.seatAt.z)*.79;
        route.duration = Math.min(1.95,1.18 + .28*Math.abs(route.x-seatFrom.current.x));
        pos.current.x = state.seatAt.x + forward*.038;
        pos.current.z = THREE.MathUtils.clamp(state.seatAt.z, -1.9, 1.9);
        vel.current.set(0, 0, 0);
        pos.current.z *= .91;
        const seatYaw = (forward===1 ? Math.PI : 0) + forward*Math.sign(state.seatAt.z)*.86;
        route.endYaw = yaw.current + Math.atan2(Math.sin(seatYaw-yaw.current),Math.cos(seatYaw-yaw.current));
        yawTarget.current = route.endYaw;
        pitchTarget.current = .015;
        if (seatingTime.current===1) { yaw.current=route.endYaw; pitch.current=.015; }
      } else {
        route.duration = .91;
        route.x = pos.current.x;
        route.z = Math.sign(pos.current.z)*.78;
        pos.current.z = 0;
        if (state.departure === "cruise") {
          yawTarget.current = yaw.current + Math.atan2(Math.sin(Math.PI - yaw.current), Math.cos(Math.PI - yaw.current));
          route.endYaw = yawTarget.current;
          pitchTarget.current = 0;
        }
      }
    }

    if (state.departure === "cruise" && (jumpQueued.current || touchJump.requested) && canMove && !state.seatAt && jumpHeight.current === 0) {
      jumpVelocity.current = 3.4;
    }
    jumpQueued.current = false;
    touchJump.requested = false;
    if (canMove && (jumpVelocity.current !== 0 || jumpHeight.current > 0)) {
      jumpHeight.current = Math.max(0, jumpHeight.current + jumpVelocity.current * Math.min(dt, 0.05));
      jumpVelocity.current -= 10.5 * Math.min(dt, 0.05);
      if (jumpHeight.current === 0) jumpVelocity.current = 0;
    }

    const prevX = pos.current.x, prevZ = pos.current.z;
    const teleporting = !!state.jumpTo;
    if (canMove && state.jumpTo && state.departure === "cruise") {
      const { section: zone, exhibit: exhibitKey } = state.jumpTo;
      const exhibit = exhibitKey ? getCabinExhibit(exhibitKey) : undefined;
      const heading = { cockpit: 1.81, projects: Math.PI/2, research: Math.PI/2, briefing: Math.PI/2, systems: 1.75, comms: Math.PI };
      const viewingOffset = zone === "briefing" ? -.05 : zone === "cockpit" ? .38 : 0;
      pos.current.set(exhibit?.x ?? getSection(zone).x, EYE_Y, exhibit ? 0 : viewingOffset);
      vel.current.set(0,0,0);
      yaw.current = yawTarget.current = exhibit ? -exhibit.side * Math.PI / 2 : heading[zone];
      pitch.current = pitchTarget.current = exhibit ? Math.atan2(exhibit.y - EYE_Y, EXHIBIT_WALL_Z) : zone === "briefing" ? .085 : 0;
      seatingTime.current=1;
      state.consumeJump();
    } else if (canMove && !state.seatAt && seatingTime.current===1) {
      const kf = (keys.current.KeyW || keys.current.ArrowUp ? 1 : 0) - (keys.current.KeyS || keys.current.ArrowDown ? 1 : 0);
      const kr = (keys.current.KeyD || keys.current.ArrowRight ? 1 : 0) - (keys.current.KeyA || keys.current.ArrowLeft ? 1 : 0);
      const f = THREE.MathUtils.clamp(kf + touchMove.forward, -1, 1);
      const r = THREE.MathUtils.clamp(kr + touchMove.right, -1, 1);
      const dirX = -Math.cos(yaw.current);
      const dirZ = -Math.sin(yaw.current);
      // NOTE: allocating a Vector3 here every frame is what made walking stutter
      // on phones — the garbage it produced forced constant minor GCs. Reuse.
      desired.current.set((dirX * f + -dirZ * r) * 3.2, 0, (dirZ * f + dirX * r) * 3.2);
      desired.current.clampLength(0,3.2);
      if (state.guidedBoarding && state.departure === "find-seat") {
        if (Math.abs(f) + Math.abs(r) > .12) {
          useAppStore.setState({ guidedBoarding: false });
        } else {
          const deltaX = SEAT_2A.x - 1.48 - pos.current.x;
          const deltaZ = .48 - pos.current.z;
          // Approach through the open aisle even when starting behind a chair.
          const clearAisle = Math.abs(pos.current.z) > .93;
          desired.current.set(clearAisle ? 0 : deltaX, 0, deltaZ).multiplyScalar(4).clampLength(0, 2.05);
          const angle = Math.atan2(pos.current.z - SEAT_2A.z, pos.current.x - SEAT_2A.x);
          yawTarget.current = yaw.current + Math.atan2(Math.sin(angle - yaw.current), Math.cos(angle - yaw.current));
          pitchTarget.current = -.1;
          if (state.reducedMotion || Math.hypot(deltaX, deltaZ) < .15) {
            pos.current.set(SEAT_2A.x - 1.48, EYE_Y, .48);
            desired.current.set(0,0,0);
            vel.current.set(0,0,0);
            useAppStore.setState({ guidedBoarding: false, nearAssignedSeat: true });
          }
        }
      }
      vel.current.lerp(desired.current, 1 - Math.exp(-dt * 13));
      const step=Math.min(dt,.05);
      const nextX=pos.current.x+vel.current.x*step;
      if(!blocksCabinPosition(nextX,pos.current.z,jumpHeight.current))pos.current.x=nextX;
      else vel.current.x=0;
      const nextZ=pos.current.z+vel.current.z*step;
      if(!blocksCabinPosition(pos.current.x,nextZ,jumpHeight.current))pos.current.z=nextZ;
      else vel.current.z=0;
    }

    // Frame-rate-independent damping toward the look target. A fixed lerp
    // factor turns every dropped frame into a visible step; this keeps the
    // same feel whether the device is running at 120fps or 40.
    if (canMove) seatingTime.current = Math.min(1, seatingTime.current + Math.min(dt, .1) / seatRoute.current.duration);
    const turnSpeed = seatingTime.current < 1 || state.guidedBoarding ? 5 : 30;
    const k = canMove ? state.reducedMotion ? 1 : 1 - Math.exp(-turnSpeed * dt) : 0;
    yaw.current += (yawTarget.current - yaw.current) * k;
    pitch.current += (pitchTarget.current - pitch.current) * k;

    const accessibleEnd = state.departure === "cruise" ? 19.2 : CABIN_DIVIDER_X - .30;
    pos.current.x = THREE.MathUtils.clamp(pos.current.x, -24.6, accessibleEnd);
    const zLimit = pos.current.x < -20 ? 1.05 : 1.95;
    pos.current.z = THREE.MathUtils.clamp(pos.current.z, -zLimit, zLimit);
    entryBlend.current *= Math.exp(-4*dt);
    const eye = state.seatAt ? .38 : EYE_Y - .11 * entryBlend.current;
    if (state.departure === "cruise" || state.departure === "unbuckle") {
      recordCabinPose(pos.current.x, pos.current.z, yaw.current, pitch.current);
    }
    const traveled = Math.hypot(pos.current.x - prevX, pos.current.z - prevZ);
    const surface = canMove && !state.seatAt && !teleporting && jumpHeight.current === 0 && traveled > .001 && vel.current.lengthSq() > .18 ? "carpet" : null;
    if (surface !== state.walkSurface) state.setWalking(surface);
    if (state.departure === "find-seat") {
      const nearAssignedSeat = Math.hypot(pos.current.x - SEAT_2A.x, pos.current.z - SEAT_2A.z) < 2.6;
      if (nearAssignedSeat !== state.nearAssignedSeat) useAppStore.setState({ nearAssignedSeat });
    }

    gait.update(traveled, Math.min(dt,.05), state.reducedMotion || !canMove || !!state.seatAt ||
      seatingTime.current < 1 || jumpHeight.current > 0 || teleporting || traveled > .2);
    camera.position.set(
      pos.current.x + Math.sin(yaw.current) * gait.sway,
      eye + jumpHeight.current + gait.rise,
      pos.current.z - Math.cos(yaw.current) * gait.sway
    );
    if (seatingTime.current < 1) {
      const t = seatingTime.current, start = seatFrom.current, route = seatRoute.current;
      const step = (a:number,b:number) => THREE.MathUtils.smoothstep(t,a,b);
      const mix = THREE.MathUtils.lerp;
      if (state.seatAt) {
        // First clear the headrest, then turn into the row and lower over the cushion.
        const clear = Math.abs(start.z)>.94 ? .19 : 0;
        const aisle = mix(start.z,route.z,step(0,clear || .37));
        camera.position.set(
          mix(mix(start.x,route.x,step(clear,.57)),pos.current.x,step(.66,1)),
          mix(start.y,EYE_Y,step(0,.29))+.035*Math.sin(Math.PI*t)-.17*step(.72,1),
          mix(aisle,pos.current.z,step(.53,.92))
        );
        pitch.current=mix(route.pitch,.015,step(.04,.96))-.13*Math.sin(t*Math.PI);
      } else {
        // Rise above the armrest before stepping out into the aisle.
        camera.position.set(start.x,mix(start.y,EYE_Y,step(0,.46)),mix(start.z,0,step(.19,1)));
        pitch.current=mix(route.pitch,0,step(0,1));
      }
      yaw.current=mix(route.yaw,route.endYaw,step(.14,.99));

    }
    camera.up.set(0, 1, 0);
    camera.lookAt(
      camera.position.x - Math.cos(yaw.current) * Math.cos(pitch.current),
      camera.position.y + Math.sin(pitch.current),
      camera.position.z - Math.sin(yaw.current) * Math.cos(pitch.current)
    );
    if (process.env.NODE_ENV === "development") {
      (window as unknown as { __jumpHeight: number }).__jumpHeight = jumpHeight.current;
    }

    if (state.departure === "cruise" && canMove) {
      let nearestId: string | null = null;
      let best = .64;
      const ux = -Math.cos(yaw.current)*Math.cos(pitch.current);
      const uy = Math.sin(pitch.current);
      const uz = -Math.sin(yaw.current)*Math.cos(pitch.current);
      for (const exhibit of cabinExhibits) {
        const dx = exhibit.x - pos.current.x;
        const dy = exhibit.y - eye - jumpHeight.current;
        const dz = exhibit.side * EXHIBIT_WALL_Z - pos.current.z;
        const distSq = dx*dx+dy*dy+dz*dz;
        if (distSq >= 3.6*3.6 || !distSq) continue;
        const range = Math.sqrt(distSq);
        const score = (dx*ux+dy*uy+dz*uz)/range - range*.03;
        if (score > best) { nearestId = exhibit.key; best = score; }
      }
      if (nearestId !== state.nearbyExhibit) useAppStore.setState({ nearbyExhibit: nearestId });
    }
    let nearest = sections[0];
    let best = Infinity;
    for (const s of sections) {
      const d = Math.abs(s.x - pos.current.x);
      if (d < best) {
        best = d;
        nearest = s;
      }
    }
    if (nearest.id !== state.currentSection) state.setCurrentSection(nearest.id);
  });

  return null;
}

/* ─────────────────────────── scene ─────────────────────────── */

function SeatBeacon({ texture }: { texture: THREE.Texture }) {
  const sign = useRef<THREE.Sprite>(null!);
  useFrame(({camera, size}) => {
    const distance = camera.position.distanceTo(sign.current.position);
    const halfFov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2);
    const width = distance * Math.tan(halfFov) * Math.min(275, size.width * .64) / size.height;
    sign.current.scale.set(width, width * .39, 1);
    sign.current.material.opacity = THREE.MathUtils.smoothstep(distance, .69, 1.28);
  });
  return <sprite ref={sign} position={[SEAT_2A.x, .99, SEAT_2A.z]} onClick={event => {
    if (event.delta > 6 || cabinLookGesture.distance > 7) return;
    event.stopPropagation();
    const state = useAppStore.getState();
    if (state.nearAssignedSeat) state.sitAssignedSeat();
    else state.guideBoarding();
  }}>
    <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
  </sprite>;
}

function CabinPlacard({ label, x, z }: { label: string; x: number; z: number }) {
  const texture = useCanvasTexture((ctx, width, height) => {
    ctx.fillStyle = "#192430";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#cfaa6d";
    ctx.fillRect(0, height - 8, width, 8);
    ctx.fillStyle = "#ffeed1";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 34px sans-serif";
    ctx.fillText(label, width / 2, height / 2, width - 36);
  }, 512, 96, [label]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <mesh position={[x, 1.42, z]} rotation={[-.49, z > 0 ? Math.PI : 0, 0]}>
    <planeGeometry args={[1.12, .21]} /><meshBasicMaterial map={texture} toneMapped={false} />
  </mesh>;
}

function DisplayTitle({ label, y, width }: { label: string; y: number; width: number }) {
  const title = useCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#202c38";
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = "#dbb57c";
    ctx.fillRect(0,h-4,w,4);
    ctx.fillStyle = "#fff3dd";
    ctx.font = "600 31px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label,w/2,h/2);
  },384,64,[label]);
  useEffect(()=>()=>title.dispose(),[title]);
  return <mesh position={[0,y,.116]}>
    <planeGeometry args={[width,.25]} /><meshBasicMaterial map={title} toneMapped={false} />
  </mesh>;
}

function AboutDisplay() {
  const panel = useCanvasTexture((ctx,w,h) => {
    ctx.fillStyle = "#1c2936"; ctx.fillRect(0,0,w,h);
    ctx.fillStyle = "#f8e8ca"; ctx.font = "bold 38px sans-serif";
    ctx.fillText("About Harshil",24,54);
    ctx.fillStyle = "#bdcbd0"; ctx.font = "24px sans-serif";
    ctx.fillText("Mechanical Engineering",24,105);
    ctx.fillText("York University",24,140);
    ctx.fillStyle = "#e4bc7c"; ctx.font = "600 22px sans-serif";
    ctx.fillText("Open profile →",24,h-24);
  },440,230,[]);
  useEffect(()=>()=>panel.dispose(),[panel]);
  return <group position={[-20.3,.58,-2.49]} onClick={e=>{
    e.stopPropagation();
    if (e.delta <= 6 && cabinLookGesture.distance <= 7) useAppStore.getState().setPanel("cockpit");
  }}>
    <mesh><SoftBox args={[1.84,.98,.105]}/><meshLambertMaterial color={INK}/></mesh>
    <mesh position={[0,0,.057]}>
      <planeGeometry args={[1.75,.9]} /><meshBasicMaterial map={panel} toneMapped={false}/>
    </mesh>
  </group>;
}

function LoungeDivider() {
  const wood = useTexture("/textures/cabin/walnut.jpg");
  const doorFinish = useMemo(() => {
    const texture = wood.clone();
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.center.set(.5,.5);
    texture.rotation = Math.PI/2;
    texture.repeat.set(1,.55);
    return texture;
  },[wood]);
  useEffect(()=>()=>doorFinish.dispose(),[doorFinish]);
  const closed = useAppStore(s => s.departure !== "cruise");
  const initialPosition = useRef(closed ? .655 : 1.975);
  const doors = useRef<THREE.Group>(null!);
  const bulkhead = useMemo(() => {
    const deck = -.996;
    const radius = 2.94;
    const deckAngle = Math.asin(-deck / radius);
    const wall = new THREE.Shape();
    wall.moveTo(-1.31, deck);
    // Trace the circular cabin section from port floor to starboard floor.
    for (let i=0; i<=32; i++) {
      const angle = THREE.MathUtils.lerp(Math.PI + deckAngle, -deckAngle, i / 32);
      wall.lineTo(radius * Math.cos(angle), radius * Math.sin(angle));
    }
    wall.lineTo(1.31, deck);
    wall.lineTo(1.31, 1.55);
    wall.lineTo(-1.31, 1.55);
    wall.closePath();
    return new THREE.ExtrudeGeometry(wall, { depth: .21, bevelEnabled: false }).translate(0,0,-.105);
  }, []);
  useEffect(() => () => bulkhead.dispose(), [bulkhead]);
  useFrame((_, dt) => {
    const weight = useAppStore.getState().reducedMotion ? 1 : 1 - Math.exp(-10 * dt);
    const left = doors.current.children[0];
    const right = doors.current.children[1];
    left.position.z += ((closed ? -.655 : -1.975) - left.position.z) * weight;
    right.position.z = -left.position.z;
  });
  return <group position={[CABIN_DIVIDER_X,0,0]}>
    <mesh renderOrder={-2} geometry={bulkhead} rotation={[0,Math.PI/2,0]}>
      <meshLambertMaterial color="#465d6b" />
    </mesh>
    <mesh position={[-.108,1.61,0]}>
      <boxGeometry args={[.01,.028,1.65]} /><meshBasicMaterial color="#e9c991" />
    </mesh>
    <group position={[-.148,1.88,0]}>
      <ZoneSign zone="Projects" tagline="Design studio" accent="#aa7743" side={-1} />
    </group>
    <group position={[.148,1.88,0]}>
      <ZoneSign zone="Forward lounge" tagline="About Harshil" accent="#aa7743" side={1} />
    </group>
    {[-1,1].map(side => <group key={side} position={[-.118,0,side*1.32]}>
      <mesh position={[0,.267,0]}><SoftBox args={[.08,2.55,.095]} /><meshLambertMaterial color="#997e57" /></mesh>
      <mesh position={[-.043,.285,0]}><boxGeometry args={[.012,2.49,.024]} /><meshBasicMaterial color="#ffe3a9" /></mesh>
    </group>)}
    <group ref={doors}>
      {[-1,1].map(side => <group key={side} position={[0,0,side * initialPosition.current]}>
        <mesh position={[0,.278,0]}>
          <SoftBox args={[.09,2.54,1.31]} /><meshLambertMaterial color="#d4b391" map={doorFinish} />
        </mesh>
        <mesh position={[-.048,.278,side*.42]}>
          <boxGeometry args={[.008,2.50,.10]}/><meshLambertMaterial color="#273747"/>
        </mesh>
        <mesh position={[-.053,.278,side*.36]}>
          <boxGeometry args={[.006,2.50,.011]}/><meshBasicMaterial color="#d3b789"/>
        </mesh>
        <mesh position={[-.064,.03,-side * .49]}>
          <SoftBox args={[.03,.22,.045]} /><meshLambertMaterial color={BRASS} />
        </mesh>
      </group>)}
    </group>
  </group>;
}

function ExhibitCredenza({ x, width, finish }: { x: number; width: number; finish: string }) {
  return <group position={[x,0,2.16]}>
    <mesh position={[0,-.66,0]}><SoftBox args={[width,.57,.82]} /><meshLambertMaterial color={finish}/></mesh>
    <mesh position={[0,-.34,0]}><SoftBox args={[width+.06,.075,.89]} /><meshLambertMaterial color="#bcb7ab"/></mesh>
    {[-1,1].map(side => <mesh key={side} position={[side * width*.24,-.55,-.422]}>
      <SoftBox args={[.3,.035,.036]}/><meshLambertMaterial color={BRASS}/>
    </mesh>)}
    <mesh position={[0,-.959,0]}><boxGeometry args={[width-.15,.06,.68]}/><meshLambertMaterial color="#262b30"/></mesh>
  </group>;
}

export default function CabinScene({ profile, curtain }: { profile: PerfProfile; curtain: React.RefObject<HTMLDivElement | null> }) {
  const setReady = useAppStore(s => s.setReady);
  const numberPlate = useCanvasTexture((ctx,w,h) => {
    ctx.fillStyle = "#253440"; ctx.fillRect(0,0,w,h);
    ctx.fillStyle = "#f8d58f"; ctx.font = "bold 36px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("2A",w/2,h/2);
  },192,80,[]);
  const beltOn = useAppStore(s => s.departure === "find-seat" || s.departure === "belted");
  const findingSeat = useAppStore(s => s.departure === "find-seat");
  const seatMarker = useCanvasTexture((ctx,w,h) => {
    ctx.fillStyle = "#f7d794";
    ctx.beginPath(); ctx.roundRect(14,4,w-28,h-27,13); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w/2-13,h-24); ctx.lineTo(w/2+13,h-24);
    ctx.lineTo(w/2,h-5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#152334"; ctx.font = "800 34px system-ui";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("SEAT 2A",w/2,(h-22)/2);
  },256,100,[]);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady());
    return () => cancelAnimationFrame(id);
  }, [setReady]);

  return <>
    <color attach="background" args={["#171e29"]} />
    <InteriorRig curtain={curtain} />
    <CabinShell />

    <ClubSeats seats={CLUB_SEATS} />
    <mesh position={[-19.24,.33,1.75]} rotation={[0,-Math.PI/2,0]}><planeGeometry args={[.26,.11]}/><meshBasicMaterial map={numberPlate} toneMapped={false}/></mesh>
    {findingSeat && <SeatBeacon texture={seatMarker} />}
    <StaticTrim>
      <ClubTables />
      <OverheadBins />
      <CabinWayfinding />
    </StaticTrim>
    <CabinFurnishings />
    <LoungeDivider />
    <StaticTrim>
    <ExhibitCredenza x={-1.2} width={2.45} finish="#514138" />
    <ExhibitCredenza x={5.5} width={2.17} finish="#505b5a" />
    </StaticTrim>
    <CabinPlacard label={beltOn ? "FASTEN SEAT BELT" : "SEAT BELT SIGN OFF"} x={-18.2} z={2.41} />
    <AboutDisplay />
    <ExitSign x={-20.32} />
    <ExitSign x={21.65} />
    <CabinDisplayWall tiles={projectExhibits} />
    <CabinDisplayWall tiles={roleExhibits} />
    <group position={[9.5,1.52,-2.31]}><DisplayTitle label="Experience" y={0} width={1.44} /></group>
    <StaticTrim><BriefingRoom /></StaticTrim>
    <SystemsBay />
    <CommsTerminal />
    {profile.richLighting && <pointLight position={[3.2,1.3,-1.5]} intensity={3} distance={4} color="#ffd99b" />}
    <BoardingPassHand />
  </>;
}
