"use client";

import { useCallback, useEffect, useRef } from "react";
import { inputBlocked, useAppStore } from "@/stores/useAppStore";
import { useIsTouch } from "@/hooks/useIsMobile";
import { touchMove, touchJump, resetTouchMove } from "@/lib/touchControls";

/** Max knob travel from the stick centre, in px. */
const TRAVEL = 25;

/**
 * On-screen analog joystick for touch devices — walk the cabin with the left
 * thumb while the rest of the screen stays free for drag-look and tapping
 * exhibits. Writes straight into the shared `touchMove` vector; the interior
 * rig consumes it exactly like WASD input.
 */
export default function TouchControls() {
  const mode = useAppStore((s) => s.mode);
  const departure = useAppStore(s => s.departure);
  const airport = departure === "arrival" || departure === "stairs";
  const blocked = useAppStore(s => inputBlocked(s) || !!s.seatAt);
  const isTouch = useIsTouch();
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);

  const release = useCallback(() => {
    const active = pointer.current;
    pointer.current = null;
    resetTouchMove();
    if (active && baseRef.current?.hasPointerCapture(active.id)) baseRef.current.releasePointerCapture(active.id);
    if (knobRef.current) knobRef.current.style.transform = "translate(0px, 0px)";
  }, []);

  const visible = isTouch && (mode === "interior" || airport) && departure !== "unbuckle" && !blocked;
  useEffect(() => {
    if (!visible) return;
    window.addEventListener("blur", release);
    window.addEventListener("resize", release);
    document.addEventListener("visibilitychange", release);
    return () => {
      window.removeEventListener("blur", release);
      window.removeEventListener("resize", release);
      document.removeEventListener("visibilitychange", release);
      release();
    };
  }, [visible, release]);

  function applyPointer(e: React.PointerEvent) {
    const active = pointer.current;
    if (!active || active.id !== e.pointerId) return;
    let dx = e.clientX - active.x;
    let dy = e.clientY - active.y;
    const len = Math.hypot(dx, dy);
    if (len > TRAVEL) {
      dx = (dx / len) * TRAVEL;
      dy = (dy / len) * TRAVEL;
    }
    touchMove.right = dx / TRAVEL;
    touchMove.forward = -dy / TRAVEL; // screen-up = walk forward
    knobRef.current!.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  if (!visible) return null;

  return (
    <>
    <div
      ref={baseRef}
      className="walk-stick"
      data-cabin={departure === "cruise"}
      role="application"
      aria-label="Movement joystick — drag to walk"
      onPointerDown={(e) => {
        if (pointer.current || e.button !== 0) return;
        const base = e.currentTarget;
        const rect = base.getBoundingClientRect();
        pointer.current = { id: e.pointerId, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        base.setPointerCapture(e.pointerId);
        applyPointer(e);
      }}
      onPointerMove={applyPointer}
      onPointerUp={(e) => {
        if (e.pointerId === pointer.current?.id) release();
      }}
      onPointerCancel={(e) => {
        if (e.pointerId === pointer.current?.id) release();
      }}
      onLostPointerCapture={(e) => {
        if (e.pointerId === pointer.current?.id) release();
      }}
    >
      <div aria-hidden ref={knobRef} className="stick-knob" />
    </div>
    {departure === "cruise" && (
      <button
        type="button"
        className="cabin-jump"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          touchJump.requested = true;
        }}
        onClick={(e) => {
          e.stopPropagation();
          // Keyboard and assistive activation have no preceding pointer event.
          if (e.detail === 0) touchJump.requested = true;
        }}
        aria-label="Jump"
      >
        Jump
      </button>
    )}
    </>
  );
}
