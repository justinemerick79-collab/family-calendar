import type { CSSProperties } from 'react';
import { PartPicture, StepPicture } from './StepPicture';
import { isOpen, partName, type RoutineTurn } from './routines';
import { useTemporary } from './useTemporary';

const OPEN_MS = 2 * 60_000;

/** The routines of one person for one part of the day: usually one. It is open in its part of the day, and one line at other times. */
export function RoutineCard({ turns, now, onCheck, onComplete, onOpen }: {
  turns: RoutineTurn[]; now: Date; onCheck: (turn: RoutineTurn, step: string, done: boolean) => void; onComplete: () => void;
  /** Someone opened it outside its time. */
  onOpen: () => void;
}) {
  // The time of the last touch, while someone has it open outside its time.
  const [opened, setOpened] = useTemporary(0, OPEN_MS);
  const { part } = turns[0]!.routine;
  const steps = turns.flatMap((t) => t.steps);
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  const byItself = turns.some((t) => isOpen(t, now));
  const open = byItself || opened > 0;
  const count = turns.every((t) => t.full) ? '✓ All done' : done === 0 && !open ? `${steps.length} step${steps.length === 1 ? '' : 's'}` : `${done} of ${steps.length}`;
  const title = <><PartPicture part={part} /><span className="words"><span>{partName(part)}</span> <small>{count}</small></span></>;
  return (
    <div className="routine">
      <h4>
        {byItself ? <span className="routine-title">{title}</span>
          : <button className="routine-title" aria-expanded={open} onClick={() => { setOpened(open ? 0 : Date.now()); if (!open) onOpen(); }}>{title}</button>}
        {open && (next ? (
          <button
            className="whole"
            aria-label={`Complete ${partName(part)} routine`}
            onClick={() => {
              if (opened) setOpened(Date.now());
              onComplete();
            }}
          >
            <span style={{ '--done': `${(100 * done) / steps.length}%` } as CSSProperties} />
          </button>
        ) : <span className="whole" aria-hidden="true"><span className="full">✓</span></span>)}
      </h4>
      {open && (
        <ol>
          {turns.map((turn) => turn.steps.map((step) => (
            <li key={turn.routine.id + step.id} className={step === next ? 'next' : ''}>
              <button
                className="check"
                role="checkbox"
                aria-checked={step.done}
                onClick={() => {
                  if (opened) setOpened(Date.now());
                  onCheck(turn, step.id, !step.done);
                }}
              >
                <span className="box" aria-hidden="true">{step.done && '✓'}</span>
                <span className="text">{step.text}</span>
                <StepPicture step={step} />
              </button>
            </li>
          )))}
        </ol>
      )}
    </div>
  );
}
