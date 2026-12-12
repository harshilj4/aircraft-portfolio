"use client";

import { useState } from "react";
import Link from "next/link";
import { useAppStore } from "@/stores/useAppStore";
import dynamic from "next/dynamic";
import type { Project } from "@/data/projects";
import LiteYouTube from "./LiteYouTube";

const GliderModel = dynamic(() => import("./GliderModel"), { ssr: false, loading: () => <p role="status">Loading the CAD viewer…</p> });

function Field({ label, items }: { label: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <h4 className="label mb-2">{label}</h4>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {items.map((it) => (
          <li key={it} className="flex gap-2 text-sm text-ink-800">
            <span className="mt-0.5 text-signal" aria-hidden>▸</span>
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Full project exhibit content. Empty fields are never rendered. */
export default function ProjectDetail({ project, standalone = false, titleInPanel = false }: {
  project: Project; standalone?: boolean; titleInPanel?: boolean;
}) {
  const [showModel, setShowModel] = useState(false);
  return (
    <article className="space-y-6">
      <header>
        {!titleInPanel && (standalone
          ? <h1 className="display text-3xl leading-tight text-ink-900">{project.title}</h1>
          : <h3 className="display text-2xl text-ink-900">{project.title}</h3>)}
        {project.informalName && (
          <p className="mt-1 text-xs text-ink-400">
            Informal project label: “{project.informalName}”
          </p>
        )}
        <p className="mt-2 text-sm leading-relaxed text-ink-600">{project.summary}</p>
      </header>

      {project.id === "rc-airplane" && <div className="space-y-3">
        <button type="button" aria-expanded={showModel} aria-controls="glider-viewer"
          className="btn" onClick={() => setShowModel(value => !value)}>
          {showModel ? "Close 3D model" : "Inspect 3D model"}
        </button>
        <div id="glider-viewer" hidden={!showModel}>{showModel && <GliderModel />}</div>
      </div>}
      {project.youtubeId && <LiteYouTube id={project.youtubeId} title={project.title} benchTest={project.id==="rc-airplane"} />}

      {project.id === "impact-test-bench" && (
        <figure className="rounded-lg bg-[#132d39] p-5 text-white">
          <figcaption className="mb-4 text-sm font-semibold">Peak deceleration at a 20 cm drop</figcaption>
          {[
            ["Blue cellulose sponge · 3 cm", 39.3, "#89cff2"],
            ["Pink foam · 4 cm", 21.8, "#ffa598"],
          ].map(([label, peak, colour]) => (
            <div key={label} className="mt-3">
              <div className="flex flex-wrap justify-between gap-x-2 text-sm">
                <span>{label}</span><strong>{peak} g</strong>
              </div>
              <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full" style={{width: (Number(peak) / 40 * 100) + "%", backgroundColor: String(colour)}} />
              </div>
            </div>
          ))}
          <p className="mt-4 text-xs text-[#d6e7ec]">Lower values mean a gentler stop. Both the material and thickness differed.</p>
        </figure>
      )}

      {project.images && project.images.length > 0 && (
        <div className={project.id === "impact-test-bench" ? "grid grid-cols-1 items-start gap-5 sm:grid-cols-2" : "grid items-start gap-6"}>
          {project.images.map((img) => (
            <figure key={img.src} className="min-w-0">
              <a className="block cursor-zoom-in rounded-lg focus-visible:outline-2" href={img.src} target="_blank" rel="noopener noreferrer" aria-label={"Open full-size image in a new tab. " + img.alt}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.src} alt={img.alt} className="w-full rounded-lg border border-paper-400/20" loading="lazy" decoding="async" />
              </a>
              {img.caption && <figcaption className="mt-2 text-sm text-ink-600">{img.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}

      <Field label="What I worked on" items={project.mechanicalWork} />
      <div className="space-y-3 text-sm leading-relaxed text-ink-800">
        <h4 className="label">{project.mechanicalWork?.length || project.id === "impact-test-bench" ? "Project notes" : "What I worked on"}</h4>
        {project.description.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>

      {project.goal && (
        <div className="rounded-lg border border-signal/40 bg-paper-200/60 p-4">
          <h4 className="label mb-1">Mission objective</h4>
          <p className="text-sm text-ink-900">{project.goal}</p>
        </div>
      )}

      <div className="space-y-5">
        <Field label="System functions" items={project.functions} />
        <Field label="Hardware" items={project.hardware} />
        <Field label="Software & tools" items={project.software} />
        <Field label="Engineering challenges" items={project.challenges} />
        {project.outcome ? (
          <div>
            <h4 className="label mb-1">Outcome</h4>
            <p className="text-sm text-ink-800">{project.outcome}</p>
          </div>
        ) : <p className="text-sm text-ink-800"><strong>Current status</strong> · {project.status}</p>}
        <Field label="Skills demonstrated" items={project.skills} />
        <Field label="Planned improvements" items={project.futureImprovements} />
      </div>
      {!standalone && (
        <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline" href={`/projects/${project.id}`}
          onNavigate={useAppStore.getState().rememberCabin}>Project permalink ↗</Link>
      )}
    </article>
  );
}
