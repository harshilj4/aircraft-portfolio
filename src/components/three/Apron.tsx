import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useAppStore } from "@/stores/useAppStore";
import { useCanvasTexture } from "@/lib/canvasTexture";

export const HANGAR = { left: -30, right: -2.5, entrance: 11, rear: 28.45 };

export function blocksHangar(x: number, z: number) {
  const radius = .26;
  if (z < HANGAR.entrance - radius) return false;
  return Math.abs(x - HANGAR.left) < radius || Math.abs(x - HANGAR.right) < radius ||
    (x > HANGAR.left && x < HANGAR.right && Math.abs(z - HANGAR.rear) < radius);
}

/** Static airfield architecture is batched by lighting type, including glazing and lamps. */
export function Airfield({ boardingX, runway }: { boardingX: number; runway: boolean }) {
  const batches = useMemo(() => {
    const solid: THREE.BufferGeometry[] = [], lit: THREE.BufferGeometry[] = [];
    function box(x:number,y:number,z:number,w:number,h:number,d:number,color:string,bright=false,tilt=0,heading=0) {
      // Set buildings back from the runway during the low tracking shot.
      if (runway && z <= -55.5) z -= 12;
      const geo = new THREE.BoxGeometry(w,h,d);
      geo.rotateZ(tilt); geo.rotateY(heading); geo.translate(x,y,z);
      const rgb = new THREE.Color(color);
      const colors = new Float32Array(geo.attributes.position.count * 3);
      for (let i=0;i<colors.length;i+=3) rgb.toArray(colors,i);
      geo.setAttribute("color",new THREE.BufferAttribute(colors,3));
      (bright ? lit : solid).push(geo);
    }
    if (!runway) {
    // Clear-span hangar with an open apron door, corrugated side returns and roof trusses.
    for (const z of [11,18,23,28]) {
      for (const x of [HANGAR.left,HANGAR.right]) {
        box(x,3.55,z,.23,7.1,.32,"#263744");
        box(x,3.55,z,.42,7.1,.07,"#58656e");
      }
      for (const y of [6.2,7]) box(-16.25,y,z,27.5,.16,.23,"#626d77");
      for (let i=0;i<21;i++) box(-29.3+i*1.28,6.6,z,1.52,.09,.11,"#687680",false,i%2?.55:-.55);
      for (const x of [-24,-16.25,-8.5]) {
        box(x,6.11,z,3.2,.11,.24,"#414e59");
        box(x,6.045,z,2.92,.034,.143,"#ffe4be",true);
      }
    }
    box(-16.25,7.19,19.5,28.5,.22,18,"#283541");
    // Metal side liners with a concrete plinth and glazed clerestory bays.
    for (const x of [HANGAR.left,HANGAR.right]) {
      box(x,.62,19.7,.25,1.24,17.5,"#777f7f");
      box(x,2.65,19.7,.19,2.82,17.5,"#546575");
      box(x,5.98,19.7,.19,2.28,17.5,"#43525e");
      box(x,4.52,19.7,.19,.95,17.5,"#192e44");
      for (const height of [1.27,3.94,5.01,6.78]) box(x,height,19.7,.30,.10,17.5,"#8796a1");
      for (let i=0; i<32; i++) box(x,2.58,11.23+i*.54,.24,2.62,.031,"#778591");
      for (let i=0; i<15; i++) {
        box(x,4.52,11.65+i*1.14,.26,.96,.057,"#9aa6b0");
        // A narrow light reflection across each second pane.
        if (i % 2 === 0) box(x,4.72,12.17+i*1.14,.226,.16,.78,"#58788e",true);
      }
    }
    const rear = HANGAR.rear;
    box(-16.25,3.46,rear,27.5,6.92,.19,"#586976");
    box(-16.25,.54,rear-.14,27.4,1.08,.12,"#68757b");
    box(-16.25,5.37,rear-.131,27.35,1.13,.07,"#344a60");
    for (let i=0; i<20; i++) box(-29.6+i*1.4,5.37,rear-.194,.073,1.14,.09,"#91a0a9");
    for (const x of [-24.3,-16.25,-8.1]) {
      box(x,1.79,rear-.12,5.42,3.56,.16,"#657582");
      box(x,3.59,rear-.20,5.62,.14,.18,"#262f3c");
      for (let i=0; i<12; i++) box(x,.26+i*.286,rear-.22,5.3,.024,.051,"#434f5b");
      box(x,3.90,rear-.30,.62,.16,.30,"#343f49");
      box(x,3.82,rear-.45,.51,.08,.02,"#ffc679",true);
    }
    box(-4.17,1.03,rear-.18,1.15,2.06,.18,"#253743");
    box(-4.17,1.51,rear-.29,.63,.58,.03,"#597689");
    box(-4.17,2.25,rear-.24,1,.20,.15,"#9ebea9",true);
    // Equipment station and wheel racks, outside the marked walking lane.
    for (const x of [-26.8,-6.15]) {
      box(x,.4,24.6,3.54,.71,.85,"#374a57");
      box(x,.81,24.6,3.7,.14,1.02,"#8d8174");
      box(x,.49,24.11,3.25,.09,.035,"#82919b");
      box(x-1.1,1.02,24.6,.82,.29,.58,"#c48145");
      box(x-.04,.96,24.7,.58,.17,.44,"#bec4c3");
      box(x+1.2,1.19,24.73,.67,.65,.65,"#58666f");
      for (const offset of [-1.52,1.52]) box(x+offset,.139,24.6,.22,.24,.81,"#222c33");
      box(x,.017,23.37,4.10,.015,.075,"#d2ad61");
      box(x-2.09,.017,24.5,.075,.015,2.32,"#d2ad61");
      box(x+2.09,.017,24.5,.075,.015,2.32,"#d2ad61");
    }
    box(-18.5,6.05,18,23,.1,.15,"#384550");
    }
    // Glazed FBO, projecting canopy, gates and a control tower across the runway.
    box(-15,3,-75,75,6,9,"#53606b");
    box(-15,4,-70.4,74,2.4,.12,"#233847");
    box(-15,5.8,-69.5,78,.35,4.1,"#adb5b4");
    for(let i=0;i<58;i++) {
      box(-51+i*1.27,4,-70.2,.08,2.5,.16,"#a4a7a5");
      if(i%7<4) box(-50.6+i*1.27,4.45,-70.32,.9,.2,.035,"#f4ca8b",true);
    }
    // Glazed control tower with a cantilevered observation deck and antennas.
    const tower = 3;
    box(tower,7.5,-62,2.8,15,3.1,"#d2cbb8");
    box(tower-.63,7.5,-60.4,.65,15,.12,"#405870");
    for(const [y,w,h,c] of [[13.3,4.2,.55,"#394a60"],[13.8,6.8,.64,"#e4d5bf"],
      [14.23,7.6,.35,"#33455b"],[15.5,6.95,2.44,"#29425c"],[16.8,8.1,.35,"#eadac0"],[17.14,5.4,.35,"#394a60"]] as const)
      box(tower,y,-62,w,h,w*.76,c);
    for(let n=-3;n<=3;n++){
      box(tower+n,15.5,-59.33,.077,2.44,.055,"#ded6c3");
      box(tower+n,14.55,-59.31,.86,.087,.06,"#ffcd7e",true);
    }
    for(const offset of [-2.2,.4,2]) {
      const top=offset===.4?21.6:19;
      box(tower+offset,(top+17)/2,-62,.081,top-17,.081,"#334459");
      box(tower+offset,top,-62,.16,.22,.16,"#ff7344",true);
    }
    // Continue the terminal alongside the takeoff roll.
    for(const start of [-182,-118,29]){
      box(start+31,3.65,-82,62,7.3,11,"#87929e");
      box(start+31,4.4,-76.3,62,5.3,.24,"#294761");
      for(let j=0;j<20;j++){
        const x=start+1.55+j*3.1;
        box(x,4.4,-76.1,2.94,4.55,.16,j%4===0?"#586e81":"#46637b");
        box(x,4.4,-76,.11,4.6,.16,"#bdd1d7",false,j%2===0?.58:-.58);
        box(x,5.4,-75.91,2.62,.095,.1,j%3?"#ffdb9f":"#fff0d9",true);
        const y=7.42+Math.sin(j*.45)*.66;
        // A closed fascia under each raised roof bay keeps the sky out of the glazing.
        const fascia = y + .45 - 6.7;
        box(x,6.7+fascia/2,-78,3.1,fascia,4.4,"#52677a");
        box(x,y+.45,-79,3.24,.49,10.2,"#d0cfc9",false,Math.cos(j*.45)*.096);
      }
      for(let j=0;j<4;j++){
        const x=start+8+j*15;
        box(x,2.8,-72,2.7,1.9,8.5,"#d7d5ca");
        box(x,3,-67.7,2.3,.86,.16,"#294761");
        box(x,.98,-68,.92,1.93,1.23,"#384554");
      }
    }
    // The apron stops at z=-95. Carry the landscape under the terminal and
    // beyond the farthest fog range, including the runway camera's setback.
    box(-90,-.58,-255,1600,1,1040,"#637466");
    box(-90,-.17,-95,950,.32,11,"#718062");
    box(-90,-.13,-101.8,950,.24,2.6,"#424d55");
    // Connected city blocks. The space between the raised lots forms streets.
    // All layers share the ground transform and the same two draw batches.
    box(-90,-.15,-179,920,.24,153,"#48545a");
    for(let row=0;row<5;row++){
      const z=-114-row*23;
      for(let i=0;i<20;i++){
        const x=-390+i*33+(row%2)*5;
        const n=i+row*37;
        const park=row>0 && n%7===2;
        box(x,.035,z,30,.2,20,park?"#5d775f":n%3?"#788181":"#87908b");
        if(park) continue;
        for(let j=0;j<3;j++){
          const k=n*3+j;
          const bx=x+(j-1)*9.5, bz=z+Math.sin(k*5.4)*3.6;
          const w=6.4+(k%3), d=7+(k%5);
          const h=2.4+(row===0?1:.68)*(1+Math.sin(k*1.94))*(3.6+2.5*Math.cos(k*.32));
          box(bx,.16,bz,w+1.1,.12,d+1.1,"#44515a");
          box(bx,h/2+.2,bz,w,h,d,k%3?"#687f91":"#8c9fa8");
          if(k%3===0) box(bx,h+.68,bz,2.4,1,2.4,"#566a77");
        }
      }
    }
    // The observation tower sits in a plaza between the first two rows.
    box(69,.18,-125,8,.5,3.6,"#657481");
    box(69,14,-125,1,28,1,"#697e8a");
    box(69,24,-125,4.1,1.8,4.1,"#47586b");
    box(69,25.2,-125,3.4,.65,3.4,"#ccd3d2");
    box(69,31,-125,.24,8,.24,"#663d39");
    box(69,35.1,-125,.36,.36,.36,"#fb6950",true);
    for(const z of [-55,-26])box(-118,.001,z,580,.018,10,"#797d58");
    for(let i=-17;i<11;i++){
      const x=i*14;
      box(x,.012,-32.2,.38,.03,.65,"#f3e4bf");
      if(i%3===0){
        box(x,.52,-52,2.6,.91,.22,"#16232b");
        box(x,.52,-51.86,2.35,.74,.05,"#efb43f",true);
      }
    }
    // Painted touchdown stripes and tire scuffs give the tracking shot scale.
    for(const side of [-1,1]){
      for(let n=0;n<5;n++)box(10,.03,-41+side*(1.1+n*1.14),11,.018,.68,"#ece9d9");
      for(let n=0;n<6;n++)box(-38+n*4,.021,-41+side*(.95+n*.063),96-n*7,.009,.045,"#19222b");
    }
    // Buildings and ground equipment beyond the active stand.
    for (const [x,z,width] of [[-77,-63,28],[58,-66,24],[109,-81,32]]) {
      box(x,3.25,z,width,6.5,12,"#455465");
      box(x,6.7,z,width+.42,.36,12.64,"#78848e");
      for (const side of [-1,1]) {
        const doorX=x+side*width*.25;
        box(doorX,2.2,z+6.05,width*.4,4.3,.125,"#24323f");
        box(doorX,4.84,z+6.14,1.6,.13,.20,"#eecb94",true);
      }
    }
    for(let i=-25;i<14;i++) box(i*9,.027,-41,3.9,.014,.17,"#e8e4d9");
    if (!runway) {
    for(let i=-12;i<12;i++) {
      box(i*8,.012,4.5,.026,.01,61,"#41464c");
      box(-20,.012,i*7,155,.011,.032,"#41464c");
    }
    for(let i=0;i<14;i++) {
      box(-33+i*4,.08,-14,.09,.09,.09,"#699de1",true);
      box(-14+i*.55,.025,-2,.28,.015,.085,"#e5ad55");
    }
    for(const [x,z] of [[-9.8,0],[1.6,1.08],[1.6,-1.08]]) box(x,.036,z,.96,.012,.58,"#30343b");

    // Mark a pedestrian route from the hangar to the jet's forward stair.
    const forward = new THREE.Vector2(boardingX + 19.5, -15.8).normalize();
    for (let i = 1; i <= 8; i++) {
      const fraction = i / 9;
      const x = -19.5 + (boardingX + 19.5) * fraction;
      const z = 21 - 15.8 * fraction;
      for (const side of [-1, 1]) {
        const tipToEndX = -forward.x*.34 + forward.y*side*.36;
        const tipToEndZ = -forward.y*.34 - forward.x*side*.36;
        const angle = Math.atan2(-tipToEndZ, tipToEndX);
        box(x+tipToEndX/2,.024,z+tipToEndZ/2,.5,.008,.08,"#d1ad63",false,0,angle);
      }
    }
    for (const offset of [-1,1]) {
      box(boardingX+offset*1.24,.032,5.9,.075,.012,2.15,"#e4bf73");
      box(boardingX+offset*1.13,.032,6.94,.3,.012,.075,"#e4bf73");
    }
    // The gate has its own clear walkway, cone line, and painted safety border.
    for(const side of [-1,1]){
      const x=-19.5+(boardingX+19.5)*.5+side*1.39;
      const z=13.1+side*.90;
      box(x,.024,z,18.65,.01,.046,"#efe9cf",false,0,Math.atan2(15.8,boardingX+19.5));
      for(const step of [0,1,2]){
        const cx=boardingX-1.7-step*3.3+side*1.84,cz=7.9+step*5.09+side*1.2;
        box(cx,.045,cz,.32,.07,.32,"#292d37");
        box(cx,.164,cz,.175,.22,.175,"#ed6422");
        box(cx,.296,cz,.129,.08,.129,"#ffeccc");
        box(cx,.41,cz,.083,.15,.083,"#f67b2b");
      }
    }
    // Ground service vehicle, ramp floodlights and marked equipment bay.
    for (const x of [-19,6,15]) {
      box(x,3.1,-17,.11,6.2,.11,"#555f69");
      box(x,6.14,-16.75,.66,.24,.52,"#53606c");
      box(x,6.07,-16.47,.54,.115,.035,"#ffdfaa",true);
    }
    box(10,.021,9,7,.012,.085,"#889497");
    box(10,.021,14,7,.012,.085,"#889497");
    box(13.5,.021,11.5,.085,.012,5,"#889497");
    box(9.5,.56,11.3,3.4,.25,1.5,"#2e3841");
    box(8.17,1.12,11.3,1.05,1.08,1.46,"#d4d8d3");
    box(8.43,1.46,12.04,.5,.37,.02,"#263c48");
    box(7.632,1.43,11.3,.026,.33,1.16,"#263c48");
    box(10,1.25,11.3,2.47,1.03,1.36,"#879ca5");
    box(10,1.06,11.993,2.35,.092,.018,"#d2a75d");
    for(const x of [8.24,10.55]) for(const z of [10.61,11.99]) {
      const wheel=new THREE.CylinderGeometry(.37,.37,.25,12,1);
      wheel.rotateX(Math.PI/2);
      const geometry=wheel.toNonIndexed();
      // Keep the service vehicle's round wheels in the same indexed batch.
      geometry.setIndex(Array.from({length:geometry.attributes.position.count},(_,i)=>i));
      geometry.translate(x,.38,z);
      const rgb = new THREE.Color("#21272b");
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
      geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
      solid.push(geometry);
      wheel.dispose();
    }
    for (const x of [6.85,13.12]) for (const z of [9.4,13.64]) {
      box(x,.06,z,.30,.07,.30,"#292a2b");
      box(x,.21,z,.18,.25,.18,"#b56b3a");
      box(x,.31,z,.145,.09,.145,"#f1debb");
      box(x,.40,z,.088,.10,.088,"#b56b3a");
    }
    }
    const result = [mergeGeometries(solid),mergeGeometries(lit)];
    [...solid,...lit].forEach(g=>g.dispose());
    return result;
  },[boardingX,runway]);
  useEffect(()=>()=>batches.forEach(g=>g.dispose()),[batches]);
  const paint = useCanvasTexture((c,w,h)=>{
    c.clearRect(0,0,w,h);c.fillStyle="#e5bb79";c.textAlign="center";c.textBaseline="middle";
    c.font="bold 60px Arial";c.fillText("HJ 01",w/2,h*.55);
    c.strokeStyle="#c7a470";c.lineWidth=4;c.strokeRect(6,6,w-12,h-12);
  },256,96,[]);
  useEffect(()=>()=>paint.dispose(),[paint]);
  return <><mesh geometry={batches[0]}><meshStandardMaterial vertexColors roughness={.86}/></mesh>
    <mesh geometry={batches[1]}><meshBasicMaterial vertexColors toneMapped={false}/></mesh>
    {!runway && <mesh position={[boardingX,.045,8.5]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[2.2,.86]}/><meshBasicMaterial map={paint} transparent depthWrite={false}/></mesh>}
  </>;
}

export function ApronSurface() {
  const asphalt = useCanvasTexture((ctx, width, height) => {
    const tile = ctx.createImageData(width, height);
    let seed = 71;
    for (let i = 0; i < tile.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const grit = (seed >>> 27) - 16;
      tile.data[i] = 92 + grit;
      tile.data[i + 1] = 98 + grit;
      tile.data[i + 2] = 104 + grit;
      tile.data[i + 3] = 255;
    }
    ctx.putImageData(tile, 0, 0);
  }, 128, 128, []);
  useEffect(() => {
    asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
    asphalt.repeat.set(220,64);
    asphalt.anisotropy = 4;
    return () => asphalt.dispose();
  }, [asphalt]);
  return <mesh position={[-90,-.03,0]} rotation={[-Math.PI/2,0,0]}>
    <planeGeometry args={[650,190]} />
    <meshLambertMaterial map={asphalt} color="#ccd1d3" />
  </mesh>;
}

export function BoardingMarker({ x, open }: { x: number; open: boolean }) {
  const sign = useRef<THREE.Sprite>(null!);
  useFrame(({ camera, size }) => {
    const distance = camera.position.distanceTo(sign.current.position);
    const halfFov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2);
    const scale = distance * Math.tan(halfFov) * (size.width < 640 ? 103 : 125) / size.height;
    sign.current.scale.set(2.65*scale,scale,1);
    sign.current.material.opacity = THREE.MathUtils.smoothstep(distance,1.7,3.5);
  });
  const marker = useCanvasTexture((ctx, width, height) => {
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle = "#f8d794";
    ctx.beginPath(); ctx.roundRect(43,8,170,46,11); ctx.fill();
    ctx.strokeStyle = "#e6ba6c"; ctx.lineWidth=2; ctx.stroke();
    ctx.fillStyle = "#162435"; ctx.font = "bold 23px sans-serif"; ctx.textAlign="center";
    ctx.fillText(open ? "WALK UP" : "BOARD HERE",128,39);
    ctx.fillStyle = "#f8d794";
    ctx.beginPath(); ctx.moveTo(110,65); ctx.lineTo(146,65); ctx.lineTo(128,88); ctx.closePath(); ctx.fill();
  },256,96,[open]);
  const glow = useCanvasTexture((ctx, width, height) => {
    const paint=ctx.createRadialGradient(width/2,height/2,0,width/2,height/2,width/2);
    paint.addColorStop(0,"rgba(255,194,102,0.45)");
    paint.addColorStop(1,"rgba(255,194,102,0)");
    ctx.fillStyle=paint;ctx.fillRect(0,0,width,height);
  },64,64,[]);
  useEffect(()=>()=>marker.dispose(),[marker]);
  useEffect(()=>()=>glow.dispose(),[glow]);
  return <>
    <sprite ref={sign} position={[x,3.64,1.38]} onClick={e=>{if(e.delta<7) useAppStore.getState().guideBoarding();}} scale={[2.65,1,1]}>
      <spriteMaterial map={marker} depthWrite={false} transparent toneMapped={false} />
    </sprite>
    <mesh position={[x,.048,2.98]} rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[4.2,6.3]} />
      <meshBasicMaterial map={glow} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  </>;
}

export function StandShadow() {
  const map = useCanvasTexture((ctx,w,h) => {
    const shadow = (x:number,z:number,sx:number,sz:number,alpha:number) => {
      ctx.save();
      ctx.translate(x,z);ctx.scale(sx,sz);
      const fill=ctx.createRadialGradient(0,0,0,0,0,1);
      fill.addColorStop(0,`rgba(14,21,29,${alpha})`);
      fill.addColorStop(.55,`rgba(14,21,29,${alpha*.62})`);
      fill.addColorStop(1,"rgba(14,21,29,0)");
      ctx.fillStyle=fill;ctx.fillRect(-1,-1,2,2);ctx.restore();
    };
    shadow(w*.49,h*.51,w*.51,h*.235,.73);
    shadow(w*.64,h*.47,w*.18,h*.46,.26);
    shadow(w*.076,h*.50,w*.045,h*.075,.94);
    shadow(w*.527,h*.382,w*.05,h*.10,.85);
    shadow(w*.527,h*.618,w*.05,h*.10,.85);
  },256,128,[]);
  useEffect(()=>()=>map.dispose(),[map]);
  return <mesh position={[0,.032,0]} rotation={[-Math.PI/2,0,0]}>
    <planeGeometry args={[29,11]}/>
    <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false}/>
  </mesh>;
}

/** Curved leaf measured against the CRJ skin at the forward door station. */
export function DoorLeaf() {
  const geometry=useMemo(()=>{
    const positions:number[]=[],indices:number[]=[];
    const offsets=[.743,.868,.971,1.028,1.084,1.103,1.12,1.11,1.092,1.05,.994,.909,.806];
    offsets.forEach((z,i)=>{
      const t=i/(offsets.length-1), inset=i===0||i===offsets.length-1?.073:0;
      const y=t*1.56, skin=z-1.05+.008;
      const left=inset, right=.86-inset;
      positions.push(left,y,skin,right,y,skin,left,y,skin-.05,right,y,skin-.05);
      if(i) {
        const a=4*(i-1), b=4*i;
        indices.push(a,a+1,b,b,a+1,b+1, a+2,b+2,a+3,b+2,b+3,a+3);
        indices.push(a,b,a+2,b,b+2,a+2, a+1,a+3,b+1,b+1,a+3,b+3);
      }
    });
    const top=4*(offsets.length-1);
    indices.push(0,2,1,1,2,3,top,top+1,top+2,top+1,top+3,top+2);
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;
  },[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry}><meshStandardMaterial side={THREE.DoubleSide} color="#2e3742" metalness={.08} roughness={.71}/></mesh>;
}
