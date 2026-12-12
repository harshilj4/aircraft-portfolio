import { siteConfig } from "./config";
import { leadership, researchExperience, workExperience } from "./experience";
import { getProject, type Project } from "./projects";

export const exhibitedRoles = [
  ...researchExperience, ...workExperience,
  ...(siteConfig.confirmed.orientationLeader ? leadership : []),
];
export const getExperienceRole = (id: string) => exhibitedRoles.find(role => role.id === id);

export function projectPoster(project: Project) {
  if (project.id === "lig-research") return "/exhibits/lig-track-display.webp";
  if (project.id === "rc-airplane") return "/exhibits/glider-assembled-display.webp";
  if (project.youtubeId) return `/exhibits/demo-${project.youtubeId}.webp`;
  if (["impact-test-bench","coral-vision","portfolio-website"].includes(project.id)) return `/exhibits/${project.id}.svg`;
  return project.images?.[0]?.src;
}

export function rolePoster(id: string) {
  return id === "york-lig" ? "/exhibits/lig-samples.webp" : `/exhibits/${id}.svg`;
}

export type CabinExhibit = {
  key: string;
  title: string;
  label: string;
  detail: string;
  poster?: string;
  destination: { project: string; research: boolean } | { role: string };
  x: number;
  y: number;
  side: -1 | 1;
  width: number;
  height: number;
};

const positions = [
  ["rc-airplane", -13.45, -1], ["pan-tilt-tracker", -11.45, -1],
  ["plant-watering", -9.45, -1], ["coral-vision", -7.45, -1],
  ["impact-test-bench", -13.45, 1], ["noise-monitor", -11.45, 1],
  ["portfolio-website", -9.45, 1], ["lig-research", 3.2, -1],
] as const;

export const projectExhibits: CabinExhibit[] = positions.map(([id,x,side]) => {
  const project = getProject(id);
  if (!project) throw new Error(`Missing cabin project ${id}`);
  return {
    key: project.id, title: project.title, label: project.category[0], detail: project.summary,
    poster: projectPoster(project), destination: {project: id, research: project.zone === "research"},
    x, side, y: .60, width: 1.77, height: 1.05,
  };
});

export const roleExhibits: CabinExhibit[] = exhibitedRoles.map((role,index) => ({
  key: `role:${role.id}`, poster: rolePoster(role.id), title: role.title, label: role.organization,
  detail: role.responsibilities[0], destination: {role: role.id},
  x: 9.5 + (Math.floor(index/2) - (Math.ceil(exhibitedRoles.length/2) - 1)/2)*1.34, y: index%2 ? .25 : 1.03, side: -1,
  width: 1.26, height: .73,
}));

export const cabinExhibits = [...projectExhibits, ...roleExhibits];
export const getCabinExhibit = (key: string | null) => cabinExhibits.find(exhibit => exhibit.key === key);
export const EXHIBIT_WALL_Z = 2.38;
