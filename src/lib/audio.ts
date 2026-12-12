"use client";

/**
 * Procedural ambient audio — no audio files, no licensing issues.
 * A filtered noise source approximates cabin/engine ambience.
 * Starts only after an explicit user toggle (autoplay-safe) and is quiet.
 */

let ctx: AudioContext | null = null;
let gainNode: GainNode | null = null;
let started = false;
let filterNode: BiquadFilterNode | null = null;

export function startAmbience(interior: boolean) {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      // Brown noise — deep, engine-like rumble
      let last = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filterNode = filter;
      filter.type = "lowpass";
      filter.frequency.value = 220;

      gainNode = ctx.createGain();
      gainNode.gain.value = 0;

      src.connect(filter).connect(gainNode).connect(ctx.destination);
      src.start();
      started = true;
    }
    if (ctx.state === "suspended") void ctx.resume();
    if (gainNode && ctx) {
      const target = interior ? 0.05 : 0.09;
      gainNode.gain.cancelScheduledValues(ctx.currentTime);
      gainNode.gain.linearRampToValueAtTime(target, ctx.currentTime + 1.2);
    }
  } catch {
    // Audio is a nice-to-have; never let it break the experience.
  }
}

export function startFlightAudio(phase: string, interior: boolean, reading: boolean) {
  startAmbience(interior);
  if (!ctx || !gainNode || !filterNode) return;
  gainNode.gain.cancelScheduledValues(ctx.currentTime);
  const takeoff = phase === "takeoff";
  const target = takeoff ? .18 : interior ? .045 : .078;
  gainNode.gain.setTargetAtTime(reading ? target * .4 : target, ctx.currentTime, .29);
  filterNode.frequency.setTargetAtTime(takeoff ? 520 : interior ? 180 : 390, ctx.currentTime, .35);
}

function tone(frequency: number, volume: number, duration: number, delay = 0, type: OscillatorType = "sine") {
  if (!ctx || ctx.state !== "running") return;
  const time = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const envelope = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, time);
  envelope.gain.setValueAtTime(.0001, time);
  envelope.gain.exponentialRampToValueAtTime(volume, time + .012);
  envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
  oscillator.connect(envelope).connect(ctx.destination);
  oscillator.start(time);
  oscillator.stop(time + duration + .01);
}

export function playFootstep(surface: "stairs" | "apron" | "carpet") {
  tone(surface === "stairs" ? 190 : 75, surface === "carpet" ? .027 : .04, .12, 0, surface === "stairs" ? "triangle" : "sine");
  if (surface === "stairs") tone(580, .013, .13);
}

export function playSeatbeltChime() {
  tone(654, .043, .32);
  tone(523, .04, .36, .16);
}

export function stopAmbience() {
  if (!started || !ctx || !gainNode) return;
  gainNode.gain.cancelScheduledValues(ctx.currentTime);
  gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
}

/** Short soft click for UI interactions (only when sound is on). */
export function uiClick(soundOn: boolean) {
  if (!soundOn || !ctx) return;
  try {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.value = 640;
    g.gain.setValueAtTime(0.03, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch {
    /* ignore */
  }
}
