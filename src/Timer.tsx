import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDialog } from './Sheet';
import { useWide } from './useWide';

const KEY = 'family-calendar-timer';
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const UNDO_MS = 5000;
const PRESETS = [5, 10, 15, 20, 30, 60];

/** Running (the moment it ends, so a reload keeps the time) or paused (the milliseconds that are left). */
type Countdown = { endsAt: number } | { left: number };

const leftOf = (t: Countdown, now: number) => Math.min(HOUR, Math.max(0, 'left' in t ? t.left : t.endsAt - now));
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

/** One countdown on this device. It stays in the sidebar, or is a small disc on a phone, and can open as a pop-out. */
export function Timer({ open, onOpen }: { open: boolean; onOpen: (open: boolean) => void }) {
  const wide = useWide();
  const [timer, setTimer] = useState(read);
  const [stopped, setStopped] = useState<{ timer: Countdown; at: number } | null>(null);
  const [now, setNow] = useState(Date.now);

  const save = useCallback((next: Countdown | null) => {
    setTimer(next);
    setStopped(null);
    setNow(Date.now());
    try {
      if (next) localStorage.setItem(KEY, JSON.stringify(next));
      else localStorage.removeItem(KEY);
    } catch {
      // The timer still works until the page closes.
    }
  }, []);

  const active = Boolean(stopped) || (timer !== null && 'endsAt' in timer);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);

  const left = timer && leftOf(timer, now);
  const up = left === 0;
  useEffect(() => {
    if (up) chime();
  }, [up]);
  useEffect(() => {
    if (timer && isOver(timer, now)) {
      save(null);
      onOpen(false);
    }
    if (stopped && now >= stopped.at + UNDO_MS) setStopped(null);
  }, [timer, stopped, now, save, onOpen]);

  const start = (minutes: number) => {
    prepareSound();
    save({ endsAt: Date.now() + minutes * MINUTE });
    onOpen(false);
  };
  const stop = () => {
    const at = Date.now();
    save(null);
    // Undo gives back the time that was left at the tap.
    setStopped({ timer: { left: leftOf(timer!, at) }, at });
    onOpen(false);
  };
  const undo = () => save({ endsAt: Date.now() + leftOf(stopped!.timer, 0) });

  const paused = timer !== null && 'left' in timer;
  const controls = (
    <>
      {paused
        ? <button className="primary" onClick={() => { prepareSound(); save({ endsAt: Date.now() + left! }); }}>Go on</button>
        : <button className="primary" onClick={() => save({ left: leftOf(timer!, Date.now()) })}>Pause</button>}
      <button onClick={stop}>Stop</button>
    </>
  );
  const choose = <Choose onStart={start} onIdle={onOpen} />;
  const undoButton = <button onClick={undo}>Undo stop</button>;
  const popOut = (up || (open && (timer || !wide))) && (
    <PopOut title={up ? 'Time is up' : 'Timer'} close={up || !timer ? 'Close' : 'Make small'} onClose={() => { if (up) save(null); onOpen(false); }} anywhere={up}>
      {left === null ? choose : (
        <>
          <Face left={left} numbers />
          <p className="timer-digits" role="timer">{digits(left)}</p>
          {!up && (
            <div className="row">
              {controls}
              <button disabled={left > HOUR - MINUTE} onClick={() => save('left' in timer! ? { left: left + MINUTE } : { endsAt: timer!.endsAt + MINUTE })}>Add 1 minute</button>
            </div>
          )}
        </>
      )}
    </PopOut>
  );

  if (!wide) {
    return (
      <>
        {popOut}
        {stopped ? <div className="timer timer-small" role="status">{undoButton}</div> : left !== null && !up && (
          <div className="timer timer-small">
            <button onClick={() => onOpen(true)} aria-label={`Timer, ${short(left)}${paused ? ', paused' : ''}`}>
              <Face left={left} />
              {paused ? 'Paused' : short(left)}
            </button>
          </div>
        )}
      </>
    );
  }
  return (
    <>
      {popOut}
      {(open || stopped || timer) && !up && (
        <section className="timer timer-card" role="group" aria-label="Timer">
          {left !== null ? (
            <>
              <Face left={left} />
              <p className="timer-digits" role="timer">{digits(left)}</p>
              <div className="row">
                {controls}
                <button onClick={() => onOpen(true)}>Make larger</button>
              </div>
            </>
          ) : stopped && !open ? <div role="status">{undoButton}</div> : (
            <>
              <header>
                <h2>Timer</h2>
                <button onClick={() => onOpen(false)}>Close</button>
              </header>
              {choose}
            </>
          )}
        </section>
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

function digits(left: number) {
  const seconds = Math.ceil(left / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
const short = (left: number) => (left > MINUTE ? `${Math.ceil(left / MINUTE)} min` : `${Math.ceil(left / 1000)} sec`);
