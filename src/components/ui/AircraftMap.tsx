"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useRef } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { projectExhibits, roleExhibits } from "@/data/cabinExhibits";
import { sections } from "@/data/sections";
import { useDialogKeyboard } from "@/hooks/useDialogKeyboard";

/** The drawing shows location; full-size HTML buttons carry readable labels. */
export default function AircraftMap() {
  const mapOpen = useAppStore(s => s.mapOpen);
  const toggleMap = useAppStore(s => s.toggleMap);
  const mode = useAppStore(s => s.mode);
  const currentSection = useAppStore(s => s.currentSection);
  const reducedMotion = useAppStore(s => s.reducedMotion);
  const requestJump = useAppStore(s => s.requestJump);
  const board = useAppStore(s => s.board);
  const mapRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(()=>toggleMap(false),[toggleMap]);
  useDialogKeyboard(mapOpen,mapRef,closeRef,close,"[data-map-trigger]");
  const go = (id: (typeof sections)[number]["id"]) => {
    if (mode === "interior") requestJump(id);
    else board(id);
  };
  const sx = (i: number) => 108 + i * (612 / (sections.length - 1));
  return <AnimatePresence>
    {mapOpen && <motion.div ref={mapRef} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={reducedMotion ? {duration:0} : undefined}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/65 backdrop-blur-sm p-3 sm:p-4"
      onClick={() => toggleMap(false)} role="dialog" aria-modal="true" aria-label="Cabin map">
      <motion.div initial={{y:reducedMotion?0:14,opacity:0}} animate={{y:0,opacity:1}} exit={{y:reducedMotion?0:14,opacity:0}}
        transition={{duration:reducedMotion?0:.2}} className="paper cabin-map max-h-[92dvh] w-full max-w-3xl overflow-y-auto"
        onClick={e => e.stopPropagation()}>
        <div className="map-heading sticky top-0 z-10 flex items-center gap-3 px-5 py-3">
          <div><h2 className="text-xl font-semibold tracking-tight">Cabin map</h2><p className="text-sm">Choose a stop to move there.</p></div>
          <button ref={closeRef} type="button" className="ml-auto min-h-11 min-w-11 rounded-full border border-white/30 px-3 text-sm hover:bg-white/10" aria-label="Close cabin map" onClick={close}>
            ✕<span className="hidden sm:inline">&nbsp;Close</span>
          </button>
        </div>
        <div className="px-4 py-4 sm:px-5">
          <svg viewBox="0 0 820 200" className="mb-3 hidden w-full sm:block" aria-hidden="true">
            <g fill="var(--color-paper-300)" stroke="var(--color-ink-600)" strokeWidth="1.5">
              <path d="M330 100 L250 14 L300 14 L420 100 Z"/>
              <path d="M330 100 L250 186 L300 186 L420 100 Z"/>
              <path d="M740 100 L700 46 L730 46 L785 100 L730 154 L700 154 Z"/>
              <path d="M60 100 Q65 66 120 62 L720 62 Q800 74 810 100 Q800 126 720 138 L120 138 Q65 134 60 100 Z" fill="var(--color-paper-100)" strokeWidth="2"/>
            </g>
            <text x="46" y="104" fill="var(--color-ink-600)" fontSize="11" fontFamily="monospace" textAnchor="end">FWD</text>
            {sections.map((s,i) => <g key={s.id} onClick={() => go(s.id)} style={{cursor:"pointer"}}>
              <rect x={sx(i)-50} y={62} width={100} height={76} fill="transparent"/>
              <circle cx={sx(i)} cy={100} r={20} fill={currentSection===s.id?"var(--color-navy)":"var(--color-paper-200)"} stroke="var(--color-ink-600)" strokeWidth="1.5"/>
              <text x={sx(i)} y={105} fill={currentSection===s.id?"#fff":"var(--color-ink-900)"} fontSize="14" fontWeight="700" fontFamily="monospace" textAnchor="middle">{String(i+1).padStart(2,"0")}</text>
            </g>)}
          </svg>
          <div className="grid gap-2 sm:grid-cols-3">
            {sections.map((s,i) => <button key={s.id} type="button" onClick={() => go(s.id)}
              aria-label={`Go to ${s.zoneName} — ${s.name}`} aria-current={currentSection===s.id?"location":undefined}
              className={`flex min-h-12 items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors hover:bg-paper-300 sm:min-h-[78px] ${currentSection===s.id?"border-ink-600 bg-paper-300":"border-paper-400 bg-paper-200"}`}>
              <span className="readout mt-0.5 text-xs font-bold text-ink-600">{String(i+1).padStart(2,"0")}</span>
              <span className="min-w-0">
                <span className="block text-base font-semibold leading-tight text-ink-900">{s.name}</span>
                <span className="mt-0.5 block text-xs leading-tight text-ink-600">{s.zoneName}</span>
              </span>
              {s.id===currentSection && <span className="ml-auto text-xs font-medium text-ink-800">Here</span>}
            </button>)}
          </div>
        </div>
        {mode==="interior" && <div className="map-index">
          {[projectExhibits,roleExhibits].map((items,i)=><details key={i}>
            <summary>{i ? "Experience" : "Projects & research"} <span>{items.length} screens</span></summary>
            {items.map(item=><button key={item.key} onClick={()=>requestJump("role" in item.destination ? "briefing" : item.destination.research ? "research" : "projects", item.key)}>
              <span><small>{item.label}</small>{item.title}</span><span aria-hidden>→</span>
            </button>)}
          </details>)}
        </div>}
      </motion.div>
    </motion.div>}
  </AnimatePresence>;
}
