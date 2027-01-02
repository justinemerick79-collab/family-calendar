import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Help } from './Help';
import { useDialog } from './Sheet';
import { chime, HOUR, isCalling, isRunning, leftOf, MINUTE, prepareSound, putTimer, startTimer, stopTimer, useTimers, type Countdown } from './timers';

const PRESETS = [5, 10, 15, 20, 30, 60];

/** What the pop-out shows: the ID of a timer, the choices for a new one, or nothing. */
export type TimerOpen = string | 'new' | null;

/** The running timers of this device, always in sight. Everything else happens in the pop-out. */
export function Timer({ open, onOpen }: { open: TimerOpen; onOpen: (open: TimerOpen) => void }) {
  const { timers, now } = useTimers();
  const calling = timers.filter((t) => isCalling(t, now));
  // Each timer has its own sound, also when "Time is up" already shows for another one.
  const calls = calling.map((t) => t.id).join('\n');
  const heard = useRef<string[]>([]);
  useEffect(() => {
    const ids = calls ? calls.split('\n') : [];
    if (ids.some((id) => !heard.current.includes(id))) chime();
    heard.current = ids;
  }, [calls]);

  const up = calling[0];
  const shown = up ?? timers.find((t) => t.id === open && leftOf(t, now) > 0);
  const left = shown && leftOf(shown, now);
  const small = timers.filter((t) => leftOf(t, now) > 0);
  const stop = (id: string) => {
    stopTimer(id);
    if (open === id) onOpen(null);
  };

  return (
    <>
      {small.length > 0 && (
        <div className="timers" role="group" aria-label="Timers">
          {small.map((t) => <TimerButton key={t.id} timer={t} now={now} className="timer-small" onOpen={onOpen} />)}
        </div>
      )}
      {shown && left !== undefined ? (
        <PopOut key={shown.id} title={up ? 'Time is up' : 'Timer'} close={up ? 'Close' : 'Make small'} onClose={up ? () => stop(up.id) : () => onOpen(null)} anywhere={!!up}>
          {shown.name && <p className="detail"><b>{shown.name}</b></p>}
          <Face left={left} numbers />
          <p className="timer-digits" role="timer">{digits(left)}</p>
          {!up && (
            <div className="row">
              <PauseButton timer={shown} />
              <button disabled={left > HOUR - MINUTE && left <= HOUR} onClick={() => putTimer(isRunning(shown) ? { ...shown, endsAt: shown.endsAt + MINUTE } : { ...shown, left: left + MINUTE })}>Add 1 minute</button>
              <button onClick={() => stop(shown.id)}>Stop</button>
            </div>
          )}
        </PopOut>
      ) : open === 'new' && (
        <PopOut title="Timer" close="Close" onClose={() => onOpen(null)} anywhere={false}>
          <Choose onStart={(minutes) => { startTimer(minutes); onOpen(null); }} onIdle={onOpen} />
        </PopOut>
      )}
    </>
  );
}

function PauseButton({ timer }: { timer: Countdown }) {
  const { id, name, step } = timer;
  const about = { id, name, ...(step && { step }) };
  return isRunning(timer)
    ? <button className="primary" onClick={() => putTimer({ ...about, left: leftOf(timer, Date.now()) })}>Pause</button>
    : <button className="primary" onClick={() => { prepareSound(); putTimer({ ...about, endsAt: Date.now() + timer.left }); }}>Go on</button>;
}

/** The disc and the time of one timer, as one target. In a recipe the step is next to it, so it needs no name there. */
export function TimerButton({ timer, now, className, onOpen }: { timer: Countdown; now: number; className: string; onOpen: (id: string) => void }) {
  const left = leftOf(timer, now);
  const paused = !isRunning(timer);
  const inStep = className === 'timer-step';
  return (
    <button className={`timer ${className}`} onClick={() => onOpen(timer.id)}>
      <Face left={left} label={inStep ? 'Step timer, ' : 'Timer, '} />
      <span className="timer-digits">{digits(left)}{timer.name && !inStep && <small> {timer.name}</small>}{paused && <small> Paused</small>}</span>
    </button>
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

function Choose({ onStart, onIdle }: { onStart: (minutes: number) => void; onIdle: (open: null) => void }) {
  const [minutes, setMinutes] = useState(25);
  // Choices that nobody uses make way again.
  useEffect(() => {
    const id = setTimeout(() => onIdle(null), MINUTE);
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
        <Help about="Sound" className="phone-only">A locked phone makes no sound.</Help>
      </div>
    </div>
  );
}

/** The part of an hour that is left. The numbers go around as on a clock, and the red goes back to 0. */
function Face({ left, numbers, label }: { left: number; numbers?: boolean; label?: string }) {
  const part = left / HOUR;
  const at = (minute: number, r: number) => {
    const angle = (minute / 60) * 2 * Math.PI;
    return [100 + r * Math.sin(angle), 100 - r * Math.cos(angle)] as const;
  };
  const [x, y] = at(part * 60, 74);
  return (
    <svg className="timer-face" viewBox="0 0 200 200" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} data-part={part.toFixed(4)}>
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
  const minutes = Math.floor(seconds / 60);
  const hours = left > HOUR ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}` : minutes;
  return `${hours}:${String(seconds % 60).padStart(2, '0')}`;
}
