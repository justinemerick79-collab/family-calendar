import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDialog } from './Sheet';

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

/** One countdown on this device: large, or a small disc that stays in sight. */
export function Timer({ open, onOpen }: { open: boolean; onOpen: (open: boolean) => void }) {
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
  };
  const stop = () => {
    const at = Date.now();
    save(null);
    // Undo gives back the time that was left at the tap.
    setStopped({ timer: { left: leftOf(timer!, at) }, at });
    onOpen(false);
  };
  const undo = () => save({ endsAt: Date.now() + leftOf(stopped!.timer, 0) });

  if (up || open) {
    return (
      <Large title={up ? 'Time is up' : 'Timer'} close={up || !timer ? 'Close' : 'Make small'} onClose={() => { if (up) save(null); onOpen(false); }} anywhere={up}>
        {left === null ? <Choose onStart={start} /> : (
          <>
            <Face left={left} numbers />
            <p className="timer-digits" role="timer">{digits(left)}</p>
            {!up && (
              <div className="row">
                {'left' in timer!
                  ? <button className="primary" onClick={() => { prepareSound(); save({ endsAt: Date.now() + left }); }}>Go on</button>
                  : <button className="primary" onClick={() => save({ left: leftOf(timer!, Date.now()) })}>Pause</button>}
                <button disabled={left > HOUR - MINUTE} onClick={() => save('left' in timer! ? { left: left + MINUTE } : { endsAt: timer!.endsAt + MINUTE })}>Add 1 minute</button>
                <button onClick={stop}>Stop</button>
              </div>
            )}
          </>
        )}
      </Large>
    );
  }
  if (stopped) return <div className="timer timer-small" role="status"><button onClick={undo}>Undo stop</button></div>;
  if (left === null) return null;
  const paused = 'left' in timer!;
  return (
    <div className="timer timer-small">
      <button onClick={() => onOpen(true)} aria-label={`Timer, ${short(left)}${paused ? ', paused' : ''}`}>
        <Face left={left} />
        {paused ? 'Paused' : short(left)}
      </button>
    </div>
  );
}

/** Above an open sheet, which stays as it is behind it. `anywhere` = a touch on any part closes it. */
function Large({ title, close, onClose, anywhere, children }: { title: string; close: string; onClose: () => void; anywhere: boolean; children: React.ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useDialog(panel);
  return createPortal(
    <div className="timer timer-large" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel} onClick={anywhere ? onClose : undefined} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <header>
        <h2>{title}</h2>
        <button onClick={onClose}>{close}</button>
      </header>
      {children}
    </div>,
    document.body,
  );
}

function Choose({ onStart }: { onStart: (minutes: number) => void }) {
  const [minutes, setMinutes] = useState(25);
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

/** The part of an hour that is left. Its edge moves clockwise to 0, as a clock hand does. */
function Face({ left, numbers }: { left: number; numbers?: boolean }) {
  const part = left / HOUR;
  const at = (minute: number, r: number) => {
    const angle = (minute / 60) * 2 * Math.PI;
    return [100 - r * Math.sin(angle), 100 - r * Math.cos(angle)] as const;
  };
  const [x, y] = at(part * 60, 74);
  return (
    <svg className="timer-face" viewBox="0 0 200 200" aria-hidden="true" data-part={part.toFixed(4)}>
      <circle cx="100" cy="100" r="78" className="timer-back" />
      {part >= 1 ? <circle cx="100" cy="100" r="74" className="timer-red" /> : part > 0 && (
        <path className="timer-red" d={`M100 100V26A74 74 0 ${part > 0.5 ? 1 : 0} 0 ${x} ${y}Z`} />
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
