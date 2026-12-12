"use client";

import { useLayoutEffect } from "react";
import { useAppStore } from "@/stores/useAppStore";

type PanelView = Pick<ReturnType<typeof useAppStore.getState>, "openPanel" | "openProject" | "openRole">;
type PanelEntry = PanelView & { depth: number };
const HISTORY_KEY = "aircraftPanel";
const cabin: PanelView = { openPanel: null, openProject: null, openRole: null };

function panelView({ openPanel, openProject, openRole }: PanelView): PanelView {
  return {
    openPanel,
    openProject: openPanel === "projects" ? openProject : null,
    openRole: openPanel === "briefing" ? openRole : null,
  };
}

function sameView(a: PanelView, b: PanelView) {
  return a.openPanel === b.openPanel && a.openProject === b.openProject && a.openRole === b.openRole;
}

function readEntry(): PanelEntry | undefined {
  return window.history.state?.[HISTORY_KEY];
}

function writeEntry(view: PanelView, depth: number, replace = false) {
  // Keep Next's route state while adding a same-URL entry for the exhibit.
  const state = { ...window.history.state, [HISTORY_KEY]: { ...view, depth } };
  if (replace) window.history.replaceState(state, "");
  else window.history.pushState(state, "");
}

export function usePanelHistory() {
  useLayoutEffect(() => {
    const pathname = window.location.pathname;
    let pendingTraversal = false;
    const sync = (view: PanelView) => {
      const current = readEntry();
      if (pendingTraversal || sameView(view, current ?? cabin)) return;

      const depth = current?.depth ?? 0;
      if (!view.openPanel) {
        if (depth) {
          pendingTraversal = true;
          window.history.go(-depth);
        }
        return;
      }

      const detail = Boolean(view.openProject || view.openRole);
      const samePanel = current?.openPanel === view.openPanel;
      if (samePanel && depth === 2 && !detail) {
        pendingTraversal = true;
        window.history.back();
        return;
      }

      const list = { ...cabin, openPanel: view.openPanel };
      if (!depth) {
        writeEntry(list, 1);
        if (detail) writeEntry(view, 2);
      } else if (depth === 1 && detail) {
        if (!samePanel) writeEntry(list, 1, true);
        writeEntry(view, 2);
      } else {
        writeEntry(view, depth, true);
      }
    };

    const restore = () => {
      pendingTraversal = false;
      if (window.location.pathname !== pathname) return;
      const view = panelView(readEntry() ?? cabin);
      const state = useAppStore.getState();
      if (sameView(view, panelView(state))) return;
      const project = view.openProject;
      useAppStore.setState({
        ...view,
        openedProjects: project && !state.openedProjects.includes(project)
          ? [...state.openedProjects, project] : state.openedProjects,
      });
    };

    if (readEntry()) restore();
    else sync(panelView(useAppStore.getState()));
    window.addEventListener("popstate", restore);
    const unsubscribe = useAppStore.subscribe((next, prev) => {
      const view = panelView(next);
      if (!sameView(view, panelView(prev))) sync(view);
    });
    return () => {
      unsubscribe();
      window.removeEventListener("popstate", restore);
    };
  }, []);
}
