"use client";

import { useState } from "react";

/**
 * Lite YouTube embed — loads only a thumbnail until the user clicks play,
 * then swaps in the real iframe. Keeps the site fast and respects autoplay rules.
 */
export default function LiteYouTube({ id, title, benchTest=false }: { id: string; title: string; benchTest?: boolean }) {
  const [playing, setPlaying] = useState(false);

  if(benchTest) return (
    <section className="flight-video" aria-label="RC bench test">
      <div>
        <h3>RC bench test</h3>
        <p>A closer look at the converted glider and a check of its controls on the ground.</p>
        <button type="button" onClick={()=>setPlaying(v=>!v)} aria-expanded={playing}>
          {playing ? "Close video" : "▶ Play bench test"}
        </button>
        <a href={`https://www.youtube.com/shorts/${id}`} target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a>
      </div>
      {playing && <iframe title="RC airplane bench test"
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`}
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>}
    </section>
  );
  return (
    <div className="overflow-hidden border-[1.5px] border-ink-900 bg-ink-900">
      <div className="relative aspect-video w-full">
        {playing ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 h-full w-full cursor-pointer"
            aria-label={`Watch demo: ${title}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/exhibits/demo-${id}.webp`}
              alt=""
              className="h-full w-full object-contain opacity-90 transition group-hover:opacity-100"
              loading="lazy"
            />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="rounded border border-paper-100 bg-ink-900/90 px-4 py-2 font-semibold text-white">
                ▶ Watch demo
              </span>
            </span>
          </button>
        )}
      </div>
      <div className="flex items-center justify-between bg-paper-100 px-3 py-2">
        <span className="label">Project video</span>
        <a
          href={`https://youtu.be/${id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="readout text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-signal hover:underline"
        >
          Watch on YouTube ↗
        </a>
      </div>
    </div>
  );
}
