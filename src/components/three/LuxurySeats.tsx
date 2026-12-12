"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { useAppStore } from "@/stores/useAppStore";

type SeatPosition = { x: number; z: number; rotation?: number };
// Build one upholstered club seat, including piping, shells and metal inlays.
// Vertex colours let every copy share one material and one draw call.
function buildClubSeat() {
  const parts: THREE.BufferGeometry[] = [];
  function piece(size: [number,number,number], at: [number,number,number], finish: string, radius: number, tilt = 0) {
    const [width,height,depth] = size;
    const shape = new RoundedBoxGeometry(width,height,depth,1,Math.min(...size, radius * 2) * .48);
    shape.rotateZ(tilt);
    shape.translate(...at);
    const points = shape.getAttribute("position");
    const normals = shape.getAttribute("normal");
    const color = new THREE.Color(finish);
    const colors = new Float32Array(points.count * 3);
    for (let i = 0; i < points.count; i++) {
      const heightFactor = THREE.MathUtils.smoothstep(points.getY(i), -.99, .78);
      const light = (.48 + .56 * heightFactor) * (.92 + .14 * normals.getY(i));
      colors.set([color.r * light, color.g * light, color.b * light], i * 3);
    }
    shape.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    parts.push(shape);
  }
  const leather = "#d9b992", highlight = "#eed5b1", shell = "#314456", walnut = "#67432d", satin = "#d0ad77";
  piece([.58,.23,.69], [0,-.885,0], "#293038", .07);
  piece([.81,.19,.94], [0,-.70,0], shell, .085);
  piece([.805,.034,.925], [0,-.606,0], satin, .017);
  piece([.76,.205,.83], [-.04,-.5,0], leather, .094);
  piece([.25,1.19,.92], [.335,.005,0], shell, .115, -.095);
  piece([.065,.87,.80], [.457,.07,0], walnut, .032, -.095);
  piece([.03,.69,.68], [.493,.11,0], "#856046", .014, -.095);
  piece([.038,.29,.66], [.481,-.18,0], "#293845", .018, -.095);
  piece([.04,.018,.59], [.483,-.033,0], satin, .008, -.095);
  piece([.21,.89,.79], [.211,.062,0], leather, .10, -.13);
  for (let n = 0; n < 5; n++) {
    piece([.108,.67,.104], [.102,.032,(n-2)*.109], n % 2 ? "#e4c7a3" : "#e6caa6", .042, -.12);
  }
  piece([.23,.28,.73], [.255,.59,0], highlight, .10, -.13);
  piece([.07,.032,.63], [.15,.49,0], satin, .015, -.13);
  for (const side of [-1,1]) {
    piece([.20,.79,.156], [.132,.029,side*.341], "#c7a17d", .075, -.13);
    piece([.041,.70,.018], [.032,.039,side*.308], highlight, .008, -.13);
    piece([.74,.39,.145], [-.017,-.409,side*.464], shell, .064);
    piece([.72,.064,.15], [-.031,-.213,side*.464], walnut, .028);
    piece([.666,.018,.148], [-.026,-.179,side*.464], satin, .008);
    piece([.637,.069,.144], [-.017,-.144,side*.464], leather, .032);
    piece([.062,.032,.048], [-.301,-.169,side*.465], "#a9b9bb", .015);
  }
  const merged = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  return merged;
}

export function ClubSeats({ seats }: { seats: SeatPosition[] }) {
  const geometry = useMemo(buildClubSeat, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // One bounding volume per lounge lets the renderer skip the entire seat
  // cluster behind the visitor. Both clusters still share the same upholstery.
  const rows = useMemo(() => [seats.filter(s=>s.x<0),seats.filter(s=>s.x>=0)], [seats]);
  return <>{rows.map((row,i)=><SeatCluster key={i} seats={row} geometry={geometry}/>)}</>;
}

function SeatCluster({seats,geometry}:{seats: SeatPosition[];geometry: THREE.BufferGeometry}) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const { camera } = useThree();
  useLayoutEffect(() => {
    const transform = new THREE.Object3D();
    seats.forEach(({x,z,rotation}, i) => {
      transform.position.set(x,0,z);
      transform.rotation.y = rotation ?? 0;
      transform.updateMatrix();
      mesh.current.setMatrixAt(i,transform.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [seats]);
  const sit = (e: ThreeEvent<MouseEvent>) => {
    if(e.delta>6||e.instanceId===undefined)return;
    const seat=seats[e.instanceId];
    if(Math.hypot(camera.position.x-seat.x,camera.position.z-seat.z)>4.2)return;
    e.stopPropagation();
    const state=useAppStore.getState();
    if (state.departure === "find-seat" && seat.x === -18.7 && seat.z > 0) {
      if (state.nearAssignedSeat) state.sitAssignedSeat();
      else state.guideBoarding();
    }
    else if(state.departure==="cruise" && !state.seatAt) state.setSeatAt({x:seat.x,z:seat.z});
  };
  return <instancedMesh ref={mesh} args={[geometry, undefined, seats.length]} onClick={sit}>
    <meshStandardMaterial vertexColors roughness={.57} metalness={.055} />
  </instancedMesh>;
}

/** CC0 Poly Haven chair, normalized once and rendered with two diffuse maps.
 * Geometry and textures are shared by every chair; no costly normal/ARM maps. */
export function ImportedLoungeChair({x,z,ry}:{x:number;z:number;ry:number}) {
  const {scene}=useGLTF("/models/lounge-chair/lounge-chair.glb");
  const {camera}=useThree();
  const parts=useMemo(()=>{
    scene.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(scene),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
    const scale=1.28/size.y,out:{geometry:THREE.BufferGeometry;map:THREE.Texture|null;color:string}[]=[];
    scene.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      const m=o.material as THREE.MeshStandardMaterial;
      const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);
      geometry.translate(-center.x,-box.min.y,-center.z);geometry.scale(scale,scale,scale);
      out.push({geometry,map:m.map,color:m.name.includes("pillow")?"#e7d9bf":"#c5a27c"});
    });return out;
  },[scene]);
  useEffect(()=>()=>parts.forEach(p=>p.geometry.dispose()),[parts]);
  return <group position={[x,-.99,z]} rotation={[0,ry,0]} onClick={(e:ThreeEvent<MouseEvent>)=>{
    if(e.delta>6||Math.hypot(camera.position.x-x,camera.position.z-z)>3.5)return;
    e.stopPropagation();useAppStore.getState().setSeatAt({x,z});
  }}>
    {parts.map((p,i)=><mesh key={i} geometry={p.geometry}><meshLambertMaterial map={p.map} color={p.color}/></mesh>)}
  </group>;
}

