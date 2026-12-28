import { useState } from 'react';
import type { Repeat, RepeatRule } from '../functions/src/types';
import { dayOfMonth, type Day } from './dates';
import { DayButtons } from './Days';
import { DateField } from './Pickers';
import { firstEnd, isRule, isSameRepeat, placesOf, repeatText, unitName, weekday } from './repeat';

type Choice = [name: string, unit: RepeatRule['unit'], every: number];
const CHOICES: Choice[] = [['Daily', 'daily', 1], ['Weekly', 'weekly', 1], ['Every 2 weeks', 'weekly', 2], ['Monthly', 'monthly', 1], ['Yearly', 'yearly', 1]];
const UNITS: RepeatRule['unit'][] = ['daily', 'weekly', 'monthly', 'yearly'];

function Stepper({ value, what, onChange }: { value: number; what: string; onChange: (n: number) => void }) {
  return (
    <div className="stepper">
      <button className="icon" aria-label={`Fewer ${what}`} disabled={value === 1} onClick={() => onChange(value - 1)}>−</button>
      <output>{value}</output>
      <button className="icon" aria-label={`More ${what}`} disabled={value === 99} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

/** `first` is the first date: of the whole series, if there is one. `before` is what a series had. */
export function RepeatFields({ value, first, before, onChange }: { value: Repeat; first: Day; before: Repeat | null; onChange: (repeat: Repeat) => void }) {
  const rule = isRule(value) ? value : null;
  const ends = rule && { ...(rule.until && { until: rule.until }), ...(rule.count && { count: rule.count }) };
  const plain = (unit: RepeatRule['unit'], every: number): RepeatRule => ({ unit, every, ...(unit === 'weekly' && { days: [weekday(first)] }), ...ends });
  const chosen = rule && CHOICES.find(([, unit, every]) => unit === rule.unit && every === rule.every && !rule.on && (rule.days?.length ?? 1) === 1);
  const [isOpen, setIsOpen] = useState(rule !== null && !chosen);
  const isCustom = rule !== null && (isOpen || !chosen);
  if (value === 'custom') {
    return <div className="field" role="group" aria-label="Repeats">Repeats<p className="quiet">This event has its own repeat pattern. Change its days or pattern in Google Calendar.</p></div>;
  }
  const pick = (repeat: Repeat, open: boolean) => { setIsOpen(open); onChange(repeat); };
  const setEnd = (end: Pick<RepeatRule, 'until' | 'count'>) => { const { until: _u, count: _c, ...rest } = rule!; onChange({ ...rest, ...end }); };
  const skipped = rule && !rule.on && (rule.unit === 'monthly' && dayOfMonth(first) > 28 ? `Months without day ${dayOfMonth(first)} are left out.`
    : rule.unit === 'yearly' && first.endsWith('-02-29') ? 'Only in leap years.' : '');
  return (
    <>
      <div className="field" role="group" aria-label="Repeats">Repeats
        <div className="options">
          {!before && <button aria-pressed={value === 'none'} onClick={() => pick('none', false)}>Does not repeat</button>}
          {CHOICES.map(([name, unit, every]) => (
            <button key={name} aria-pressed={!isCustom && chosen?.[0] === name} onClick={() => pick(plain(unit, every), false)}>{name}</button>
          ))}
          <button aria-pressed={isCustom} onClick={() => pick(rule ?? plain('weekly', 1), true)}>Custom</button>
        </div>
      </div>
      {isCustom && (
        <>
          <div className="field" role="group" aria-label="Every">Every
            <div className="row">
              <Stepper value={rule.every} what={unitName(rule.unit, 2)} onChange={(every) => onChange({ ...rule, every })} />
              <div className="options">
                {UNITS.map((unit) => <button key={unit} aria-pressed={unit === rule.unit} onClick={() => unit !== rule.unit && onChange(plain(unit, rule.every))}>{unitName(unit, rule.every)}</button>)}
              </div>
            </div>
          </div>
          {rule.days && (
            <div className="field" role="group" aria-label="On">On
              {/* One day is always chosen. */}
              <div className="options"><DayButtons value={rule.days} onChange={(days) => days.length > 0 && onChange({ ...rule, days: days.sort((a, b) => a - b) })} /></div>
            </div>
          )}
          {rule.unit === 'monthly' && (
            <div className="field" role="group" aria-label="On">On
              <div className="options">
                {placesOf(first).map(([on, name]) => (
                  <button key={name} aria-pressed={rule.on === on} onClick={() => { const { on: _on, ...rest } = rule; onChange({ ...rest, ...(on && { on }) }); }}>{name[0]!.toUpperCase() + name.slice(1)}</button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      {rule && (
        <div className="field" role="group" aria-label="Repeats end">Ends
          <div className="options">
            <button aria-pressed={!rule.until && !rule.count} onClick={() => setEnd({})}>Never</button>
            <button aria-pressed={Boolean(rule.until)} onClick={() => setEnd({ until: rule.until ?? firstEnd(first) })}>On a date</button>
            <button aria-pressed={Boolean(rule.count)} onClick={() => setEnd({ count: rule.count ?? 10 })}>After some times</button>
          </div>
          {rule.until && <div className="when-row"><DateField label="Last date" value={rule.until} onChange={(until) => setEnd({ until })} /></div>}
          {rule.count && <Stepper value={rule.count} what="times" onChange={(count) => setEnd({ count })} />}
          <p>{repeatText(rule, first)}. {skipped}</p>
        </div>
      )}
      {before && !isSameRepeat(before, value) && <p className="quiet">This changes all dates, past ones too. A date that you moved or deleted can come back.</p>}
    </>
  );
}
