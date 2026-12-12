"use client";
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import * as THREE from "three";
import {useFrame} from "@react-three/fiber";
import type {ThreeEvent} from "@react-three/fiber";
import {useCursor,useGLTF} from "@react-three/drei";
import {useAppStore} from "@/stores/useAppStore";
import { useCanvasTexture } from "@/lib/canvasTexture";
import type {PerfProfile} from "@/lib/device";

/** FlightGear CRJ700 exterior by Ryan Miller and contributors; CC-BY-4.0.
 * Source, converter and attribution accompany the local GLB in public/models.
 * No simulator interior, gear, lights, shadows or network requests at runtime.
 */
export default function Aircraft({profile, parked = false, entry}:{
  profile:PerfProfile; parked?: boolean;
  entry?: { x: number; height: number; opening: THREE.IUniform<number> };
}) {
  const gltf=useGLTF("/models/crj700/crj700-cruise.glb");
  const root=useRef<THREE.Group>(null!),start=useRef<number|null>(null);
  const reduced=useAppStore(s=>s.reducedMotion),mode=useAppStore(s=>s.mode),board=useAppStore(s=>s.board);
  const time=useAppStore(s=>s.timeOfDay);
  const afterTakeoff=useAppStore(s=>s.departure==="airborne");
  const nav=useRef<THREE.MeshBasicMaterial>(null!);
  const [hovered,setHovered]=useState(false);useCursor(hovered&&mode==="landing");
  const jet=useMemo(()=>{
    const scene=gltf.scene.clone(true);
    scene.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      o.castShadow=o.receiveShadow=false;
      const source=o.material as THREE.MeshStandardMaterial,m=source.clone();
      m.envMapIntensity=.79;
      if(m.name==="glass"){
        m.color.set("#1a3349");m.roughness=.13;m.metalness=.25;m.envMapIntensity=1.24;
        m.emissive.set("#112c42");m.emissiveIntensity=.56;
      }
      if(m.name==="nacelle"){m.color.set("#344358");m.roughness=.29;m.metalness=.34;}
      if(m.name==="intake"){m.roughness=.23;m.metalness=.39;}
      if(m.name==="wing-control"){m.color.set("#abbcc9");m.metalness=.27;m.roughness=.34;}
      if(m.name==="chrome" || m.name==="wing-control"){
        if(m.name==="chrome"){m.roughness=.48;m.metalness=.6;m.color.set("#8d989e");}
        // Keep the stowed control surfaces from flickering against the wing skin.
        m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-2;}
      if(m.map)m.map.anisotropy=profile.touch ? 4 : 8;
      if(m.name==="paint") {
        m.metalness=.16;m.roughness=.28;
        m.customProgramCacheKey = () => entry ? "boarding-airframe" : "cruise-airframe";
        // Derivative antialiasing keeps the swept paint boundary stable in motion.
        m.onBeforeCompile=shader=>{
          shader.vertexShader="varying vec3 vJetLocal;\n"+shader.vertexShader;
          shader.vertexShader=shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n vJetLocal=position;");
          if (entry) shader.uniforms.entryOpen = entry.opening;
          shader.fragmentShader=(entry ? "uniform float entryOpen;\n" : "")+"varying vec3 vJetLocal;\n"+shader.fragmentShader;
          shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
            ${entry ? `vec3 airframe=vJetLocal*.8085+vec3(0.,2.569,0.);
            vec2 q=abs(airframe.xy-vec2(${entry.x.toFixed(3)},${(entry.height+.78).toFixed(3)}))-vec2(.357,.705);
            float doorEdge=length(max(q,0.))+min(max(q.x,q.y),0.)-.075;
            if(airframe.z>.20 && entryOpen>.02 && doorEdge<0. && airframe.x>${entry.x.toFixed(3)}+.44-.89*min(1.,entryOpen*2.5)) discard;` : ""}
            float paintLuma=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
            float cabinGlass=step(paintLuma,0.014);
            float band = vJetLocal.y+1.05-.035*max(0.,-vJetLocal.x-10.)-.043*pow(max(vJetLocal.x-5.,0.),2.);
            float aa=max(.007,fwidth(band)*.66);
            vec3 navy=vec3(.027,.053,.095);
            vec3 pearl=vec3(.76,.745,.69);
            vec3 paint=mix(navy,pearl,smoothstep(-aa,aa,band));
            float gold=1.-smoothstep(.06-aa,.06+aa,abs(band+.04));
            paint=mix(paint,vec3(.95,.56,.16),gold);
            if(abs(vJetLocal.z)>1.4 && vJetLocal.y < -1.05) paint=vec3(.51,.61,.68);
            if(vJetLocal.x>10. && vJetLocal.y>.52) paint=navy;
            if(paintLuma>.12) diffuseColor.rgb*=paint;
            ${entry ? `if (airframe.z>.2 && abs(doorEdge)<.012) diffuseColor.rgb*=.42;` : ""}
          `);
          shader.fragmentShader=shader.fragmentShader.replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,0.12,cabinGlass);");
        };
      }
      o.material=m;
    });
    return scene;
  },[gltf.scene,entry,profile.touch]);
  useEffect(()=>()=>{
    jet.traverse(o=>{
      if(o instanceof THREE.Mesh)(o.material as THREE.Material).dispose();
    });
  },[jet]);
  useFrame(({clock})=>{
    if (parked) {
      if(nav.current)nav.current.color.setScalar(reduced || Math.sin(clock.elapsedTime*5.5)>.94 ? 3 : .05);
      return;
    }
    if(start.current===null)start.current=clock.elapsedTime;
    const t=reduced?0:clock.elapsedTime-start.current,intro=reduced||afterTakeoff?1:THREE.MathUtils.smoothstep(t,.1,1.6);
    root.current.position.set(THREE.MathUtils.lerp(72,0,intro),Math.sin(t*.35)*.3,0);
    root.current.rotation.set(Math.sin(t*.28)*.055,Math.sin(t*.18)*.025,Math.sin(t*.22)*.025);
    if(nav.current)nav.current.color.setScalar(reduced || Math.sin(t*5.5)>.93 ? 3 : .12);
  });
  return <group ref={root} onClick={parked ? undefined : (e:ThreeEvent<MouseEvent>)=>{
    if(mode!=="landing")return;
    e.stopPropagation();
    const state=useAppStore.getState();
    if(state.departure==="airborne")state.enterCruiseCabin();
    else board("projects");
  }}
    onPointerOver={parked ? undefined : e=>{e.stopPropagation();setHovered(true);}} onPointerOut={()=>setHovered(false)}>
    <TailSignature/>
    <group scale={1.65} position={[0,1.1,0]}><primitive object={jet}/></group>
    {[-1,1].map(s=><mesh key={s} position={[6.75,-.73,s*19.12]}>
      <sphereGeometry args={[time==="midnight"?.15:.08,8,6]}/><meshBasicMaterial color={s===1?"#65ffc1":"#ff4740"} toneMapped={false}/>
    </mesh>)}
    <mesh position={[25,5.7,0]}><sphereGeometry args={[.12,8,6]}/><meshBasicMaterial ref={nav} toneMapped={false}/></mesh>
    {!parked&&profile.contrails&&time!=="midnight"&&[-1,1].map(s=><mesh key={s} position={[44,.6,s*3.75]} rotation={[0,0,Math.PI/2]}>
      <cylinderGeometry args={[.08,.65,46,6,1,true]}/><shaderMaterial transparent depthWrite={false} side={THREE.DoubleSide}
        vertexShader={`varying vec2 vTrail; void main(){vTrail=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`varying vec2 vTrail; void main(){float fade=smoothstep(0.,.18,vTrail.y)*(1.-smoothstep(.4,1.,vTrail.y));gl_FragColor=vec4(.78,.84,.9,fade*.07);}`}/>
    </mesh>)}
  </group>;
}


/** Two flat tail markings share one tiny texture and one instanced draw. */
function TailSignature(){
  const ref=useRef<THREE.InstancedMesh>(null!);
  const texture=useCanvasTexture((ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);ctx.fillStyle="#d9b871";ctx.textAlign="center";
    ctx.font="italic 700 132px Georgia";ctx.fillText("HJ",w/2,145);
    ctx.font="600 23px Segoe UI";ctx.fillText("J A D A W A L A",w/2,190);
  },512,256,[]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  useLayoutEffect(()=>{
    const o=new THREE.Object3D();
    [-1,1].forEach((side,i)=>{o.position.set(22.3,4.7,side*.28);o.rotation.y=side===1?0:Math.PI;o.updateMatrix();ref.current.setMatrixAt(i,o.matrix);});
    ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();
  },[]);
  return <instancedMesh ref={ref} args={[undefined,undefined,2]}>
    <planeGeometry args={[2.7,1.35]}/><meshBasicMaterial map={texture} transparent alphaTest={.08} depthWrite={false} toneMapped={false}/>
  </instancedMesh>;
}
