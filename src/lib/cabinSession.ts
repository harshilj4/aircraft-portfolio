import { getProject } from "@/data/projects";
import { getExperienceRole } from "@/data/cabinExhibits";
import { sections, type SectionId } from "@/data/sections";
import type { TimeOfDay } from "@/stores/useAppStore";

const KEY = "aircraft-cabin-v1";
export type CabinPose = { x: number; z: number; yaw: number; pitch: number };
export type CabinCheckpoint = {
  departure: "cruise" | "unbuckle";
  section: SectionId;
  time: TimeOfDay;
  pose: CabinPose | null;
  seat: { x: number; z: number } | null;
  panel: SectionId | null;
  project: string | null;
  role?: string | null;
};

let latestPose: CabinPose | null = null;
let inMemory: CabinCheckpoint | null = null;

export const getCabinPose = () => latestPose;
export function recordCabinPose(x: number, z: number, yaw: number, pitch: number) {
  latestPose ??= { x, z, yaw, pitch };
  latestPose.x = x;
  latestPose.z = z;
  latestPose.yaw = yaw;
  latestPose.pitch = pitch;
}

export function saveCabinCheckpoint(checkpoint: CabinCheckpoint) {
  inMemory = { ...checkpoint, pose: checkpoint.pose && { ...checkpoint.pose } };
  try { sessionStorage.setItem(KEY, JSON.stringify(inMemory)); }
  catch { /* the current tab can still resume through the in-memory copy */ }
}

export function readCabinCheckpoint(): CabinCheckpoint | null {
  if (inMemory) return inMemory;
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as CabinCheckpoint | null;
    if (!saved || !["cruise", "unbuckle"].includes(saved.departure) ||
        !sections.some(section => section.id === saved.section) ||
        !["morning", "evening", "midnight"].includes(saved.time)) return null;
    if (saved.pose && ![saved.pose.x, saved.pose.z, saved.pose.yaw, saved.pose.pitch].every(Number.isFinite)) saved.pose = null;
    if (saved.seat && ![saved.seat.x, saved.seat.z].every(Number.isFinite)) saved.seat = null;
    if (!sections.some(section => section.id === saved.panel)) saved.panel = null;
    if (saved.project && !getProject(saved.project)) saved.project = null;
    if (saved.role && !getExperienceRole(saved.role)) saved.role = null;
    return saved;
  } catch {
    return null;
  }
}

export function clearCabinCheckpoint() {
  latestPose = null;
  inMemory = null;
  try { sessionStorage.removeItem(KEY); }
  catch { /* storage is optional */ }
}
