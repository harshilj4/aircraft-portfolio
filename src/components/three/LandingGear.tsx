import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export const MAIN_GEAR_X = .78;

const stations = [
  { x: -12.31, y: -1.03, z: 0, length: .755, tire: .245, width: .105, fold: 0 },
  { x: MAIN_GEAR_X, y: -1.18, z: 1.3, length: .56, tire: .29, width: .13, fold: 1 },
  { x: MAIN_GEAR_X, y: -1.18, z: -1.3, length: .56, tire: .29, width: .13, fold: -1 },
] as const;

function GearStation({ station, film }: {
  station: typeof stations[number]; film: MutableRefObject<number>;
}) {
  const strut = useRef<THREE.Group>(null!);
  const axle = useRef<THREE.Group>(null!);
  const left = useRef<THREE.Group>(null!);
  const right = useRef<THREE.Group>(null!);
  const main = station.fold !== 0;
  const doorWidth = main ? .25 : .175;
  const doorLength = main ? .76 : 1.13;
  useFrame(() => {
    const t = film.current;
    const fold = THREE.MathUtils.smoothstep(t, main ? 6.15 : 6.38, main ? 8.03 : 8.19);
    const seal = THREE.MathUtils.smoothstep(t, 8.19, 8.92);
    const access = (1 - seal) * (.91 + .31 * THREE.MathUtils.smoothstep(t,5.67,6.25));
    left.current.rotation.x = access;
    right.current.rotation.x = -access;
    strut.current.rotation.x = station.fold * fold * 1.61;
    strut.current.rotation.z = main ? fold * .15 : fold * 1.65;
    strut.current.position.y = fold * .23;
    strut.current.visible = seal < .97;
    // After liftoff the tyres coast down as the struts fold.
    const coast = Math.max(0, t - 5.1);
    const distance = 1.83 * Math.min(t, 5.1) ** 2 + 3.66 * 5.1 * (1 - Math.exp(-coast));
    axle.current.rotation.z = distance / station.tire;
  });
  return <group position={[station.x, station.y, station.z]}>
    {[-1, 1].map(side => <group key={side} ref={side < 0 ? left : right} position={[main ? -.09 : .30, .02, side * doorWidth]}>
      <mesh position={[0,0,-side * doorWidth / 2]}>
        <boxGeometry args={[doorLength,.028,doorWidth-.009]} />
        <meshStandardMaterial color="#283541" roughness={.49} metalness={.21} />
      </mesh>
    </group>)}
    <group ref={strut}>
      <mesh position={[0,-station.length*.35,0]}>
        <cylinderGeometry args={[.067,.060,station.length*.69,12]} />
        <meshStandardMaterial color="#a8aeb1" roughness={.48} metalness={.43} />
      </mesh>
      <mesh position={[0,-station.length*.79,0]}>
        <cylinderGeometry args={[.041,.046,station.length*.44,12]} />
        <meshStandardMaterial color="#c6cbcc" roughness={.24} metalness={.68} />
      </mesh>
      <group ref={axle} position={[0,-station.length,0]}>
        {[-1,1].map(side=><group key={side} position={[0,0,side*(station.width*.58+.024)]} rotation={[Math.PI/2,0,0]}>
          <mesh><cylinderGeometry args={[station.tire,station.tire,station.width,20]} />
            <meshStandardMaterial color="#20252c" roughness={.95} /></mesh>
          <mesh position={[0, side*(station.width/2+.008), 0]}>
            <cylinderGeometry args={[station.tire*.58,station.tire*.58,.021,16]} />
            <meshStandardMaterial color="#9da5aa" metalness={.55} roughness={.43} />
          </mesh>
          <mesh position={[0, side*(station.width/2+.023), 0]}>
            <cylinderGeometry args={[station.tire*.24,station.tire*.24,.027,12]} />
            <meshStandardMaterial color="#525c67" roughness={.57} />
          </mesh>
        </group>)}
      </group>
    </group>
  </group>;
}

export default function LandingGear({ film }: { film: MutableRefObject<number> }) {
  return stations.map(station => <GearStation key={station.fold} station={station} film={film} />);
}
