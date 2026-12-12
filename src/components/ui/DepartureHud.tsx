"use client";

import { rememberDialogOpener } from "@/hooks/useDialogKeyboard";

import { getSection } from "@/data/sections";
import { getCabinExhibit } from "@/data/cabinExhibits";
import { useEffect, useRef, useState } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { useIsTouch } from "@/hooks/useIsMobile";
import { startFlightAudio, playFootstep, playSeatbeltChime, stopAmbience } from "@/lib/audio";

const stages = ["Board", "Sit", "Fly", "Explore"];

export default function DepartureHud() {
  const phase = useAppStore(s => s.departure);
  const mode = useAppStore(s => s.mode);
  const sound = useAppStore(s => s.soundOn);
  const surface = useAppStore(s => s.walkSurface);
  const near = useAppStore(s => s.nearAssignedSeat);
  const guided = useAppStore(s => s.guidedBoarding);
  const currentSection = useAppStore(s=>s.currentSection);
  const exhibit = useAppStore(s=>s.nearbyExhibit);
  const seat = useAppStore(s=>s.seatAt);
  const popup = useAppStore(s=>s.hudPopup);
  const setPopup = useAppStore(s=>s.setHudPopup);
  const menu = popup === "controls", pass = popup === "pass";
  const hudRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const passRef = useRef<HTMLButtonElement>(null);
  const time = useAppStore(s=>s.timeOfDay);
  const reducedMotion = useAppStore(s=>s.reducedMotion);
  const blocked = useAppStore(s => !!(s.openPanel || s.mapOpen || s.helpOpen || s.settingsOpen));
  const touch = useIsTouch();
  const [canUnbuckle, setCanUnbuckle] = useState(false);
  useEffect(() => {
    if (phase !== "unbuckle") { setCanUnbuckle(false); return; }
    const timer = window.setTimeout(() => setCanUnbuckle(true), 650);
    return () => window.clearTimeout(timer);
  }, [phase]);
  const airport = phase === "arrival" || phase === "stairs";
  const cabin = phase === "cruise" && mode === "interior";

  useEffect(() => {
    if (sound) startFlightAudio(phase, mode === "interior", blocked);
    else stopAmbience();
  }, [phase, mode, blocked, sound]);
  useEffect(() => stopAmbience, []);
  useEffect(() => {
    if (!sound || !surface || blocked || phase === "takeoff") return;
    const play = () => { if (!document.hidden) playFootstep(surface); };
    const interval = setInterval(play, surface === "stairs" ? 410 : 350);
    return () => clearInterval(interval);
  }, [surface, phase, blocked, sound]);
  useEffect(() => {
    if (phase === "unbuckle" && useAppStore.getState().soundOn) playSeatbeltChime();
  }, [phase]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.repeat || useAppStore.getState().hudPopup || blocked || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
          (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable='true']"))) return;
      const state = useAppStore.getState();
      if (event.code === "KeyM" && cabin) state.toggleMap(true);
      if (event.code === "KeyE") {
        if (phase === "find-seat") {
          if (near) state.sitAssignedSeat();
          else state.guideBoarding();
        }
        if (phase === "unbuckle" && canUnbuckle) state.unbuckle();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [phase, blocked, canUnbuckle, cabin, near]);

  useEffect(() => { setPopup(null); }, [phase,mode,blocked,setPopup]);
  useEffect(() => {
    const cancelWalk = () => useAppStore.setState({ guidedBoarding:false, walkSurface:null });
    window.addEventListener("blur", cancelWalk);
    document.addEventListener("visibilitychange", cancelWalk);
    return () => {
      window.removeEventListener("blur", cancelWalk);
      document.removeEventListener("visibilitychange", cancelWalk);
    };
  }, []);
  useEffect(() => {
    if (!menu && !pass) return;
    const close = () => { setPopup(null); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close();
      (menu ? moreRef : passRef).current?.focus({ preventScroll: true });
    };
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !hudRef.current?.contains(event.target)) close();
    };
    window.addEventListener("keydown", escape);
    window.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("pointerdown", outside);
    };
  }, [menu, pass, setPopup]);
  if (blocked) return null;
  const app=useAppStore.getState();
  const flying=phase==="takeoff" || phase==="belted";
  const nearby = getCabinExhibit(exhibit);
  const seating = phase === "find-seat";
  const inFlight = flying || phase === "airborne";
  const activeStage = airport ? 0 : seating ? 1 : inFlight ? 2 : 3;
  const exploring = cabin && !seat && currentSection === "cockpit" && !nearby;
  const openProjects = (event: React.MouseEvent<HTMLButtonElement>) => {
    rememberDialogOpener(event.currentTarget);
    app.setPanel("projects");
  };
  const walkHint = touch ? "Drag the stick to walk. Swipe to look around." : "Hold W or ↑ to walk. Drag to look around.";
  const boarding = phase === "stairs";
  const title = airport
    ? guided ? boarding ? "Walking up the stairs" : "Walking to the jet" : boarding ? "Head up the stairs" : "Board the jet"
    : seating ? guided ? "Walking to 2A" : "Take your seat"
    : phase === "belted" ? "Getting ready for takeoff"
    : phase === "airborne" ? "Above the clouds"
    : phase === "takeoff" ? "Taking off"
    : "Explore the cabin";
  const instruction = airport
    ? guided ? "You’ll enter through the forward door." : boarding ? "Walk through the open door or let us guide you." : touch ? "Tap below to board, or drag the joystick toward the gold marker." : "Follow the gold marker to explore my engineering portfolio."
    : seating ? guided ? "Your window seat is on the right." : near ? "You’re beside 2A. Sit down to start takeoff." : "Follow the gold marker to seat 2A on your right, or use the button below."
    : phase === "unbuckle" ? "The seat belt sign is off. Stand up to browse my work." : "";
  return <div ref={hudRef} className="trip-hud" data-phase={phase} data-motion={reducedMotion ? "reduced" : "normal"}>
    {popup && <div className="trip-dismiss" onClick={()=>setPopup(null)} aria-hidden="true"/>}
    <header className="trip-strip">
      <div className="trip-identity">
        <span className="flight-monogram" aria-hidden="true">HJ</span>
        <div>
          <strong aria-live={cabin ? "polite" : "off"}>{cabin ? getSection(currentSection).zoneName : "Harshil Jadawala"}</strong>
          <small>{cabin ? "Flight HJ 001" : "Mechanical Engineering · York University"}</small>
          <a className="mobile-field" href="/recruiter">Recruiter mode ↗</a>
        </div>
      </div>
      <nav aria-label="Flight controls">
        <a className="recruiter-nav" href="/recruiter">Recruiter mode ↗</a>
        {!inFlight && <button id="flight-projects-trigger" aria-label="View projects" onClick={openProjects}>Projects</button>}
        {cabin && <button className="quick-roles" onClick={event=>{rememberDialogOpener(event.currentTarget);app.setPanel("briefing");}}>Experience</button>}
        {cabin && <button data-map-trigger aria-keyshortcuts="M" onClick={()=>app.toggleMap(true)}>Map</button>}
        {(airport || seating) && <button ref={passRef} className="boarding-pass-button" aria-label="Boarding pass 2A" aria-expanded={pass}
          aria-controls={pass ? "boarding-pass" : undefined} onClick={()=>{setPopup(pass ? null : "pass");}}>
          <span aria-hidden="true">2A</span>
        </button>}
        <button ref={moreRef} aria-label="More flight controls" aria-expanded={menu} aria-controls={menu?"flight-controls-menu":undefined}
          onClick={()=>{setPopup(menu ? null : "controls");}}><span className="control-word">Controls</span><span className="control-dots" aria-hidden>•••</span></button>
      </nav>
    </header>
    {pass && <div id="boarding-pass" className="trip-pop boarding-pass">
      <div><small>BOARDING PASS</small><strong>HJ 001</strong></div>
      <div><b>2A</b><span>Forward lounge<br/>Right window seat</span></div>
    </div>}
    {menu && <div id="flight-controls-menu" className="trip-pop flight-control-panel">
      <section aria-label="Flight settings">
        <button aria-pressed={sound} onClick={app.toggleSound}>Sound <span>{sound?"On":"Off"}</span></button>
        {!flying && <label>Time of day <select value={time} onChange={e=>app.setTimeOfDay(e.target.value as typeof time)}>
          <option value="morning">Morning</option><option value="evening">Sunset</option><option value="midnight">Midnight</option>
        </select></label>}
        <button aria-pressed={reducedMotion} onClick={()=>app.setReducedMotion(!reducedMotion)}>Reduced motion <span>{reducedMotion?"On":"Off"}</span></button>
      </section>
      <section aria-label="Flight actions">
        {cabin && <button className="mobile-roles" onClick={()=>{setPopup(null);app.setPanel("briefing");}}>Experience <span aria-hidden>→</span></button>}
        <a href="/recruiter">Recruiter mode <span aria-hidden>↗</span></a>
        {airport && <button onClick={()=>{setPopup(null);app.guideBoarding();}}>Board automatically <span aria-hidden>→</span></button>}
        {(airport || phase === "find-seat") && <button onClick={()=>app.board("cockpit")}>Skip to cabin <span aria-hidden>→</span></button>}
        {cabin && <button onClick={app.exitToExterior}>View aircraft in cruise <span aria-hidden>→</span></button>}
        {!airport && <button onClick={app.replayDeparture}>Replay departure <span aria-hidden>↺</span></button>}
      </section>
      {(cabin || airport || phase === "find-seat") && (
        <section aria-label="Movement controls" className="flight-input-guide">
          {touch ? "Use the joystick to walk and drag the scene to look around." : (
            <><kbd>WASD</kbd> to walk · Drag to look{cabin && <> · <kbd>Space</kbd> to jump · <kbd>M</kbd> for map</>}</>
          )}
        </section>
      )}
    </div>}
    {phase !== "cruise" && !menu && !pass && (
      <section className="departure-mission" data-compact={inFlight || guided} aria-label="Departure mission">
        {!inFlight && <ol className="mission-steps" aria-label="Flight progress">
          {stages.map((label, i) => <li key={label} aria-current={activeStage === i ? "step" : undefined}
            data-complete={i < activeStage}>{label}</li>)}
        </ol>}
        <div aria-live="polite" aria-atomic="true">
          <h2>{title}</h2>
          {instruction && <p>{instruction}</p>}
        </div>
        <div className="mission-actions">
          {airport && !guided && <button className="mission-action main-action" onClick={app.guideBoarding}>
            {boarding ? "Walk me inside" : "Board automatically"} <span aria-hidden>→</span></button>}
          {seating && !guided && <button className="mission-action main-action" onClick={near ? app.sitAssignedSeat : app.guideBoarding}>
            {near ? "Sit in 2A" : "Take me to 2A"} {!touch && <kbd>E</kbd>}</button>}
          {guided && <button className="mission-action alternative" onClick={()=>useAppStore.setState({guidedBoarding:false})}>Stop walking</button>}
          {flying && <button className="mission-action alternative" onClick={()=>app.finishTakeoff()}>Skip takeoff</button>}
          {phase === "unbuckle" && <button className="mission-action main-action" disabled={!canUnbuckle} onClick={app.unbuckle}>
            Unbuckle and stand {!touch && <kbd>E</kbd>}</button>}
          {phase === "arrival" && !guided && <button className="mission-action alternative" onClick={()=>app.board("cockpit")}>Skip to cabin</button>}
        </div>
        {(airport || (seating && !near)) && !guided && <p className="walk-hint">{walkHint}</p>}
      </section>
    )}
    {cabin && !menu && <div className="cabin-dock">
      {exploring && <p>{touch ? "Drag the joystick to walk. Swipe to look around and tap a screen to open it." : "Walk down the aisle and click a screen, or choose a destination."}</p>}
      <div>
        {exploring && <button className="mission-action main-action" onClick={()=>app.toggleMap(true)}>Explore by map <span aria-hidden>→</span></button>}
        <button className={"mission-action cabin-interaction " + (exploring ? "alternative" : "main-action")} aria-keyshortcuts="E" onClick={()=>{
          if (seat) app.setSeatAt(null);
          else if (nearby) app.openCabinExhibit(nearby.key);
          else app.setPanel(currentSection);
        }}>{seat ? "Stand up" : nearby ? "Open " + nearby.title : currentSection === "cockpit" ? "About me" : "Open " + getSection(currentSection).name}
          {!touch && <kbd aria-hidden>E</kbd>}</button>
      </div>
    </div>}
    {phase==="cruise" && mode==="landing" && !menu && <div className="cabin-dock">
      <button className="mission-action main-action" onClick={()=>{ if (!app.resumeCabin()) app.board("cockpit"); }}>Enter cabin →</button>
    </div>}
  </div>;
}
