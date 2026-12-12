"use client";

import { useEffect, type RefObject } from "react";

let openerBeforeUnmount: HTMLElement | null = null;

/** The flight HUD is removed before the dialog can read document.activeElement. */
export function rememberDialogOpener(opener: HTMLElement) {
  openerBeforeUnmount = opener;
}

export function useDialogKeyboard(
  open: boolean, dialog: RefObject<HTMLElement | null>,
  initial: RefObject<HTMLButtonElement | null>, close: () => void,
  fallback = ".cabin-interaction",
) {
  useEffect(() => {
    if (!open) return;
    const previous = openerBeforeUnmount ?? document.activeElement;
    openerBeforeUnmount = null;
    const openedDialog = dialog.current;
    initial.current?.focus({ preventScroll:true });
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !dialog.current) return;
      const focusable = Array.from(dialog.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex="0"]',
      )).filter(element=>element.getClientRects().length>0);
      const first = focusable[0], last = focusable[focusable.length-1];
      if (!first || !last) return;
      if (!dialog.current.contains(document.activeElement) ||
          (event.shiftKey ? document.activeElement===first : document.activeElement===last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener("keydown",keydown);
    return () => {
      window.removeEventListener("keydown",keydown);
      requestAnimationFrame(()=>{
        const focusedDialog = document.activeElement?.closest('[role="dialog"][aria-modal="true"]');
        if (focusedDialog && focusedDialog !== openedDialog) return;
        const opener = previous instanceof HTMLElement && previous !== document.body
          ? (previous.isConnected ? previous : previous.id ? document.getElementById(previous.id) : null)
          : null;
        const restore = opener ?? document.querySelector<HTMLElement>(fallback);
        restore?.focus({ preventScroll:true });
      });
    };
  },[open,dialog,initial,close,fallback]);
}
