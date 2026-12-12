import * as THREE from "three";

export function cruiseFraming(width: number, height: number) {
  const aspect = width / Math.max(height,1);
  const portrait = aspect < .8;
  const fov = portrait ? 48 : 40;
  const halfFov = Math.tan(THREE.MathUtils.degToRad(fov/2));
  return { aspect, portrait, fov, halfFov, distance: Math.max(88,31/(halfFov*aspect))*1.03 };
}

export function frameCruiseShot(
  framing: ReturnType<typeof cruiseFraming>,
  relativePosition: THREE.Vector3,
  up: THREE.Vector3,
  aim: THREE.Vector3,
  right: THREE.Vector3,
  scale = 1,
) {
  const halfHeight = framing.distance * framing.halfFov * scale;
  right.copy(relativePosition).negate().normalize().cross(up).normalize();
  aim.copy(up).multiplyScalar(-halfHeight * (framing.portrait ? .34 : .29));
  if (!framing.portrait) aim.addScaledVector(right,-halfHeight*framing.aspect*.10);
}
