"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useLayoutEffect, useRef } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { getSection } from "@/data/sections";
import { getProject } from "@/data/projects";
import { getExperienceRole } from "@/data/cabinExhibits";
import { useDialogKeyboard } from "@/hooks/useDialogKeyboard";
import {
  AboutContent,
  ProjectsContent,
  ResearchContent,
  BriefingContent,
  RoleDetails,
  SkillsContent,
  ContactContent,
} from "@/components/content/SectionContents";

export default function SectionPanel() {
  const openPanel = useAppStore((s) => s.openPanel);
  const openProject = useAppStore((s) => s.openProject);
  const openRole = useAppStore((s) => s.openRole);
  const setPanel = useAppStore((s) => s.setPanel);
  const setProject = useAppStore((s) => s.setProject);
  const setRole = useAppStore((s) => s.setRole);
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const systemReducedMotion = useReducedMotion();

  const section = openPanel ? getSection(openPanel) : null;
  const project = openPanel === "projects" && openProject ? getProject(openProject) : null;
  const role = openPanel === "briefing" && openRole ? getExperienceRole(openRole) : null;
  const title = project?.title ?? role?.title ?? section?.name;
  const detailId = project?.id ?? role?.id ?? null;
  const index = openPanel === "projects" || openPanel === "briefing" ? openPanel : null;
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const previous = useRef<{ index: typeof index; detail: string | null }>({ index: null, detail: null });
  const listPosition = useRef({ projects: 0, briefing: 0 });
  const close = useCallback(() => setPanel(null), [setPanel]);
  useDialogKeyboard(Boolean(openPanel), dialogRef, closeRef, close);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = { index, detail: detailId };
    const body = bodyRef.current;
    if (!body) return;
    if (!index) {
      body.scrollTop = 0;
      return;
    }
    if (detailId) {
      body.scrollTop = 0;
      if (before.index === index && !before.detail) titleRef.current?.focus({ preventScroll: true });
    } else if (before.index === index && before.detail) {
      body.scrollTop = listPosition.current[index];
      const attribute = index === "projects" ? "data-project-card" : "data-role-card";
      const card = body.querySelector<HTMLButtonElement>("[" + attribute + '="' + CSS.escape(before.detail) + '"]');
      card?.focus({ preventScroll: true });
      if (card) {
        const bounds = card.getBoundingClientRect();
        const viewport = body.getBoundingClientRect();
        if (bounds.top < viewport.top || bounds.bottom > viewport.bottom) card.scrollIntoView({ block: "nearest" });
      } else {
        titleRef.current?.focus({ preventScroll: true });
      }
    } else {
      listPosition.current[index] = 0;
      body.scrollTop = 0;
    }
  }, [openPanel, index, detailId]);

  const openDetail = (id: string, list: "projects" | "briefing") => {
    listPosition.current[list] = bodyRef.current?.scrollTop ?? 0;
    if (list === "briefing") setRole(id);
    else setProject(id);
  };
  const transition = { duration: reducedMotion || systemReducedMotion ? 0 : .18 };

  return (
    <AnimatePresence>
      {openPanel && section && (
        <motion.div
          className="exhibit-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transition}
        >
          <div className="exhibit-scrim" aria-hidden="true" onClick={close} />
          <motion.aside
            ref={dialogRef}
            initial={{ y: 12 }}
            animate={{ y: 0 }}
            exit={{ y: 12 }}
            transition={transition}
            className="paper exhibit-panel"
            data-layout={role ? "role" : project || openPanel === "research" ? "feature" : openPanel === "projects" ? "gallery" : "standard"}
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <header className="exhibit-header">
              <div className="min-w-0">
                {detailId && (
                  <button type="button" className="exhibit-back"
                    onClick={() => project ? setProject(null) : setRole(null)}>
                    <span aria-hidden="true">←</span> {project ? "Back to projects" : "Back to experience"}
                  </button>
                )}
                <h2 ref={titleRef} tabIndex={-1} className="display exhibit-heading">{title}</h2>
              </div>
              <button ref={closeRef} type="button" onClick={close} className="exhibit-close" aria-label="Close panel">
                <span aria-hidden="true">×</span><span className="exhibit-close-label">Close</span>
              </button>
            </header>

            <div ref={bodyRef} tabIndex={0} aria-label="Exhibit content" className="exhibit-sheet">
              {openPanel === "cockpit" && <AboutContent />}
              {openPanel === "projects" && (
                <ProjectsContent openProject={openProject} setProject={id => {
                  if (id) openDetail(id, "projects");
                  else setProject(null);
                }} />
              )}
              {openPanel === "research" && <ResearchContent />}
              {openPanel === "briefing" && (
                role ? <RoleDetails id={role.id} /> : <BriefingContent onOpen={id => openDetail(id, "briefing")} />
              )}
              {openPanel === "systems" && <SkillsContent />}
              {openPanel === "comms" && <ContactContent />}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
