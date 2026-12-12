"use client";

import { create } from "zustand";
import type { SectionId } from "@/data/sections";
import type { Tier } from "@/lib/device";
import { clearCabinCheckpoint, getCabinPose, recordCabinPose, readCabinCheckpoint, saveCabinCheckpoint } from "@/lib/cabinSession";
import { getCabinExhibit } from "@/data/cabinExhibits";

/** Global experience state (3D mode, panels, settings). */
export type Mode = "landing" | "boarding" | "interior";
export type TimeOfDay = "morning" | "evening" | "midnight";
export type Departure = "arrival" | "stairs" | "find-seat" | "belted" | "takeoff" | "airborne" | "unbuckle" | "cruise";
export const SEAT_2A = { x: -18.7, z: 1.75 };

interface AppState {
  ready: boolean; // 3D scene has produced its first frame
  scenePending: boolean;
  mode: Mode;
  departure: Departure;
  nearAssignedSeat: boolean;
  nearbyExhibit: string | null;
  walkSurface: "stairs" | "apron" | "carpet" | null;
  guidedBoarding: boolean;
  hudPopup: "controls" | "pass" | null;
  setHudPopup: (panel: AppState["hudPopup"]) => void;
  setWalking: (surface: AppState["walkSurface"]) => void;
  guideBoarding: () => void;
  deployStairs: () => void;
  crossThreshold: () => void;
  sitAssignedSeat: () => void;
  finishTakeoff: (showExterior?: boolean) => void;
  enterCruiseCabin: () => void;
  rememberCabin: () => void;
  resumeCabin: () => boolean;
  unbuckle: () => void;
  replayDeparture: () => void;
  /** Section the user is boarding into / nearest to inside the cabin */
  currentSection: SectionId;
  /** DOM content panel currently open (null = none) */
  openPanel: SectionId | null;
  /** Project detail open inside a panel */
  openProject: string | null;
  openRole: string | null;
  /** Map-jump request consumed by the interior camera controller */
  jumpTo: { section: SectionId; exhibit?: string } | null;
  mapOpen: boolean;
  helpOpen: boolean;
  settingsOpen: boolean;
  soundOn: boolean;
  reducedMotion: boolean;
  /** null until the device has been profiled on first client render */
  tier: Tier | null;
  timeOfDay: TimeOfDay;
  setTimeOfDay: (time: TimeOfDay) => void;

  /** Exploration progress — gives the cabin walk a purpose beyond sightseeing */
  visitedZones: SectionId[];
  openedProjects: string[];
  /** Transient cabin-PA line, shown briefly on the flight strip */
  announcement: string | null;
  seatAt: { x: number; z: number } | null;

  setReady: () => void;
  board: (section?: SectionId) => void;
  enterInterior: () => void;
  viewCruise: () => void;
  exitToExterior: () => void;
  setCurrentSection: (s: SectionId) => void;
  setPanel: (p: SectionId | null) => void;
  setProject: (id: string | null) => void;
  setRole: (id: string | null) => void;
  openCabinExhibit: (key: string) => void;
  requestJump: (s: SectionId, exhibit?: string) => void;
  consumeJump: () => void;
  toggleMap: (v?: boolean) => void;
  toggleHelp: (v?: boolean) => void;
  toggleSettings: (v?: boolean) => void;
  toggleSound: () => void;
  setReducedMotion: (v: boolean) => void;
  setTier: (t: Tier) => void;
  announce: (msg: string | null) => void;
  setSeatAt: (seat: { x: number; z: number } | null) => void;
}

/** Dev/testing hook: the store is reachable from the console as __app. */
export const useAppStore = create<AppState>((set, get) => ({
  nearbyExhibit: null,
  ready: false,
  scenePending: false,
  mode: "landing",
  departure: "arrival",
  nearAssignedSeat: false,
  walkSurface: null,
  guidedBoarding: false,
  hudPopup: null,
  setHudPopup: (hudPopup) => set({ hudPopup }),
  setWalking: (walkSurface) => set(st => st.walkSurface === walkSurface ? st : { walkSurface }),
  guideBoarding: () => set(state => {
    if (state.departure === "arrival" || state.departure === "stairs" || state.departure === "find-seat") {
      return { guidedBoarding: true };
    }
    return state;
  }),
  deployStairs: () => set(st => st.departure === "arrival" ? { departure: "stairs" } : st),
  crossThreshold: () => set(st => st.departure === "stairs" ? {
    departure: "find-seat", mode: "interior", currentSection: "cockpit", scenePending: true, guidedBoarding: false, walkSurface: null,
  } : st),
  sitAssignedSeat: () => set(st => {
    if (st.departure !== "find-seat" || !st.nearAssignedSeat || st.openPanel || st.mapOpen || st.helpOpen || st.settingsOpen) return st;
    return { departure: "belted", seatAt: SEAT_2A, guidedBoarding: false, walkSurface: null };
  }),
  finishTakeoff: (showExterior = false) => set(st => {
    if (st.departure !== "takeoff" && st.departure !== "belted") return st;
    return showExterior ? { departure: "airborne", mode: "landing" } : { departure: "unbuckle" };
  }),
  enterCruiseCabin: () => set(st => st.departure === "airborne"
    ? { departure: "unbuckle", mode: "interior", scenePending: true }
    : st),
  rememberCabin: () => {
    const state = get();
    if (state.departure !== "cruise" && state.departure !== "unbuckle" && state.departure !== "airborne") return;
    if (state.mode !== "interior" && state.departure !== "airborne") return;
    saveCabinCheckpoint({
      departure: state.departure === "cruise" ? "cruise" : "unbuckle",
      section: state.currentSection,
      time: state.timeOfDay,
      pose: getCabinPose(),
      seat: state.seatAt,
      panel: state.openPanel,
      project: state.openProject,
      role: state.openRole,
    });
  },
  resumeCabin: () => {
    const saved = readCabinCheckpoint();
    if (!saved) return false;
    if (saved.pose) recordCabinPose(saved.pose.x, saved.pose.z, saved.pose.yaw, saved.pose.pitch);
    set({
      mode:"interior", departure:saved.departure, currentSection:saved.section, timeOfDay:saved.time,
      seatAt:saved.seat, openPanel:saved.panel, openProject:saved.project, openRole:saved.role ?? null, mapOpen:false,
      jumpTo:null, scenePending:true, guidedBoarding:false, walkSurface:null,
    });
    return true;
  },
  unbuckle: () => set(st => st.departure === "unbuckle" ? { departure: "cruise", seatAt: null } : st),
  replayDeparture: () => {
    clearCabinCheckpoint();
    set({
    departure: "arrival", nearbyExhibit: null, nearAssignedSeat: false, mode: "landing", seatAt: null,
    openPanel: null, openProject: null, openRole: null, mapOpen: false, helpOpen: false, settingsOpen: false,
    jumpTo: null, scenePending: false, announcement: null, guidedBoarding: false, walkSurface: null,
    });
  },
  currentSection: "cockpit",
  openPanel: null,
  openProject: null,
  openRole: null,
  jumpTo: null,
  mapOpen: false,
  helpOpen: false,
  settingsOpen: false,
  soundOn: false, // audio always starts muted (autoplay + accessibility rules)
  reducedMotion: false,
  tier: null,
  timeOfDay: "morning",
  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
  visitedZones: [],
  openedProjects: [],
  announcement: null,
  seatAt: null,

  setReady: () => set({ ready: true, scenePending: false }),
  board: (section = "projects") =>
    set(st => ({
      nearbyExhibit: null, mode: "interior", departure: "cruise", currentSection: section,
      // Skipping from seat selection reuses the mounted scene. Its ready effect
      // already ran, so only show the loading overlay for a fresh mount.
      scenePending: st.mode !== "interior" || st.departure === "takeoff" || st.scenePending,
      nearAssignedSeat: false, mapOpen: false, seatAt: null, guidedBoarding: false, walkSurface: null,
    })),
  // the zone you board into counts as visited — otherwise progress never
  // registers the first zone, since setCurrentSection only fires on a change
  enterInterior: () =>
    set((st) => ({
      mode: "interior",
      visitedZones: st.visitedZones.includes(st.currentSection)
        ? st.visitedZones
        : [...st.visitedZones, st.currentSection],
    })),
  viewCruise: () => set(state => ({
    mode: "landing", departure: "cruise", timeOfDay: readCabinCheckpoint()?.time ?? state.timeOfDay,
    nearbyExhibit: null, nearAssignedSeat: false, openPanel: null, openProject: null, openRole: null,
    mapOpen: false, helpOpen: false, settingsOpen: false, seatAt: null, jumpTo: null,
    scenePending: false, guidedBoarding: false, walkSurface: null, announcement: null,
  })),
  exitToExterior: () => {
    get().rememberCabin();
    set(st => ({ mode: "landing", departure: st.departure === "cruise" || st.departure === "unbuckle" ? "cruise" : "arrival",
      openPanel: null, openProject: null, openRole: null, mapOpen: false, seatAt: null, scenePending: false, announcement: null }));
  },
  setCurrentSection: (s) =>
    set((st) => ({
      currentSection: s,
      visitedZones: st.visitedZones.includes(s) ? st.visitedZones : [...st.visitedZones, s],
    })),
  setPanel: (p) => set({ openPanel:p, openProject:null, openRole:null }),
  setProject: (id) =>
    set((st) => id && !st.openPanel ? st : ({
      openProject: id,
      openedProjects:
        id && !st.openedProjects.includes(id)
          ? [...st.openedProjects, id]
          : st.openedProjects,
    })),
  setRole: (id) => set(st => st.openPanel === "briefing" ? { openRole: id } : st),
  openCabinExhibit: key => set(state => {
    const exhibit = getCabinExhibit(key);
    if (!exhibit || state.departure !== "cruise" || state.openPanel || state.mapOpen || state.helpOpen || state.settingsOpen) return state;
    const target = exhibit.destination;
    if ("role" in target) return { openPanel:"briefing", openRole:target.role, openProject:null };
    return {
      openPanel:target.research ? "research" : "projects", openProject:target.project, openRole:null,
      openedProjects:state.openedProjects.includes(target.project) ? state.openedProjects : [...state.openedProjects,target.project],
    };
  }),
  requestJump: (section, exhibit) => set({
    jumpTo: { section, exhibit }, mapOpen: false, openPanel: null, openProject: null, openRole: null, seatAt: null,
  }),
  consumeJump: () => set({ jumpTo: null }),
  toggleMap: (v) => set((st) => ({ mapOpen: v ?? !st.mapOpen })),
  toggleHelp: (v) => set((st) => ({ helpOpen: v ?? !st.helpOpen })),
  toggleSettings: (v) => set((st) => ({ settingsOpen: v ?? !st.settingsOpen })),
  toggleSound: () => set((st) => ({ soundOn: !st.soundOn })),
  setReducedMotion: (v) => set({ reducedMotion: v }),
  setTier: (t) => set({ tier: t }),
  announce: (msg) => set({ announcement: msg }),
  setSeatAt: (seat) => set({ seatAt: seat }),
}));

export function inputBlocked(s: AppState) {
  return Boolean(s.hudPopup || s.openPanel || s.mapOpen || s.helpOpen || s.settingsOpen);
}

if (typeof window !== "undefined") {
  useAppStore.subscribe((state, prev) => {
    if (inputBlocked(state) && !inputBlocked(prev) && (state.guidedBoarding || state.walkSurface)) {
      useAppStore.setState({ guidedBoarding: false, walkSurface: null });
    }
  });
}

if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
  (window as unknown as { __app: typeof useAppStore }).__app = useAppStore;
}
