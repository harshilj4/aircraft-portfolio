"use client";

import { Component, Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { useAppStore } from "@/stores/useAppStore";
import { getProfile, demote, type Tier, type PerfProfile } from "@/lib/device";
import { resolveFlightEntry } from "@/lib/flightLinks";
import { useIsTouch } from "@/hooks/useIsMobile";
import ExteriorScene from "./three/ExteriorScene";
import AirportScene from "./three/AirportScene";
const CabinScene = lazy(() => import("./three/CabinScene"));

import SectionPanel from "./ui/SectionPanel";
import { usePanelHistory } from "@/hooks/usePanelHistory";
import AircraftMap from "./ui/AircraftMap";

import LoadingGate from "./ui/LoadingGate";

import TouchControls from "./ui/TouchControls";

import DepartureHud from "./ui/DepartureHud";
import RecruiterEntry from "./ui/RecruiterEntry";

class SceneFallback extends Component<{children: ReactNode}, {failed: boolean}> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-950 p-5 text-white">
      <RecruiterEntry />
      <div className="flight-console"><p className="mb-4">The 3D scene is unavailable on this device.</p>
        <Link className="flight-action flight-action-primary" href="/recruiter#projects">View projects</Link>
      </div>
    </div>;
    return this.props.children;
  }
}

/**
 * The 3D experience — one build for every device. Exterior dawn cruise ⇄
 * walkable cabin, joined by a boarding fly-in.
 *
 * Quality is expressed as a device tier (see lib/device.ts) rather than a
 * user-facing "graphics" switch: the tier picks resolution, cloud density and
 * light count together, and the live frame-rate monitor steps it down if the
 * device cannot hold the frame. Users can still override it in Settings.
 */
/** Dev-only: surfaces renderer counters so scene cost can be measured, not guessed. */
function RenderStats() {
  const { gl } = useThree();
  const sample = useRef({ enabled: false, time: 0, frames: 0, times: [] as number[] });
  useEffect(() => {
    const s = sample.current;
    s.enabled = process.env.NODE_ENV === "development" || new URLSearchParams(window.location.search).has("perf");
    if (!s.enabled) return;
    const reset = () => { s.frames = -1; s.time = 0; s.times.length = 0; };
    document.addEventListener("visibilitychange", reset);
    return () => document.removeEventListener("visibilitychange", reset);
  }, []);
  useFrame((_, dt) => {
    const s = sample.current;
    if (!s.enabled || document.hidden) return;
    if (s.frames < 0) { s.frames = 0; return; }
    s.time += dt; s.frames++; s.times.push(dt * 1000);
    if (s.time < 3) return;
    const i = gl.info;
    s.times.sort((a, b) => a - b);
    gl.domElement.dataset.flightPerf = JSON.stringify({
      mode: useAppStore.getState().mode,
      fps: Math.round(s.frames / s.time),
      worstMs: Math.round(s.times[s.times.length - 1]),
      p95ms: Math.round(s.times[Math.floor(s.times.length * 0.95)] * 10) / 10,
      calls: i.render.calls,
      triangles: i.render.triangles,
      geometries: i.memory.geometries,
      textures: i.memory.textures,
      dpr: gl.getPixelRatio(),
    });
    s.time = 0; s.frames = 0; s.times.length = 0;
  });
  return null;
}

/** Keep a single WebGL context across quality changes; cap mobile fill rate.
 * Demand rendering also sleeps completely in a hidden browser tab. */
function RenderBudget({ profile }: { profile: PerfProfile }) {
  const { size, setDpr, invalidate } = useThree();
  const mode = useAppStore(s => s.mode);
  const reading = useAppStore(s => Boolean(s.openPanel || s.mapOpen || s.helpOpen || s.settingsOpen));
  const quality = useRef({ dpr: 1.5, ceiling: 2, elapsed: 0, frames: 0, slow: 0, stable: 0, grace: 4 });
  useEffect(() => {
    const pixels = profile.touch ? 1_800_000 : 4_500_000;
    const ceiling = Math.max(0.65, Math.min(profile.dpr[1], Math.sqrt(pixels / Math.max(1, size.width * size.height))));
    const dpr = profile.touch ? Math.min(1.5, ceiling) : ceiling;
    quality.current = { dpr, ceiling, elapsed: 0, frames: 0, slow: 0, stable: 0, grace: 4 };
    setDpr(dpr);
  }, [profile.touch, profile.dpr[1], size.width, size.height, setDpr]);
  useEffect(() => {
    Object.assign(quality.current, { elapsed: 0, frames: 0, slow: 0, stable: 0, grace: 1 });
  }, [mode, reading]);
  useFrame((_, dt) => {
    if (reading || document.hidden || mode === "boarding" || useAppStore.getState().scenePending) return;
    const q = quality.current;
    if (dt > .5) { q.elapsed = q.frames = q.slow = q.stable = 0; q.grace = .5; return; }
    if (q.grace > 0) { q.grace -= dt; return; }
    q.elapsed += dt; q.frames++; if (dt > .021) q.slow++;
    if (q.elapsed < 1.5) return;
    const missed = q.slow / q.frames;
    let next = q.dpr;
    // Reduce fill cost only after sustained misses. Keep lighting and geometry intact.
    if (missed > .15) {
      const floor = Math.min(profile.dpr[0], q.ceiling);
      next = Math.max(floor, q.dpr - (missed > .45 ? .2 : .1));
      q.stable = 0;
    }
    else if (missed < .025 && ++q.stable >= 5) { next = Math.min(q.ceiling, q.dpr + .1); q.stable = 0; }
    else if (missed >= .025) q.stable = 0;
    q.elapsed = 0; q.frames = 0; q.slow = 0;
    if (Math.abs(next - q.dpr) > .01) { q.dpr = next; setDpr(next); q.grace = 1; }
  });
  useEffect(() => {
    let id: number | null = null;
    let last = 0;
    // Spend the frame budget on scrolling when the cabin is behind a panel.
    const interval = reading ? 1000 / 12 : profile.touch ? 1000 / 60 : 0;
    const frame = (now: number) => {
      // Carry small scheduling errors forward so 90 Hz touch screens alternate
      // one and two refresh intervals instead of falling to 45 fps.
      if (!interval || now + 0.75 >= last) {
        last = !last || now - last >= interval ? now + interval : last + interval;
        invalidate();
      }
      id = requestAnimationFrame(frame);
    };
    const syncVisibility = () => {
      if (id !== null) cancelAnimationFrame(id);
      id = null;
      last = 0;
      if (!document.hidden) id = requestAnimationFrame(frame);
    };
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      if (id !== null) cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, [profile.touch, reading, invalidate]);
  return null;
}

export default function Experience() {
  const [initialized, setInitialized] = useState(false);
  const mode = useAppStore((s) => s.mode);
  const tierOverride = useAppStore((s) => s.tier);
  const setTier = useAppStore((s) => s.setTier);
  const setReducedMotion = useAppStore((s) => s.setReducedMotion);
  const curtain = useRef<HTMLDivElement>(null);
  const reducedMotion = useAppStore(s => s.reducedMotion);
  const departure = useAppStore(s => s.departure);
  const timeOfDay = useAppStore((s) => s.timeOfDay);
  const scenePending = useAppStore(s => s.scenePending);
  const shouldWarmCabin = useAppStore(s => s.ready && s.mode === "landing" && s.departure === "arrival");
  const mobile = useIsTouch();
  const autoDrops = useRef(0);
  useLayoutEffect(() => {
    const { rememberCabin, resumeCabin, viewCruise, board, requestJump } = useAppStore.getState();
    const entry = resolveFlightEntry(location.search);
    if (entry.type === "cruise") viewCruise();
    else if (entry.type === "cabin") {
      board(entry.section);
      requestJump(entry.section, entry.exhibit);
    } else resumeCabin();
    setInitialized(true);
    window.addEventListener("pagehide", rememberCabin);
    return () => {
      window.removeEventListener("pagehide", rememberCabin);
      rememberCabin();
    };
  }, []);

  usePanelHistory();
  const profile = useMemo(() => getProfile(tierOverride ?? undefined), [tierOverride, mobile]);

  useEffect(() => {
    if (!useAppStore.getState().tier) setTier(getProfile().tier);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setReducedMotion(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!shouldWarmCabin) return;
    const warmCabin = () => {
      void import("./three/CabinScene").catch(() => undefined);
      // Warm the same local URLs used by the exhibit atlases at low priority.
      void import("@/data/cabinExhibits").then(({ cabinExhibits }) => {
        for (const tile of cabinExhibits) {
          if (!tile.poster || !tile.poster.startsWith("/")) continue;
          const image = new Image();
          image.fetchPriority = "low";
          image.decoding = "async";
          image.src = tile.poster;
        }
      }).catch(() => undefined);
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(warmCabin, { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(warmCabin, 250);
    return () => window.clearTimeout(id);
  }, [shouldWarmCabin]);

  /** Sustained-low-FPS safety net: at most two automatic steps down. */
  const onDecline = () => {
    const state = useAppStore.getState();
    // Let dynamic resolution respond first. Ignore panel throttling and scene loads.
    if (profile.touch || state.mode === "interior" || state.scenePending || state.openPanel || state.mapOpen || state.helpOpen || state.settingsOpen) return;
    if (autoDrops.current >= 2) return;
    const next = demote(useAppStore.getState().tier ?? "mid");
    if (next) {
      autoDrops.current += 1;
      setTier(next as Tier);
    }
  };

  const cinematic = departure === "takeoff" || departure === "airborne";
  const cabin = mode === "interior" && departure !== "takeoff";

  if (!initialized) return null;
  return (
    <SceneFallback><div className="flight-experience fixed inset-0 bg-[#050a12]" data-time-of-day={timeOfDay}>
      <Canvas
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
        resize={{ scroll: false, debounce: { scroll: 0, resize: 0 } }}
        frameloop="demand"
        dpr={profile.dpr}
        /* `flat` = NoToneMapping. R3F defaults to ACES filmic, which crushes a
           deliberately-authored bright palette into grey mud — every colour in
           this scene is picked to be shown as written. */
        flat
        camera={{ position: [40, 16, 92], fov: 46, near: 0.1, far: 2600 }}
        gl={{
          antialias: profile.antialias,
          powerPreference: "high-performance",
          // the sky dome covers every pixel, so the colour clear is wasted work
          alpha: false,
          stencil: false,
          depth: true,
        }}
      >
        <RenderBudget profile={profile} />
        <PerformanceMonitor iterations={7} threshold={0.75} bounds={() => profile.touch ? [42, 58] : [48, 85]} onDecline={onDecline}>
          <Suspense fallback={null}>
            {cabin ? (
              <CabinScene curtain={curtain} profile={profile} />
            ) : departure !== "cruise" ? (
              <AirportScene curtain={curtain} key={cinematic ? "film" : "apron"} profile={profile} />
            ) : (
              <ExteriorScene profile={profile} />
            )}
          </Suspense>
          <RenderStats />
        </PerformanceMonitor>
      </Canvas>

      {cabin && scenePending && <div className="flight-loading" role="status">Preparing your cabin…</div>}
      {!reducedMotion && (departure==="airborne" || departure==="unbuckle" || departure==="belted" || departure==="takeoff") &&
        <div key={departure} ref={curtain} className={"flight-dissolve "+departure} aria-hidden="true"/>}

      <LoadingGate />

      <DepartureHud />
      <TouchControls />
      <SectionPanel />
      <AircraftMap />
    </div></SceneFallback>
  );
}


