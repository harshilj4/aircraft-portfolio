"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Only use for fixed, non-interactive cabin parts. Leave textures and instances
// alone. Bake plain finishes into vertex colours so they share a draw call.
export default function StaticTrim({children}: {children: ReactNode}) {
  const root = useRef<THREE.Group>(null!);
  useLayoutEffect(() => {
    const group = root.current;
    group.updateWorldMatrix(true,true);
    // This subtree is fixed in cabin coordinates. Preserve authored transforms
    // without recomposing hidden source meshes on every camera frame.
    const frozen: THREE.Object3D[] = [];
    group.traverse(node => {
      if (!node.matrixAutoUpdate) return;
      node.matrixAutoUpdate = false;
      frozen.push(node);
    });
    const inverse = group.matrixWorld.clone().invert();
    type TrimMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial | THREE.MeshLambertMaterial>;
    const parts = new Map<string, TrimMesh[]>();
    const merged: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
    group.traverse(node => {
      if (!(node instanceof THREE.Mesh) || node instanceof THREE.InstancedMesh || !node.visible) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshLambertMaterial || mat instanceof THREE.MeshBasicMaterial)
          || mat.map || mat.transparent || mat.vertexColors || mat.side !== THREE.FrontSide) return;
      const key = mat.type + mat.toneMapped;
      if (!parts.has(key)) parts.set(key,[]);
      parts.get(key)!.push(node as TrimMesh);
    });
    for (const meshes of parts.values()) {
      if (meshes.length < 2) continue;
      const material = meshes[0].material.clone();
      material.color.set(0xffffff);
      material.vertexColors = true;
      const pieces = meshes.map(node => {
        const geo = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
        geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,node.matrixWorld));
        geo.deleteAttribute("uv");
        const rgb = new Float32Array(geo.attributes.position.count * 3);
        for(let i=0;i<rgb.length;i+=3) node.material.color.toArray(rgb,i);
        geo.setAttribute("color",new THREE.BufferAttribute(rgb,3));
        node.visible = false;
        return geo;
      });
      const batch = new THREE.Mesh(mergeGeometries(pieces),material);
      pieces.forEach(g=>g.dispose());
      group.add(batch);
      merged.push(batch);
    }
    return () => {
      for (const node of frozen) node.matrixAutoUpdate = true;
      for (const batch of merged) {
        group.remove(batch);
        batch.geometry.dispose();
        batch.material.dispose();
      }
      parts.forEach(meshes=>meshes.forEach(node=>{node.visible=true;}));
    };
  },[]);
  return <group ref={root}>{children}</group>;
}
