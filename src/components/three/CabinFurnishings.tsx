"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { useCanvasTexture } from "@/lib/canvasTexture";
import { AFT_GALLEY, CABIN_BENCHES, CABIN_TABLES, LOUNGE_SEAT_ROWS } from "@/lib/cabinCollision";

export default function CabinFurnishings() {
  const [furniture, lighting, shadows] = useMemo(() => {
    const groups: THREE.BufferGeometry[][] = [[], [], [], []];
    let opaque = groups[0];
    const lamps: THREE.BufferGeometry[] = [];
    const contact: THREE.BufferGeometry[] = [];
    function piece(x: number, y: number, z: number, width: number, height: number, depth: number, color: string, lit = false, radius = 0) {
      const shape = radius
        ? new RoundedBoxGeometry(width,height,depth,2,Math.min(radius,width*.3,height*.3,depth*.3))
        : new THREE.BoxGeometry(width,height,depth);
      const geometry = shape.index ? shape.toNonIndexed() : shape;
      if (geometry !== shape) shape.dispose();
      geometry.translate(x,y,z);
      const rgb = new THREE.Color(color);
      const colors = new Float32Array(geometry.attributes.position.count*3);
      for (let index=0; index<colors.length; index+=3) rgb.toArray(colors,index);
      geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
      (lit ? lamps : opaque).push(geometry);
    }
    function shadow(x: number, z: number, width: number, depth: number) {
      const plane = new THREE.PlaneGeometry(width,depth);
      const geometry = plane.toNonIndexed();
      plane.dispose();
      contact.push(geometry.rotateX(-Math.PI/2).translate(x,-.988,z));
    }
    for (const {x,z,length,fabric} of CABIN_BENCHES) {
      opaque = groups[x < 0 ? 0 : 1];
      piece(x,-.847,z,length-.19,.27,.68,"#393536");
      piece(x,-.64,z,length,.22,.88,"#473c37",false,.10);
      piece(x,-.44,z+.02,length-.09,.184,.79,fabric,false,.11);
      piece(x,-.18,z-.32,length-.08,.62,.20,fabric,false,.11);
      for (const offset of [-.245,.245]) {
        piece(x+offset*length,-.155,z-.203,length*.43,.47,.084,fabric,false,.07);
      }
      piece(x,.132,z-.32,length-.16,.09,.21,"#b5a793",false,.05);
      for (const side of [-1,1]) {
        piece(x+side*(length/2-.115),-.27,z,.136,.245,.78,"#83705e",false,.055);
        // Warm throw cushions add texture and break up the sidewall.
        piece(x+side*length*.24,-.13,z-.16,.32,.31,.16,side>0?"#b58e65":"#d0c3ac",false,.073);
      }
      shadow(x,z,length+.5,1.44);
    }
    for (const {x,z} of CABIN_TABLES) {
      opaque = groups[x < 0 ? 0 : 1];
      piece(x,-.25,z,.63,.09,.67,"#514037",false,.16);
      piece(x,-.285,z,.57,.018,.61,"#aa8861",false,.045);
      piece(x,-.592,z,.095,.60,.12,"#aa8f6b");
      piece(x,-.95,z,.41,.082,.44,"#4b4940",false,.14);
      piece(x,-.182,z+.07,.25,.035,.31,"#b69f7b");
      piece(x+.06,-.158,z+.055,.232,.021,.26,"#e0d7c4");
      shadow(x,z,.92,.96);
    }
    opaque = groups[2];
    const {x,z} = AFT_GALLEY;
    piece(x,-.59,z,1.76,.70,.73,"#4e3d35",false,.058);
    piece(x,-.202,z,1.84,.084,.82,"#a9aaa0",false,.062);
    piece(x,-.345,z-.371,1.65,.039,.018,"#c3ac89");
    for (const dx of [-.56,0,.56]) {
      piece(x+dx,-.63,z-.366,.507,.44,.04,"#675345",false,.028);
      piece(x+dx,-.49,z-.397,.16,.024,.031,"#af925f");
    }
    piece(x-.45,-.12,z,.53,.035,.31,"#434b4d");
    piece(x+.45,-.092,z-.02,.26,.11,.26,"#a48d6f",false,.04);
    shadow(x,z,2.2,1.2);

    opaque = groups[3];
    // Repeated lower wall details are static and share the same draw calls.
    for (const windowBay of [-17.4,-5.2,-2.4,1.2,5.8,8.2,12.8,17.8]) {
      for (const side of [-1,1]) {
        piece(windowBay,-.75,2.58*side,.28,.14,.042,"#5d605c",false,.03);
        piece(windowBay,-.73,2.547*side,.24,.028,.014,"#e6c48e",true);
      }
    }
    for (const row of LOUNGE_SEAT_ROWS) for (const side of [-1,1]) shadow(row,1.75*side,1.4,1.4);
    const result = [groups.map(parts=>mergeGeometries(parts)),mergeGeometries(lamps),mergeGeometries(contact)] as const;
    [...groups.flat(),...lamps,...contact].forEach(geometry=>geometry.dispose());
    return result;
  },[]);
  const shadow = useCanvasTexture((ctx,w,h) => {
    const gradient = ctx.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);
    gradient.addColorStop(0,"rgba(10,11,15,0.65)");
    gradient.addColorStop(.64,"rgba(10,11,15,0.36)");
    gradient.addColorStop(1,"rgba(10,11,15,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,w,h);
  },64,64,[]);
  useEffect(()=>()=>{ furniture.forEach(g=>g.dispose()); lighting.dispose(); shadows.dispose(); shadow.dispose(); },[furniture,lighting,shadows,shadow]);
  return <>
    {furniture.map((part,index)=><mesh key={index} geometry={part}><meshLambertMaterial vertexColors /></mesh>)}
    <mesh geometry={lighting}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
    <mesh geometry={shadows}><meshBasicMaterial map={shadow} transparent depthWrite={false} /></mesh>
  </>;
}
