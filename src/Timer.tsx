import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDialog } from './Sheet';

const KEY = 'family-calendar-timer';
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** A slow oven dish can need hours. The disc is full until the last hour. */
const LONGEST = 12 * HOUR;
const PRESETS = [5, 10, 15, 20, 30, 60];

/** Running (the moment it ends, so a reload keeps the time) or paused (the milliseconds that are left). */
type Countdown = { endsAt: number } | { left: number };

const leftOf = (t: Countdown, now: number) => Math.min(LONGEST, Math.max(0, 'left' in t ? t.left : t.endsAt - now));
/** "Time is up" shows for one minute at most, so it never covers the calendar all day. */
const isOver = (t: Countdown, now: number) => 'endsAt' in t && now >= t.endsAt + MINUTE;

function read(): Countdown | null {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if ((Number.isFinite(t?.endsAt) || Number.isFinite(t?.left)) && !isOver(t, Date.now())) return t;
  } catch {
    // Unreadable or blocked storage means no timer.
  }
  return null;
}

// A browser permits sound only after a touch, so the tap that starts the timer prepares it.
let audio: AudioContext | undefined;
function prepareSound() {
  audio ??= new AudioContext();
  void audio.resume();
}
function chime() {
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

const START = 'start-timer';
/** Starts the timer from another part of the app. Call it from a tap, which the sound needs. */
export function startTimer(minutes: number) {
  prepareSound();
  dispatchEvent(new CustomEvent(START, { detail: minutes * MINUTE }));
}
/** What is left on this device's timer, or 0. */
export function timerLeft() {
  const timer = read();
  return timer ? leftOf(timer, Date.now()) : 0;
}

/** One countdown on this device: a disc that stays in sight. Everything else happens in the pop-out. */
export function Timer({ open, onOpen }: { open: boolean; onOpen: (open: boolean) => void }) {
  const [timer, setTimer] = useState(read);
  const [now, setNow] = useState(Date.now);

  const save = useCallback((next: Countdown | null) => {
    setTimer(next);
    setNow(Date.now());
    try {
      if (next) localStorage.setItem(KEY, JSON.stringify(next));
      else localStorage.removeItem(KEY);
    } catch {
      // The timer still works until the page closes.
    }
  }, []);

  useEffect(() => {
    const begin = (e: Event) => save({ endsAt: Date.now() + (e as CustomEvent<number>).detail });
    addEventListener(START, begin);
    return () => removeEventListener(START, begin);
  }, [save]);

  const running = timer !== null && 'endsAt' in timer;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  const left = timer && leftOf(timer, now);
  const up = left === 0;
  useEffect(() => {
    if (up) chime();
  }, [up]);
  const end = useCallback(() => {
    save(null);
    onOpen(false);
  }, [save, onOpen]);
  useEffect(() => {
    if (timer && isOver(timer, now)) end();
  }, [timer, now, end]);

  const start = (ms: number) => {
    prepareSound();
    save({ endsAt: Date.now() + ms });
  };

  return (
    <>
      {left !== null && !up && (
        <button className="timer timer-small" onClick={() => onOpen(true)} aria-label={`Timer, ${short(left)}${running ? '' : ', paused'}`}>
          <Face left={left} />
          <span className="timer-digits">{digits(left)}{!running && <small>Paused</small>}</span>
        </button>
      )}
      {(up || open) && (
        <PopOut title={up ? 'Time is up' : 'Timer'} close={up || !timer ? 'Close' : 'Make small'} onClose={up ? end : () => onOpen(false)} anywhere={up}>
          {left === null ? <Choose onStart={(minutes) => { start(minutes * MINUTE); onOpen(false); }} onIdle={onOpen} /> : (
            <>
              <Face left={left} numbers />
              <p className="timer-digits" role="timer">{digits(left)}</p>
              {!up && (
                <div className="row">
                  {running
                    ? <button className="primary" onClick={() => save({ left: leftOf(timer, Date.now()) })}>Pause</button>
                    : <button className="primary" onClick={() => start(left)}>Go on</button>}
                  <button disabled={left > HOUR - MINUTE && left <= HOUR} onClick={() => save(running ? { endsAt: timer.endsAt + MINUTE } : { left: left + MINUTE })}>Add 1 minute</button>
                  <button onClick={end}>Stop</button>
                </div>
              )}
            </>
          )}
        </PopOut>
      )}
    </>
  );
}

/** In the center, above an open sheet, which stays as it is behind it. `anywhere` = a touch on any part closes it, not only one outside. */
function PopOut({ title, close, onClose, anywhere, children }: { title: string; close: string; onClose: () => void; anywhere: boolean; children: React.ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useDialog(panel);
  return createPortal(
    <div className="timer-over" onClick={(e) => (anywhere || e.target === e.currentTarget) && onClose()}>
      <div className="timer timer-pop" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <header>
          <h2>{title}</h2>
          <button onClick={onClose}>{close}</button>
        </header>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function Choose({ onStart, onIdle }: { onStart: (minutes: number) => void; onIdle: (open: boolean) => void }) {
  const [minutes, setMinutes] = useState(25);
  // Choices that nobody uses make way again.
  useEffect(() => {
    const id = setTimeout(() => onIdle(false), MINUTE);
    return () => clearTimeout(id);
  }, [minutes, onIdle]);
  return (
    <div className="timer-choose">
      <div className="timer-presets" role="group" aria-label="Minutes">
        {PRESETS.map((n) => <button key={n} onClick={() => onStart(n)} aria-label={`Start ${n} minutes`}><b>{n}</b>min</button>)}
      </div>
      <div className="timer-own">
        <button className="icon" aria-label="One minute less" disabled={minutes === 1} onClick={() => setMinutes(minutes - 1)}>−</button>
        <output>{minutes} min</output>
        <button className="icon" aria-label="One minute more" disabled={minutes === 60} onClick={() => setMinutes(minutes + 1)}>+</button>
        <button className="primary" onClick={() => onStart(minutes)}>Start</button>
      </div>
      <p className="quiet phone-only">A locked phone makes no sound.</p>
    </div>
  );
}

/** The part of an hour that is left. The numbers go around as on a clock, and the red goes back to 0. */
function Face({ left, numbers }: { left: number; numbers?: boolean }) {
  const part = left / HOUR;
  const at = (minute: number, r: number) => {
    const angle = (minute / 60) * 2 * Math.PI;
    return [100 + r * Math.sin(angle), 100 - r * Math.cos(angle)] as const;
  };
  const [x, y] = at(part * 60, 74);
  return (
    <svg className="timer-face" viewBox="0 0 200 200" aria-hidden="true" data-part={part.toFixed(4)}>
      <circle cx="100" cy="100" r="78" className="timer-back" />
      {part >= 1 ? <circle cx="100" cy="100" r="74" className="timer-red" /> : part > 0 && (
        <path className="timer-red" d={`M100 100V26A74 74 0 ${part > 0.5 ? 1 : 0} 1 ${x} ${y}Z`} />
      )}
      {numbers && Array.from({ length: 12 }, (_, i) => {
        const [tx, ty] = at(i * 5, 89);
        return <text key={i} x={tx} y={ty}>{i * 5}</text>;
      })}
    </svg>
  );
}

export function digits(left: number) {
  const seconds = Math.ceil(left / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = left > HOUR ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}` : minutes;
  return `${hours}:${String(seconds % 60).padStart(2, '0')}`;
}
const short = (left: number) => (left > MINUTE ? `${Math.ceil(left / MINUTE)} min` : `${Math.ceil(left / 1000)} sec`);
