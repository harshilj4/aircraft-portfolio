"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useCursor } from "@react-three/drei";
import { EXHIBIT_WALL_Z, type CabinExhibit } from "@/data/cabinExhibits";
import { wrapText } from "@/lib/canvasTexture";
import { useAppStore } from "@/stores/useAppStore";

export const cabinLookGesture = { distance: 0 };
const TILE_WIDTH = 512;
const TILE_HEIGHT = 300;
const COLUMNS = 2;

function drawTile(ctx: CanvasRenderingContext2D, tile: CabinExhibit, i: number, poster?: HTMLImageElement) {
  const role = "role" in tile.destination;
  ctx.save();
  ctx.translate((i%COLUMNS)*TILE_WIDTH,Math.floor(i/COLUMNS)*TILE_HEIGHT);
  ctx.beginPath();
  ctx.rect(0,0,TILE_WIDTH,TILE_HEIGHT);
  ctx.clip();
  const accent = role ? "#ffda96" : "#a8f4dc";
  ctx.fillStyle = "#102033";
  ctx.fillRect(0,0,TILE_WIDTH,TILE_HEIGHT);
  const demo = tile.poster?.includes("/demo-");
  if (poster) {
    // Fit the source. The local YouTube previews have 4:3 frames around 16:9 artwork.
    const h = demo ? poster.width*9/16 : poster.height;
    const sy = (poster.height-h)/2;
    const w = poster.width;
    const fill = TILE_WIDTH/w;
    ctx.globalAlpha = .25;
    ctx.drawImage(poster,0,sy,w,h,0,(169-h*fill)/2,TILE_WIDTH,h*fill);
    ctx.globalAlpha = 1;
    const factor = Math.min(366/w,169/h);
    ctx.drawImage(poster,0,sy,w,h,(TILE_WIDTH-w*factor)/2,(169-h*factor)/2,w*factor,h*factor);
  }
  ctx.fillStyle = "#122337";
  ctx.fillRect(0,169,TILE_WIDTH,131);
  ctx.fillStyle = accent;
  ctx.fillRect(0,169,TILE_WIDTH,4);
  ctx.textBaseline = "top";
  ctx.font = "600 21px system-ui";
  const label = tile.label.split(/ · | — /)[0];
  ctx.fillText(label,19,181,465);
  ctx.fillStyle = "#fff9ec";
  ctx.font = "700 31px system-ui";
  wrapText(ctx,tile.title,19,213,474,35,2);
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.arc(470,40,27,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = "#122337"; ctx.font = "bold 34px Arial";
  ctx.fillText("↗",456,21);
  ctx.restore();
}

/** One material, texture and raycast mesh for a complete display bank. */
export default function CabinDisplayWall({ tiles }: { tiles: CabinExhibit[] }) {
  const [hovered, setHovered] = useState(false);
  const frames = useRef<THREE.InstancedMesh>(null!);
  useCursor(hovered);
  const select = useAppStore(s => s.openCabinExhibit);
  useLayoutEffect(() => {
    const frame = new THREE.Object3D();
    tiles.forEach((tile,i) => {
      frame.position.set(tile.x,tile.y,tile.side*(EXHIBIT_WALL_Z+.058));
      frame.scale.set(tile.width+.045,tile.height+.026,.105);
      frame.updateMatrix();
      frames.current.setMatrixAt(i,frame.matrix);
    });
    frames.current.instanceMatrix.needsUpdate = true;
    frames.current.computeBoundingSphere();
  }, [tiles]);
  const { canvas, geometry, texture } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = TILE_WIDTH * COLUMNS;
    canvas.height = TILE_HEIGHT * Math.ceil(tiles.length/COLUMNS);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const positions: number[] = [], uv: number[] = [], indices: number[] = [];
    const ctx = canvas.getContext("2d")!;
    tiles.forEach((tile,i) => {
      const w=tile.width/2, h=tile.height/2, right=-tile.side;
      const z=tile.side*EXHIBIT_WALL_Z;
      positions.push(tile.x-w*right,tile.y-h,z, tile.x+w*right,tile.y-h,z,
        tile.x+w*right,tile.y+h,z, tile.x-w*right,tile.y+h,z);
      const l=((i%COLUMNS)*TILE_WIDTH+1)/canvas.width;
      const r=((i%COLUMNS+1)*TILE_WIDTH-1)/canvas.width;
      const t=1-(Math.floor(i/COLUMNS)*TILE_HEIGHT+1)/canvas.height;
      const b=1-((Math.floor(i/COLUMNS)+1)*TILE_HEIGHT-1)/canvas.height;
      uv.push(l,b,r,b,r,t,l,t);
      const p=i*4;
      indices.push(p,p+1,p+2,p,p+2,p+3);
      drawTile(ctx,tile,i);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    return {canvas,geometry,texture};
  }, [tiles]);
  useEffect(() => {
    let active = true;
    // A poster changes just one tile, but uploading refreshes the entire atlas.
    // Flush once per batch, with a bounded wait if an image loads slowly.
    let pending = tiles.filter(tile => tile.poster).length;
    let timer: number | undefined;
    let dirty = false;
    const flush = () => {
      window.clearTimeout(timer);
      timer = undefined;
      if (active && dirty) texture.needsUpdate = true;
      dirty = false;
    };
    const settled = () => {
      if (!active) return;
      if (--pending === 0) flush();
      else if (dirty && timer === undefined) timer = window.setTimeout(flush, 100);
    };
    const ctx = canvas.getContext("2d")!;
    for (const [i,tile] of tiles.entries()) {
      if (!tile.poster) continue;
      const image = new Image();
      image.decoding = "async";
      image.onerror = settled;
      image.onload = () => {
        if (!active) return;
        drawTile(ctx,tile,i,image);
        dirty = true;
        settled();
      };
      image.src = tile.poster;
    }
    return () => { active=false; window.clearTimeout(timer); geometry.dispose(); texture.dispose(); };
  },[canvas,geometry,texture,tiles]);
  return <>
    <instancedMesh ref={frames} args={[undefined,undefined,tiles.length]}>
      <boxGeometry args={[1,1,1]} />
      <meshStandardMaterial color="#a48f70" metalness={.28} roughness={.51} />
    </instancedMesh>
    <mesh geometry={geometry} onPointerOver={e=>{e.stopPropagation();setHovered(true);}}
    onPointerOut={()=>setHovered(false)} onClick={e=>{
      e.stopPropagation();
      if (e.delta > 6 || cabinLookGesture.distance > 7 || e.faceIndex == null) return;
      const tile = tiles[Math.floor(e.faceIndex/2)];
      if (tile) select(tile.key);
    }}>
    <meshBasicMaterial map={texture} toneMapped={false}/>
    </mesh>
  </>;
}
