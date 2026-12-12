"use client";
import {useEffect,useMemo,useRef} from "react";
import * as THREE from "three";
import {useFrame,useThree} from "@react-three/fiber";
import Aircraft from "./Aircraft";
import FlightEnvironment from "./FlightEnvironment";
import {useAppStore} from "@/stores/useAppStore";
import type {PerfProfile} from "@/lib/device";
import { cruiseFraming, frameCruiseShot } from "@/lib/cruiseCamera";

const BOARD_X:Record<string,number>={cockpit:-18,projects:-10,research:-3,briefing:3,systems:9,comms:16};
function ExteriorRig() {
  const {camera,size,pointer}=useThree();
  const framing = useMemo(()=>cruiseFraming(size.width,size.height),[size.width,size.height]);
  const mode=useAppStore(s=>s.mode),section=useAppStore(s=>s.currentSection),reduced=useAppStore(s=>s.reducedMotion);
  const afterTakeoff = useAppStore(s=>s.departure === "airborne");
  const boardStart=useRef(0),startPos=useRef(new THREE.Vector3()),startUp=useRef(new THREE.Vector3());
  const dir=useRef(new THREE.Vector3()),aim=useRef(new THREE.Vector3()),right=useRef(new THREE.Vector3());
  const up=useRef(new THREE.Vector3()),target=useRef(new THREE.Vector3());
  const initialized=useRef(false);
  const introStart=useRef<number|null>(null);
  useEffect(()=>{
    if(mode==="boarding"){boardStart.current=performance.now();startPos.current.copy(camera.position);startUp.current.copy(camera.up);}
  },[mode,camera]);
  useFrame(({clock},dt)=>{
    const cam=camera as THREE.PerspectiveCamera;
    if(cam.near!==1||cam.far!==1800){cam.near=1;cam.far=1800;cam.updateProjectionMatrix();}
    const {portrait,fov,distance}=framing;
    if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix();}
    if(mode==="boarding"){
      const t=THREE.MathUtils.clamp((performance.now()-boardStart.current)/(reduced?100:1450),0,1),e=t*t*(3-2*t),x=BOARD_X[section]??-10;
      target.current.set(x,.6,3.3);camera.position.lerpVectors(startPos.current,target.current,e);
      up.current.set(0,1,0);camera.up.lerpVectors(startUp.current,up.current,e).normalize();camera.lookAt(x,.4,0);return;
    }
    if(introStart.current===null)introStart.current=clock.elapsedTime;
    const t=clock.elapsedTime-introStart.current+(afterTakeoff?3.25:0);
    // The camera is locked for the approach, then travels to a side tracking shot.
    const reveal=reduced?1:THREE.MathUtils.smoothstep(t,.65,3.25);
    const cruise=Math.max(0,t-3.25),angle=THREE.MathUtils.lerp(1.34,.32,reveal)+(reduced?0:Math.sin(cruise*.12)*.13*reveal);
    const roll=portrait?THREE.MathUtils.degToRad(23)*reveal:0;
    up.current.set(Math.sin(roll),Math.cos(roll),0);
    dir.current.set(-Math.sin(angle),.10+reveal*.09,Math.cos(angle)).normalize().multiplyScalar(distance);
    if(reveal>.99&&!reduced){
      const influence = afterTakeoff ? THREE.MathUtils.smoothstep(cruise,0,2) : 1;
      dir.current.x+=pointer.x*1.8*influence;dir.current.y+=pointer.y*1.1*influence;
    }
    const blend=initialized.current?1-Math.exp(-dt*5):1;initialized.current=true;
    camera.position.lerp(dir.current,blend);camera.up.lerp(up.current,blend).normalize();
    frameCruiseShot(framing,camera.position,camera.up,aim.current,right.current);
    camera.lookAt(aim.current);camera.updateMatrixWorld();
  });
  return null;
}
export default function ExteriorScene({profile}:{profile:PerfProfile}) {
  const ready=useAppStore(s=>s.setReady);
  useEffect(()=>{const id=requestAnimationFrame(()=>ready());return()=>cancelAnimationFrame(id);},[ready]);
  return <>
    <FlightEnvironment profile={profile}/><Aircraft profile={profile}/><ExteriorRig/>
  </>;
}

