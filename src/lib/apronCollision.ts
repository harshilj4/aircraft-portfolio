export const HANGAR = { left: -30, right: -2.5, entrance: 11, rear: 28.45 };
export const DOOR_X = -9.25, STAIRS_END = 5.2;
const clearance = .28;
type Point = { x: number; z: number };
function box(x: number,z: number,w: number,d: number) {
  const dx=w/2+clearance, dz=d/2+clearance;
  return {left:x-dx,right:x+dx,front:z-dz,back:z+dz};
}

const walls = [
  ...[HANGAR.left,HANGAR.right].map(x=>box(x,19.7,.42,17.8)),
  box(-16.25,HANGAR.rear,27.5,.98),
  ...[-26.8,-6.15].map(x=>box(x,24.6,3.7,1.02)),
  box(9.43,11.3,3.64,1.65), // body, cab and wheels
  // Overlapping strips follow the sweep of the parked wing and its upturned tip.
  box(1.5,5.95,2.55,1.9), box(2.22,7.42,2.34,1.65), box(2.96,8.78,1.94,1.5),
];
for (const side of [-1,1]) {
  for (let i=0;i<3;i++) walls.push(box(DOOR_X-1.7-i*3.3+side*1.84,7.9+i*5.09+side*1.2,.32,.32));
  for (const z of [9.4,13.64]) walls.push(box(6.85,z,.30,.30));
}

// Segment against expanded footprints, also used by the automatic walk.
export function clearPath(x:number,z:number,endX:number,endZ:number) {
  const dx=endX-x,dz=endZ-z;
  for(const b of walls) {
    if (Math.max(x,endX)<b.left || Math.min(x,endX)>b.right ||
        Math.max(z,endZ)<b.front || Math.min(z,endZ)>b.back) continue;
    if (!dx || !dz) return false;
    const x0=(b.left-x)/dx,x1=(b.right-x)/dx;
    const z0=(b.front-z)/dz,z1=(b.back-z)/dz;
    if(Math.max(0,Math.min(x0,x1),Math.min(z0,z1))<=Math.min(1,Math.max(x0,x1),Math.max(z0,z1))) return false;
  }
  return true;
}

// A small visibility graph gives every obstacle corner a route to the stairs.
// Build it once, only if the direct path is obstructed.
const foot = {x:DOOR_X,z:STAIRS_END};
function makeRoutes() {
  const points: Point[]=[foot];
  for(const b of walls) {
    for(const x of [b.left-.08,b.right+.08]) for(const z of [b.front-.08,b.back+.08]){
      if(x>=-32 && x<=12 && z>=STAIRS_END && z<=30 && clearPath(x,z,x,z)) points.push({x,z});
    }
  }
  const cost=points.map((_,i)=>i===0 ? 0 : Infinity);
  const done=new Set<number>();
  for(;;) {
    let next=-1,best=Infinity;
    for(let i=0;i<points.length;i++) if(!done.has(i)&&cost[i]<best){next=i;best=cost[i];}
    if(next<0)break;
    done.add(next);
    const a=points[next];
    points.forEach((b,i)=>{
      if(done.has(i))return;
      const distance=best+Math.hypot(b.x-a.x,b.z-a.z);
      if(distance<cost[i] && clearPath(a.x,a.z,b.x,b.z)) cost[i]=distance;
    });
  }
  return {points,cost};
}
let routes: ReturnType<typeof makeRoutes> | undefined;
export function nextBoardingPoint(x:number,z:number) {
  if(clearPath(x,z,foot.x,foot.z)) return foot;
  const {points,cost}=routes ??= makeRoutes();
  let best=Infinity, target:Point|undefined;
  for(let i=1;i<points.length;i++){
    const p=points[i], distance=Math.hypot(x-p.x,z-p.z);
    if(distance<.025 || distance+cost[i]>=best || !clearPath(x,z,p.x,p.z))continue;
    best=distance+cost[i];
    target=p;
  }
  return target;
}
