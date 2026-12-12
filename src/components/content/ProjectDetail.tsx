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
        <figure className="rounded-lg border border-paper-400/30 bg-paper-200 p-4">
          <ol className="grid gap-3 text-sm sm:grid-cols-3">
            <li><strong className="block">Infrared gate</strong><span>Detects passage</span></li>
            <li><strong className="block">Accelerometer</strong><span>Measures acceleration</span></li>
            <li><strong className="block">LabVIEW</strong><span>Records and displays signals</span></li>
          </ol>
          <figcaption className="mt-3 text-xs text-ink-600">Instrumentation overview</figcaption>
        </figure>
      )}

      {project.images && project.images.length > 0 && (
        <div className="grid items-start gap-6">
          {project.images.map((img) => (
            <figure key={img.src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.src} alt={img.alt} className="w-full rounded-lg border border-paper-400/20" loading="lazy" decoding="async" />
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
