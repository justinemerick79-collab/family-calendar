import { useEffect, useState, useSyncExternalStore } from 'react';

const KEY = 'family-calendar-timer';
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
/** A slow oven dish can need hours. The disc is full until the last hour. */
const LONGEST = 12 * HOUR;
/** A step says "Time is up" until a person clears it, but not for the next dinner. */
const KEEP_STEP = 4 * HOUR;

/**
 * One countdown on this device: running (the moment it ends, so a reload keeps the time) or paused (the milliseconds that are left).
 * `name` says what it is for, and is empty for a timer from the Timer button. `step` = it belongs to a step of a recipe.
 */
export type Countdown = { id: string; name: string; step?: boolean } & ({ endsAt: number } | { left: number });

export const isRunning = (t: Countdown): t is Countdown & { endsAt: number } => 'endsAt' in t;
export const leftOf = (t: Countdown, now: number) => Math.min(LONGEST, Math.max(0, isRunning(t) ? t.endsAt - now : t.left));
/** "Time is up" shows in the center for one minute at most, so it never covers the calendar all day. */
export const isCalling = (t: Countdown, now: number) => isRunning(t) && now >= t.endsAt && now < t.endsAt + MINUTE;
const isOver = (t: Countdown, now: number) => isRunning(t) && now >= t.endsAt + (t.step ? KEEP_STEP : MINUTE);

function read(): Countdown[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    // Before 2026-12-25 there was one timer, with no ID.
    const all = Array.isArray(saved) ? saved : [{ id: 'first', name: '', ...saved }];
    return all.filter((t) => t && (Number.isFinite(t.endsAt) || Number.isFinite(t.left)) && !isOver(t, Date.now()));
  } catch {
    // Unreadable or blocked storage means no timer.
    return [];
  }
}

let timers = read();
const watchers = new Set<() => void>();
function change(next: Countdown[]) {
  timers = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The timers still work until the page closes.
  }
  watchers.forEach((tell) => tell());
}

/** Starts a timer, or starts the one with this ID again. Call it from a tap, which the sound needs. */
export function startTimer(minutes: number, about: { id: string; name: string; step?: boolean } = { id: crypto.randomUUID(), name: '' }) {
  prepareSound();
  putTimer({ ...about, endsAt: Date.now() + minutes * MINUTE });
}
export function putTimer(timer: Countdown) {
  change(timers.some((t) => t.id === timer.id) ? timers.map((t) => (t.id === timer.id ? timer : t)) : [...timers, timer]);
}
export const stopTimer = (id: string) => change(timers.filter((t) => t.id !== id));

const watch = (tell: () => void) => {
  watchers.add(tell);
  return () => watchers.delete(tell);
};
/** All timers of this device, and a clock that moves only while one of them runs. */
export function useTimers() {
  const all = useSyncExternalStore(watch, () => timers);
  const [now, setNow] = useState(Date.now);
  const running = all.some(isRunning);
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const id = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (timers.some((t) => isOver(t, time))) change(timers.filter((t) => !isOver(t, time)));
    }, 250);
    return () => clearInterval(id);
  }, [all, running]);
  return { timers: all, now };
}

// A browser permits sound only after a touch, so the tap that starts a timer prepares it.
let audio: AudioContext | undefined;
export function prepareSound() {
  audio ??= new AudioContext();
  void audio.resume();
}
export function chime() {
  if (audio?.state !== 'running') return;
  for (const delay of [0, 1.2, 2.4]) {
    const at = audio.currentTime + delay;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 660;
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.4, at + 0.03);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 1.2);
  }
}
