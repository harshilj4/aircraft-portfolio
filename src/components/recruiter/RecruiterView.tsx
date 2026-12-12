import type { ReactNode } from "react";
import Link from "next/link";
import { personal } from "@/data/personal";
import { getEmail, getMailto, links } from "@/data/links";
import { exhibitedRoles, projectPoster, rolePoster } from "@/data/cabinExhibits";
import { certifications, education } from "@/data/experience";
import { orderedProjects } from "@/data/projects";
import { siteConfig } from "@/data/config";
import { skillGroups } from "@/data/skills";
import { cabinExhibitHref, cabinSkillsHref } from "@/lib/flightLinks";
import styles from "./recruiter.module.css";

const sections = [
  { id: "about", title: "Profile" },
  { id: "experience", title: "Experience" },
  { id: "projects", title: "Projects" },
  { id: "education", title: "Education" },
  { id: "skills", title: "Skills" },
  { id: "contact", title: "Contact" },
] as const;

type SectionId = (typeof sections)[number]["id"];

function PortfolioSection({ id, children }: { id: SectionId; children: ReactNode }) {
  const section = sections.find(section => section.id === id)!;
  return (
    <section className={styles.section} id={id} aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className={styles.sectionHeading}>{section.title}</h2>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
}

export default function RecruiterView() {
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#portfolio-content">Skip to portfolio</a>
      <header className={styles.masthead}>
        <div className={styles.container}>
          <div className={styles.modeBar}>
            <span><i className={styles.signature}>HJ</i> Recruiter mode</span>
            <a href="/">Explore in 3D <span aria-hidden>↗</span></a>
          </div>
          <div className={styles.intro}>
            <svg className={styles.blueprint} viewBox="0 0 520 290" fill="none" aria-hidden="true">
              <g stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" transform="rotate(-18 260 145)">
                <path d="M52 145Q78 128 120 132L379 133Q446 137 465 145Q446 153 379 157L120 158Q78 162 52 145Z"/>
                <path d="M210 133L304 15H319L272 133M210 157L304 275H319L272 157M401 136L442 90H455L437 140M401 154L442 200H455L437 150"/>
                <path d="M221 133L310 15M221 157L310 275M271 133L280 112H251M271 157L280 178H251M252 79L285 99M252 211L285 191"/>
                <path d="M345 133v-9q-9-2-2-14h43l16 8-16 7h-24v8M345 157v9q-9 2-2 14h43l16-8-16-7h-24v-8M354 110v15M354 165v15"/>
                <path d="M29 145H492M259 0V290M53 79V213M466 79V213" strokeDasharray="5 6" opacity=".6"/>
                <path d="M82 141L91 136H111M82 149L91 154H111M131 136H322M131 154H322" strokeDasharray="4 4" strokeWidth="2.3"/>
              </g>
            </svg>
            <div>
              <h1>{personal.name}</h1>
              <p className={styles.subtitle}>{personal.role} · {personal.university}</p>
              <p className={styles.location}>{personal.location}</p>
            </div>
            <div className={styles.actions}>
              <a className={styles.primaryAction} href={getMailto()}>Email me</a>
              {siteConfig.resume.available ? (
                <a className={styles.secondaryAction} href={siteConfig.resume.url} download>{siteConfig.resume.label}</a>
              ) : (
                <a className={styles.secondaryAction} href={getMailto("Resume request — via portfolio")}>Request résumé</a>
              )}
            </div>
          </div>
        </div>
      </header>

      <nav className={styles.navigation} id="portfolio-sections" aria-label="Portfolio sections" tabIndex={-1}>
        <ul className={styles.container}>
          {sections.map(section => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}
        </ul>
      </nav>

      <main className={styles.container} id="portfolio-content" tabIndex={-1}>
        <PortfolioSection id="about">
          <div className={styles.about}>
            <p>I’m a mechanical engineering student at York University working toward a career in aerospace. At Lassonde, I helped design experiments for laser-induced graphene fabrication. With Arbalest Rocketry, I worked on mechanical design and machining for a ground test stand.</p>
            <p>I’m especially interested in what happens between a SolidWorks model and a working prototype. My projects cover mechanical design, instrumentation and testing.</p>
          </div>
        </PortfolioSection>

        <PortfolioSection id="experience">
          <ul className={styles.roles}>
            {exhibitedRoles.map(role => {
              const viewInCabin = (
                <Link className={styles.inlineLink} href={cabinExhibitHref(`role:${role.id}`)} prefetch={false}>
                  View role in cabin <span aria-hidden>→</span>
                </Link>
              );
              return (
                <li key={role.id} className={`${styles.role} ${styles.job}`}>
                  <img className={styles.roleArt} alt="" src={rolePoster(role.id)} loading="lazy" width="68" height="68"/>
                  <div className={styles.roleHeading}>
                    <h3>{role.title}</h3>
                    {role.date && <span className={styles.meta}>{role.date}</span>}
                  </div>
                  <p className={styles.organization}>{role.organization}</p>
                  <p className={styles.roleSummary}>{role.focus ?? role.responsibilities.slice(0, 2).map(line => line.replace(/\.?$/, ".")).join(" ")}</p>
                  {role.description || role.responsibilities.length > 2 ? (
                    <details className={styles.details}>
                      <summary>Read role details<span className="sr-only"> for {role.title}</span></summary>
                      {role.description ? (
                        <div className={styles.roleDetails}>{role.description.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
                      ) : (
                        <ul className={styles.responsibilities}>{role.responsibilities.map(line => <li key={line}>{line}</li>)}</ul>
                      )}
                      {viewInCabin}
                    </details>
                  ) : viewInCabin}
                  {role.relatedProject && (
                    <Link className={styles.inlineLink} href={`/projects/${role.relatedProject}`} prefetch={false}>View related work →</Link>
                  )}
                </li>
              );
            })}
          </ul>
        </PortfolioSection>

        <PortfolioSection id="projects">
          <ul className={styles.projects}>
            {orderedProjects.map(project => {
              const poster = projectPoster(project);
              return (
                <li key={project.id} className={styles.project}>
                  <Link href={`/projects/${project.id}`} prefetch={false} className={styles.projectLink}
                    aria-labelledby={`project-${project.id}`} aria-describedby={`project-summary-${project.id}`}>
                    <div className={styles.projectHeading}>
                      <div>
                        <p className={styles.meta}>{project.category[0]}</p>
                        <h3 id={`project-${project.id}`}>{project.title}</h3>
                      </div>
                      {poster && (
                        // Posters are already compressed and served as local WebP assets.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={poster} alt="" className={styles.poster} width={400} height={225} loading="lazy" decoding="async" />
                      )}
                    </div>
                    <p className={styles.projectSummary} id={`project-summary-${project.id}`}>{project.summary}</p>
                    <span className={styles.projectAction}>View project <span aria-hidden>→</span></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </PortfolioSection>

        <PortfolioSection id="education">
          <ul className={styles.roles}>
            {education.map(entry => (
              <li key={entry.institution} className={styles.role}>
                <h3>{entry.credential}</h3>
                <p className={styles.organization}>{entry.institution} · {entry.school}</p>
                <p className={styles.meta}>{entry.location}</p>
                <details className={styles.details}>
                  <summary>Coursework<span className="sr-only"> at {entry.institution}</span></summary>
                  <ul className={styles.responsibilities}>{entry.details.map(detail => <li key={detail}>{detail}</li>)}</ul>
                </details>
              </li>
            ))}
          </ul>
        </PortfolioSection>

        <PortfolioSection id="skills">
          <ul className={styles.skills}>
            {skillGroups.map(group => (
              <li key={group.id}>
                <h3>{group.label}</h3>
                <p>{group.skills.slice(0, 3).join(", ")}</p>
                <details className={styles.details}>
                  <summary>See all skills<span className="sr-only"> in {group.label}</span></summary>
                  <ul className={styles.responsibilities}>{group.skills.map(skill => <li key={skill}>{skill}</li>)}</ul>
                  <Link className={styles.inlineLink} href={cabinSkillsHref} prefetch={false}>View Systems Bay <span aria-hidden>→</span></Link>
                </details>
              </li>
            ))}
            {siteConfig.confirmed.certifications && <li><h3>Certifications</h3><p>{certifications.join(", ")}</p></li>}
          </ul>
        </PortfolioSection>

        <PortfolioSection id="contact">
          <p className={styles.contactLead}>{personal.contactMessages.short}</p>
          <ul className={styles.contacts}>
            <li><a href={getMailto()}>{getEmail()}</a></li>
            <li><a href={links.linkedin}>LinkedIn <span aria-hidden>↗</span></a></li>
            <li><a href={links.github}>GitHub <span aria-hidden>↗</span></a></li>
          </ul>
        </PortfolioSection>
      </main>
      <footer className={styles.footer}>
        <div className={styles.container}>
          <a className={styles.inlineLink} href="#portfolio-content">Back to top <span aria-hidden>↑</span></a>
        </div>
      </footer>
    </div>
  );
}
