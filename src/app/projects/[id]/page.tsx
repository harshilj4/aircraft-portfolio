import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getProject, projects } from "@/data/projects";
import ProjectDetail from "@/components/content/ProjectDetail";
import ReturnToCabin from "@/components/content/ReturnToCabin";
import { cabinExhibitHref } from "@/lib/flightLinks";
import styles from "@/components/recruiter/recruiter.module.css";

export function generateStaticParams() {
  return [...projects.map(project => ({ id: project.id })), { id: "arbalest-rocketry" }];
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "arbalest-rocketry") redirect("/recruiter#experience");
  const project = getProject(id);
  if (!project) notFound();
  return <main className={styles.page}>
    <div className={styles.caseStudy}>
      <nav className={styles.caseNavigation} aria-label="Portfolio">
        <Link href="/recruiter#projects" className={styles.inlineLink}><span aria-hidden>←</span> All projects</Link>
        <Link href={cabinExhibitHref(project.id)} className={styles.inlineLink} prefetch={false}>View exhibit in cabin <span aria-hidden>→</span></Link>
        <ReturnToCabin className={styles.inlineLink} />
      </nav>
      <ProjectDetail project={project} standalone />
    </div>
  </main>;
}
