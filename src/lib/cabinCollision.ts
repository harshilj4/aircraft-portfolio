/** Floor footprints of the actual furniture. Player radius gives safe clearance
 * around chair arms and table edges while retaining a continuous centre aisle. */
interface Obstacle { x:number; z:number; hx:number; hz:number; height:number }
export const CABIN_DIVIDER_X = -15.3;
export const LOUNGE_SEAT_ROWS = [-18.7, -16.05];
export const CABIN_BENCHES = [
  { x: -3.90, z: -2.13, length: 2.23, fabric: "#476970" },
  { x: 5.65, z: -2.13, length: 1.46, fabric: "#aa947c" },
] as const;
export const CABIN_TABLES = [
  { x: -5.47, z: -2.17 },
  { x: 4.51, z: -2.1 },
] as const;
export const AFT_GALLEY = { x: 18.47, z: 2.16 };
export const cabinObstacles: Obstacle[] = [
  ...LOUNGE_SEAT_ROWS.flatMap(x=>[-1.75,1.75].map(z=>({x,z,hx:.58,hz:.57,height:1.75}))),
  ...[-1.75,1.75].map(z=>({x:-17.4,z,hx:.56,hz:.43,height:.78})),
  ...[-2.0,2.0].map(z=>({x:CABIN_DIVIDER_X,z,hx:.105,hz:.69,height:3.6})),
  ...[9.37,11.83].map(x=>({x,z:1.68,hx:.55,hz:.54,height:1.75})),
  {x:10.6,z:1.67,hx:.74,hz:.45,height:.49},
  {x:-1.2,z:2.16,hx:1.25,hz:.46,height:.81},
  {x:5.5,z:2.16,hx:1.12,hz:.40,height:.78},
  ...CABIN_BENCHES.map(({x,z,length})=>({x,z,hx:length/2,hz:.47,height:1.32})),
  ...CABIN_TABLES.map(({x,z})=>({x,z,hx:.33,hz:.34,height:.8})),
  {...AFT_GALLEY,hx:.91,hz:.41,height:.87},
];
export function blocksCabinPosition(x:number,z:number,jumpHeight=0) {
  const radius=.19;
  for(const b of cabinObstacles) {
    if(jumpHeight>b.height+.02)continue;
    if(Math.abs(x-b.x)<b.hx+radius&&Math.abs(z-b.z)<b.hz+radius)return true;
  }
  return false;
}
