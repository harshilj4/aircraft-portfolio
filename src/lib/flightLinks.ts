import { getCabinExhibit } from "@/data/cabinExhibits";

export const cruiseViewHref = "/?view=cruise";
export const cabinSkillsHref = "/?view=cabin&section=systems";

export function cabinExhibitHref(key: string) {
  return `/?view=cabin&exhibit=${encodeURIComponent(key)}`;
}

export function resolveFlightEntry(search: string) {
  const params = new URLSearchParams(search);
  if (params.get("view") === "cruise") return { type: "cruise" } as const;
  if (params.get("view") === "cabin") {
    const exhibit = getCabinExhibit(params.get("exhibit"));
    if (exhibit) {
      const target = exhibit.destination;
      const section = "role" in target ? "briefing" : target.research ? "research" : "projects";
      return { type: "cabin", section, exhibit: exhibit.key } as const;
    }
    if (params.get("section") === "systems") return { type: "cabin", section: "systems", exhibit: undefined } as const;
  }
  return { type: "default" } as const;
}
