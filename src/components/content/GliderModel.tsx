"use client";

import { Component, Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import type { OrbitControls as OrbitControlsHandle } from "three-stdlib";

const START_POSITION: [number, number, number] = [4.0, 3.1, 5.0];
const START_ZOOM = 1.28;

class ViewerFallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <p className="p-4">The 3D viewer is unavailable. The CAD renders are below.</p>
      : this.props.children;
  }
}

function Glider({ showCanopy }: { showCanopy: boolean }) {
  const { nodes } = useGLTF("/exhibits/glider-cad.glb");
  return <>{Object.entries(nodes).map(([name, node]) =>
    node.type === "Mesh" && (name !== "Canopy" || showCanopy) ? <primitive key={name} object={node} /> : null
  )}</>;
}

function ModelControls({ zoom, reset }: { zoom: number; reset: number }) {
  const { camera, invalidate } = useThree();
  const controls = useRef<OrbitControlsHandle>(null);
  useEffect(() => { controls.current?.reset(); }, [reset]);
  useEffect(() => {
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, zoom, reset]);
  return <OrbitControls ref={controls} enableZoom={false} enablePan={false} enableDamping={false} />;
}

export default function GliderModel() {
  const [canopy, setCanopy] = useState(true);
  const [zoom, setZoom] = useState(START_ZOOM);
  const [reset, setReset] = useState(0);
  const instructions = useId();

  return <section className="overflow-hidden rounded-lg border border-paper-400/40 bg-paper-200">
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3">
      <h4 className="font-semibold text-ink-900">Interactive CAD reconstruction</h4>
      <button className="min-h-11 rounded border border-ink-400 px-3 text-sm" aria-pressed={!canopy}
        onClick={() => setCanopy(value => !value)}>{canopy ? "Hide canopy" : "Show canopy"}</button>
    </div>
    <p className="px-3 pb-2 text-sm text-ink-600" id={instructions}>Drag to rotate. Use the buttons to zoom or reset.</p>
    <div className="relative h-[clamp(13rem,36vw,24rem)] bg-[#192534]" role="group" aria-label="3D glider model" aria-describedby={instructions}>
      <ViewerFallback>
        <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ position: START_POSITION, fov: 42, near: .1, far: 40 }}>
          <color attach="background" args={["#192534"]} />
          <hemisphereLight args={["#e5edff", "#645547", 2.2]} />
          <ambientLight intensity={.42} />
          <directionalLight position={[3, 5, 4]} intensity={2.5} />
          <Suspense fallback={null}><Glider showCanopy={canopy} /></Suspense>
          <ModelControls zoom={zoom} reset={reset} />
        </Canvas>
      </ViewerFallback>
    </div>
    <div className="flex gap-2 p-3">
      <button className="min-h-11 min-w-11 rounded border border-ink-400" aria-label="Zoom out"
        disabled={zoom <= .8} onClick={() => setZoom(value => Math.max(.8, value - .2))}>−</button>
      <button className="min-h-11 min-w-11 rounded border border-ink-400" aria-label="Zoom in"
        disabled={zoom >= 2} onClick={() => setZoom(value => Math.min(2, value + .2))}>+</button>
      <button className="min-h-11 rounded border border-ink-400 px-3 text-sm"
        onClick={() => { setCanopy(true); setZoom(START_ZOOM); setReset(value => value + 1); }}>Reset view</button>
    </div>
  </section>;
}
