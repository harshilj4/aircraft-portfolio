"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Environment } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { WalkingMotion } from "@/lib/walkingMotion";
import { Airfield, BoardingMarker, DoorLeaf, ApronSurface, StandShadow } from "./Apron";
import { DOOR_X, STAIRS_END, clearPath, nextBoardingPoint } from "@/lib/apronCollision";
import Aircraft from "./Aircraft";
import LandingGear, { MAIN_GEAR_X } from "./LandingGear";
import { AtmosphereBackdrop } from "./FlightEnvironment";
import { inputBlocked, useAppStore } from "@/stores/useAppStore";
import { touchMove, resetTouchMove } from "@/lib/touchControls";
import type { PerfProfile } from "@/lib/device";
import { cruiseFraming, frameCruiseShot } from "@/lib/cruiseCamera";

const START = [-19.5, 21] as const;
const PORTRAIT_START = [-18, 18.5] as const;
const THRESHOLD = 1.05;
const DOOR_HEIGHT = .92;
const LANDING_DEPTH = .68;
const PARKED_HEIGHT = 2.03;
const PARKED_SCALE = .49;
const HANDOFF = 12.45;
const CRUISE_HOLD = 2.8;

function Box({ at, size, color }: {
  at: [number, number, number]; size: [number, number, number]; color: string;
}) {
  return <mesh position={at}><boxGeometry args={size} /><meshStandardMaterial color={color} /></mesh>;
}

function EntryVestibule() {
  return <>
    <Box at={[0,-.012,-.94]} size={[.90,.045,1.63]} color="#333e44" />
    <Box at={[0,.012,-.32]} size={[.89,.034,.25]} color="#9ba0a1" />
    {[-1,1].map(side => <group key={side}>
      <Box at={[side*.426,.74,-.79]} size={[.055,1.51,.88]} color="#9f9888" />
      <Box at={[side*.392,.32,-1.06]} size={[.035,.59,.70]} color="#594033" />
      <Box at={[side*.386,1.34,-1.12]} size={[.018,.032,.71]} color="#efe0b9" />
    </group>)}
    <Box at={[0,1.47,-.80]} size={[.88,.13,.91]} color="#cdc4b5" />
    <Box at={[0,1.395,-1.21]} size={[.57,.029,.27]} color="#f3dbaa" />
    <Box at={[-.28,.79,-1.72]} size={[.40,1.54,.09]} color="#6a6459" />
    <Box at={[.31,.41,-1.60]} size={[.23,.81,.22]} color="#6d5040" />
    <Box at={[.258,.82,-1.60]} size={[.32,.06,.27]} color="#bbb7ac" />
  </>;
}

function RunwayLights() {
  const lights = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => {
    const transform = new THREE.Object3D();
    for (let i = 0; i < 48; i++) {
      transform.position.set(68 - Math.floor(i / 2) * 13, .06, i % 2 ? -33 : -49);
      transform.updateMatrix();
      lights.current.setMatrixAt(i, transform.matrix);
    }
    lights.current.instanceMatrix.needsUpdate = true;
  }, []);
  return <instancedMesh ref={lights} args={[undefined, undefined, 48]}>
    <boxGeometry args={[.35, .1, .18]} /><meshBasicMaterial color="#94c8ed" />
  </instancedMesh>;
}

export default function AirportScene({ profile, curtain }: { profile: PerfProfile; curtain: React.RefObject<HTMLDivElement | null> }) {
  const { camera, gl, size } = useThree();
  const phase = useAppStore(s => s.departure);
  const time = useAppStore(s => s.timeOfDay);
  const airborne = phase === "airborne";
  const cinematic = phase === "takeoff" || airborne;
  const framing = useMemo(()=>cruiseFraming(size.width,size.height),[size.width,size.height]);
  const plane = useRef<THREE.Group>(null!);
  const runwayShadow = useRef<THREE.Group>(null!);
  const stairs = useRef<THREE.Group>(null!);
  const door = useRef<THREE.Group>(null!);
  const keys = useRef(new Set<string>());
  const start = framing.portrait ? PORTRAIT_START : START;
  const position = useRef(new THREE.Vector2(...start));
  const gait = useMemo(() => new WalkingMotion(), []);
  const movement = useRef(new THREE.Vector2());
  const yaw = useRef(Math.atan2(start[1] - STAIRS_END, DOOR_X - start[0]));
  const pitch = useRef(0);
  const previewFraming = useRef(1);
  const manualLook = useRef(false);
  const opening = useRef(0);
  const entry = useMemo(() => ({ x: DOOR_X, height: DOOR_HEIGHT, opening: { value: 0 } }), []);
  const film = useRef(airborne ? HANDOFF : 0);
  const mist = useRef<THREE.Group>(null!);
  const cruiseSky = useRef<THREE.Group>(null!);
  const fog = useRef<THREE.Fog>(null!);
  const filmPose = useMemo(()=>({
    position:new THREE.Vector3(), target:new THREE.Vector3(), cruisePosition:new THREE.Vector3(),
    cruiseUp:new THREE.Vector3(), cruiseTarget:new THREE.Vector3(), right:new THREE.Vector3(),
  }),[]);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const el = gl.domElement;
    const clear = () => { keys.current.clear(); movement.current.set(0,0); drag.current = null; resetTouchMove(); };
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input,textarea,select")) return;
      if (!e.repeat && !inputBlocked(useAppStore.getState())) keys.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const start = (e: PointerEvent) => {
      if (drag.current || inputBlocked(useAppStore.getState())) return;
      manualLook.current = true;
      previewFraming.current = 0;
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const current = drag.current;
      if (current?.id !== e.pointerId) return;
      yaw.current -= (e.clientX - current.x) * .005;
      pitch.current = THREE.MathUtils.clamp(pitch.current - (e.clientY - current.y) * .004, -.55, .55);
      current.x = e.clientX; current.y = e.clientY;
    };
    const stop = (e: PointerEvent) => { if (drag.current?.id === e.pointerId) drag.current = null; };
    const unsubscribe = useAppStore.subscribe(st => {
      if (inputBlocked(st)) clear();
    });
    el.style.touchAction = "none";
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointermove", move);
    el.addEventListener("lostpointercapture", stop);
    el.addEventListener("pointercancel", stop);
    const ready = requestAnimationFrame(() => useAppStore.getState().setReady());
    return () => {
      cancelAnimationFrame(ready); unsubscribe();
      // The touch stick belongs to the experience and stays mounted at the threshold.
      if (useAppStore.getState().departure !== "find-seat") clear();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
      el.removeEventListener("pointerdown", start);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("lostpointercapture", stop);
      el.removeEventListener("pointercancel", stop);
    };
  }, [gl]);

  useEffect(() => {
    const lens = camera as THREE.PerspectiveCamera;
    lens.near = cinematic ? .65 : .07; lens.far = cinematic ? 1800 : 780; lens.fov = THREE.MathUtils.clamp(
      THREE.MathUtils.radToDeg(2 * Math.atan(.47 / framing.aspect)), 45, 97
    );
    lens.updateProjectionMatrix();
  }, [camera, framing.aspect, cinematic]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, .05);
    const state = useAppStore.getState();
    const reading = inputBlocked(state);
    camera.up.set(0, 1, 0);
    if (cinematic) {
      if (!reading && !document.hidden) film.current += Math.min(delta, .12);
      const t = Math.min(film.current, HANDOFF);
      const cruiseTime = state.reducedMotion ? 0 : Math.max(0, film.current - HANDOFF);
      if (airborne && curtain.current) {
        curtain.current.style.opacity = String(THREE.MathUtils.smoothstep(cruiseTime, CRUISE_HOLD - .62, CRUISE_HOLD - .02));
      }
      const climb = Math.max(0, t - 5.1);
      const handoff = THREE.MathUtils.smoothstep(t,7.3,HANDOFF-.1);
      // The airport stays fixed throughout the shot. Fly over the cloud shelf.
      const x = 27 - 1.83 * t * t - 3.66 * HANDOFF * cruiseTime;
      const rotation = -.145 * THREE.MathUtils.smoothstep(t, 4.2, 6.15) * (1 - .8 * handoff);
      // Keep the main wheels grounded as the nose rises before liftoff.
      const gearPivot = PARKED_HEIGHT * (Math.cos(rotation) - 1) - MAIN_GEAR_X * Math.sin(rotation);
      // Ease into a sustained climb before the camera rises above the runway.
      const lift = climb < 1.5 ? 1.4 * climb * climb : 4.2 * (climb - .75);
      // Ease the climb rate to zero over the last two seconds, then fly level.
      const levelDuration = 2;
      const ascent = Math.max(0, Math.min(t,HANDOFF-levelDuration) - 6.6);
      const u = THREE.MathUtils.clamp((t - HANDOFF + levelDuration)/levelDuration,0,1);
      const levelTravel = levelDuration * (u - u**3 + .5*u**4);
      const y = PARKED_HEIGHT + gearPivot + lift + 1.92*ascent*ascent
        - 4.2*u*levelDuration + (4.2 + 3.84*ascent)*levelTravel;
      const bank = THREE.MathUtils.smoothstep(t,8.1,10.94) *
        (1 - THREE.MathUtils.smoothstep(film.current,10.94,HANDOFF+.5));
      runwayShadow.current.position.set(x + lift * .22, .022, -41 - lift * .32);
      runwayShadow.current.visible = lift < 12;
      runwayShadow.current.scale.setScalar(1 + Math.min(lift, 12) * .035);
      plane.current.position.set(x, y + Math.sin(cruiseTime*.38)*.45, -41);
      plane.current.rotation.z = rotation + Math.sin(cruiseTime*.31)*.018;
      plane.current.rotation.x = -THREE.MathUtils.degToRad(2 * handoff + 5 * bank) + Math.sin(cruiseTime*.32)*.01;
      cruiseSky.current.position.copy(plane.current.position);
      fog.current.near = framing.portrait ? 82 : 37;
      fog.current.far = framing.portrait ? 245 : 210;

      // A low tracking shot holds through rotation and lift-off, then rises with the jet.
      const rollFov = framing.portrait ? 59 : 42;
      const rollHalfWidth = Math.tan(THREE.MathUtils.degToRad(rollFov / 2)) * framing.aspect;
      const sideDistance = Math.max(24, 17.3 / rollHalfWidth + 1.1);
      const track = THREE.MathUtils.smoothstep(t,5.1,6.45);
      // Sweep from a low three-quarter view to the wing as the aircraft rotates.
      // Use an arc instead of a chord so the fuselage never fills the lens mid-pan.
      const sweep = THREE.MathUtils.smoothstep(t, .0, 8.8);
      const bearing = -.93 + .99*sweep;
      const range = sideDistance * (.96 + .08*Math.cos(bearing*2.0));
      const height = THREE.MathUtils.lerp(1.14+.48*sweep, y-2.08, track);
      filmPose.position.set(x + Math.sin(bearing)*range, height, -41 + Math.cos(bearing)*range);
      filmPose.target.set(x - .95 + 1.15*sweep, y + .52, -41);
      const orbit = .08 + .48 * handoff + Math.sin(cruiseTime * .28) * .065;
      const cruiseRange = Math.max(26,16.8 / (framing.halfFov*framing.aspect));
      filmPose.cruisePosition.set(-Math.sin(orbit),.31,Math.cos(orbit)).normalize().multiplyScalar(cruiseRange);
      filmPose.cruiseUp.set(0,1,0);
      frameCruiseShot(framing,filmPose.cruisePosition,filmPose.cruiseUp,filmPose.cruiseTarget,filmPose.right,PARKED_SCALE);
      filmPose.cruisePosition.add(plane.current.position);
      filmPose.cruiseTarget.multiplyScalar(.34).add(plane.current.position);
      const pan = THREE.MathUtils.smoothstep(t,6.63,HANDOFF);
      camera.position.copy(filmPose.position).lerp(filmPose.cruisePosition,pan);
      mist.current.visible = camera.position.y > 12;
      camera.up.lerp(filmPose.cruiseUp,handoff).normalize();
      const lens = camera as THREE.PerspectiveCamera;
      lens.fov = THREE.MathUtils.lerp(rollFov,framing.fov,handoff);
      lens.updateProjectionMatrix();
      camera.lookAt(filmPose.target.lerp(filmPose.cruiseTarget,pan));
      if (t >= HANDOFF && phase === "takeoff") state.finishTakeoff(true);
      if (airborne && film.current >= HANDOFF + (state.reducedMotion ? .5 : CRUISE_HOLD)) state.enterCruiseCabin();
      return;
    }
    if (phase === "stairs" && !reading) opening.current = state.reducedMotion ? 1 : Math.min(1, opening.current + dt / 1.15);
    const progress = THREE.MathUtils.smoothstep(opening.current, 0, 1);
    entry.opening.value = progress;
    door.current.visible = progress > .02;
    // The ground stairs roll the last short distance to meet the sill.
    stairs.current.position.z = .68 * (1 - progress);
    door.current.rotation.y = -progress * 2.40;
    const p = position.current;
    const prevX = p.x, prevZ = p.y;
    const f = Number(keys.current.has("KeyW") || keys.current.has("ArrowUp")) -
      Number(keys.current.has("KeyS") || keys.current.has("ArrowDown")) + touchMove.forward;
    const r = Number(keys.current.has("KeyD") || keys.current.has("ArrowRight")) -
      Number(keys.current.has("KeyA") || keys.current.has("ArrowLeft")) + touchMove.right;
    const c = Math.cos(yaw.current), s = Math.sin(yaw.current);
    movement.current.set(c * f + s * r, -s * f + c * r).clampLength(0, 1);
    if (reading) movement.current.set(0,0);
    else if (state.guidedBoarding && Math.abs(f) + Math.abs(r) > .1) useAppStore.setState({ guidedBoarding: false });
    else if (state.guidedBoarding && !reading) {
      const onApproach = p.y >= STAIRS_END && (p.y > STAIRS_END + .12 || Math.abs(p.x - DOOR_X) > .16);
      const target = nextBoardingPoint(p.x,p.y);
      if (!target) {
        useAppStore.setState({guidedBoarding:false});
        return;
      }
      const targetZ = onApproach || opening.current < 1 ? target.z : THRESHOLD;
      movement.current.set(target.x-p.x, targetZ-p.y).multiplyScalar(4).clampLength(0, 1);
      const heading = target.z === STAIRS_END
        ? Math.atan2(p.y - THRESHOLD + .05, DOOR_X - p.x)
        : Math.atan2(p.y - target.z, target.x - p.x);
      const blend = 1 - Math.exp(-dt * 5);
      yaw.current += Math.atan2(Math.sin(heading - yaw.current), Math.cos(heading - yaw.current)) * blend;
      pitch.current += (-.055 - pitch.current) * blend;
      manualLook.current = false;
      if (state.reducedMotion) {
        if (phase === "arrival") state.deployStairs();
        else state.crossThreshold();
        return;
      }
    }
    if (!reading) {
      const speed = state.guidedBoarding ? (p.y > STAIRS_END ? 4.2 : 2.3) : 2.7;
      const nextX = THREE.MathUtils.clamp(p.x + movement.current.x * dt * speed, -32, 12);
      const onStairs = p.y < STAIRS_END;
      const ramp = opening.current >= 1 && Math.abs(nextX - DOOR_X) <= .47;
      const nextZ = THREE.MathUtils.clamp(p.y + movement.current.y * dt * speed, onStairs || ramp ? THRESHOLD : STAIRS_END, 30);
      if (onStairs) {
        p.set(THREE.MathUtils.clamp(nextX, DOOR_X - .47, DOOR_X + .47),nextZ);
      } else if (clearPath(p.x,p.y,nextX,nextZ)) {
        p.set(nextX,nextZ);
      } else {
        // Slide along a face without cutting diagonally through its corner.
        if (clearPath(p.x,p.y,nextX,p.y)) p.x=nextX;
        if (clearPath(p.x,p.y,p.x,nextZ)) p.y=nextZ;
      }
      // Foot of the stairs turns the visitor toward the open door.
      if (!onStairs && p.y < STAIRS_END && movement.current.y < 0) yaw.current = Math.PI / 2;
      if (phase === "arrival" && Math.hypot(p.x - DOOR_X, p.y - STAIRS_END) < 3.3) state.deployStairs();
      if (ramp && p.y <= THRESHOLD + .01) state.crossThreshold();
    }
    const traveled = Math.hypot(p.x-prevX,p.y-prevZ);
    gait.update(traveled,dt,reading || state.reducedMotion);
    state.setWalking(traveled > .001 ? (p.y < STAIRS_END ? "stairs" : "apron") : null);
    const height = DOOR_HEIGHT * THREE.MathUtils.clamp((STAIRS_END - p.y) / (STAIRS_END - THRESHOLD - LANDING_DEPTH), 0, 1);
    if (movement.current.lengthSq() > .001) previewFraming.current = Math.max(0,previewFraming.current - dt*1.3);
    const reveal = previewFraming.current;
    const doorHeading = Math.atan2(p.y - THRESHOLD, DOOR_X - p.x);
    const closeToStairs = phase === "stairs" && !manualLook.current && p.y >= STAIRS_END
      ? (1 - THREE.MathUtils.smoothstep(p.y, STAIRS_END, STAIRS_END + 3))
        * (1 - THREE.MathUtils.smoothstep(Math.abs(p.x - DOOR_X), .7, 1.7))
      : 0;
    const headingCorrection = Math.atan2(Math.sin(doorHeading-yaw.current), Math.cos(doorHeading-yaw.current));
    const frameHeading = Math.atan2(p.y, (framing.portrait ? -4.5 : -5.2) - p.x);
    const viewYaw = THREE.MathUtils.lerp(yaw.current,frameHeading,reveal*.88) + closeToStairs * headingCorrection;
    const eye = 1.62 + height - .19*THREE.MathUtils.smoothstep(height,.15,DOOR_HEIGHT);
    const eyeX = p.x + Math.sin(viewYaw)*gait.sway, eyeZ = p.y + Math.cos(viewYaw)*gait.sway;
    camera.position.set(eyeX,eye + gait.rise,eyeZ);
    camera.lookAt(eyeX + Math.cos(viewYaw),camera.position.y + Math.tan(pitch.current) - reveal * (framing.portrait ? .15 : .075),eyeZ - Math.sin(viewYaw));
  });

  return <>
    <color attach="background" args={[time==="morning"?"#a2b4c4":time==="evening"?"#b37467":"#010207"]} />
    <group ref={cruiseSky} renderOrder={-3}>
      <Suspense fallback={null}><AtmosphereBackdrop radius={680} /></Suspense>
      {cinematic && <group ref={mist} renderOrder={-1}><Suspense fallback={null}><AtmosphereBackdrop radius={680} cloudDeck/></Suspense></group>}
    </group>
    <fog ref={fog} attach="fog" args={["#63748c", 34, 210]} />
    <hemisphereLight args={["#c5ddff", "#3c3b40", time === "midnight" ? .56 : 2.1]} />
    <directionalLight position={[-11, 16, 8]} color={time === "evening" ? "#ffcfaa" : "#fff0dc"} intensity={time === "midnight" ? 1.4 : 2.45} />
    <directionalLight position={[9, 7, -10]} color="#91c5ff" intensity={time === "midnight" ? .9 : 2.3} />
    {profile.tier !== "low" && !profile.touch && <Suspense fallback={null}>
      <Environment files={time==="evening"?"/environments/sunset-sky.hdr":"/environments/cruise-sky.hdr"}
        background={false} environmentIntensity={time==="midnight"?.27:.63} />
    </Suspense>}
    <group renderOrder={-2}>
    <ApronSurface />
    <Box at={[-95, -.01, -41]} size={[610, .03, 16]} color="#242c37" />
    <Box at={[-95, .012, -33]} size={[610, .015, .15]} color="#9baac0" />
    <Box at={[-95, .012, -49]} size={[610, .015, .15]} color="#9baac0" />
    <RunwayLights /><Airfield boardingX={DOOR_X} runway={cinematic} />
    {cinematic && <group ref={runwayShadow}><StandShadow /></group>}
    </group>
    {!cinematic && <>
      <BoardingMarker x={DOOR_X} open={phase === "stairs"} />
      <StandShadow />
      <group position={[DOOR_X, DOOR_HEIGHT, THRESHOLD]}>
        <pointLight color="#ffe1b5" intensity={phase === "stairs" ? 3.2 : .8} distance={6} position={[0,1.22,-.22]} />
        <EntryVestibule />
        <group ref={door} visible={false} position={[-.43,0,-.01]}>
          <DoorLeaf />
          <Box at={[.68,.83,.066]} size={[.12,.04,.034]} color="#77828a" />
        </group>
        <group ref={stairs}>
          <Box at={[0,-.052,(LANDING_DEPTH-.36)/2]} size={[1.28,.10,LANDING_DEPTH+.36]} color="#50595e" />
          {Array.from({length:9}, (_, i) => {
            const tread = (STAIRS_END - THRESHOLD - LANDING_DEPTH) / 9;
            const z = LANDING_DEPTH + (i + .5) * tread;
            const y = -(i+1) * DOOR_HEIGHT/9;
            return <group key={i}>
              <Box at={[0,y-.055,z]} size={[1.25,.11,tread + .012]} color="#535e65" />
              <Box at={[0,y+.001,z+tread*.40]} size={[1.23,.009,.042]} color="#a9b1b2" />
            </group>;
          })}
          {[-.65,.65].flatMap(x => [0,4,8].map(i => <Box key={x+":"+i} at={[x,.43-i*.1,(i+.5)*(STAIRS_END-THRESHOLD)/9]} size={[.035,.85,.035]} color="#878a88"/>))}
          {[-.65,.65].map(x => <group key={x} position={[x,.42,2.075]} rotation={[.214,0,0]}>
            <Box at={[0,0,0]} size={[.045,.055,4.26]} color="#c8a978" />
          </group>)}
        </group>
      </group>
    </>}
    <group ref={plane} position={[0,PARKED_HEIGHT,0]}>
      <group scale={PARKED_SCALE} onClick={cinematic ? undefined : event => {
        if (event.delta < 6) useAppStore.getState().guideBoarding();
      }}><Aircraft profile={profile} parked entry={cinematic ? undefined : entry} /></group>
      <LandingGear film={film} />
    </group>
  </>;
}
