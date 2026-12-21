import { useState } from 'react';
import { addMonths, format, formatTime, monthDays, type Day } from './dates';
import { isWall } from './wall';

interface FieldProps {
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

/** Phones use their own date and time pickers; the wall gets large buttons. */
export function DateField({ label, value, disabled, onChange }: FieldProps) {
  const [month, setMonth] = useState<Day | null>(null);
  if (!isWall()) {
    return <input type="date" aria-label={label} value={value} disabled={disabled} onChange={(e) => e.target.value && onChange(e.target.value)} />;
  }
  return (
    <>
      <button className="value" disabled={disabled} aria-label={`${label}: ${value}`} aria-expanded={month !== null} onClick={() => setMonth(month ? null : value)}>
        {format(value, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
      </button>
      {month && (
        <div className="picker" role="group" aria-label={label}>
          <div className="picker-head">
            <button aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>‹</button>
            <b>{format(month, { month: 'long', year: 'numeric' })}</b>
            <button aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>›</button>
          </div>
          <div className="picker-days">
            {monthDays(month).map((d) => (
              <button
                key={d}
                className={d.slice(0, 7) === month.slice(0, 7) ? '' : 'outside'}
                aria-label={format(d, { month: 'long', day: 'numeric' })}
                aria-pressed={d === value}
                onClick={() => {
                  onChange(d);
                  setMonth(null);
                }}
              >
                {Number(d.slice(8))}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

export function TimeField({ label, value, onChange }: FieldProps) {
  const [open, setOpen] = useState(false);
  if (!isWall()) {
    return <input type="time" aria-label={label} value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />;
  }
  const [h, m] = value.split(':').map(Number) as [number, number];
  const pad = (n: number) => String(n).padStart(2, '0');
  const set = (hour: number, minute: number) => onChange(`${pad(hour)}:${pad(minute)}`);
  const pm = h >= 12;
  return (
    <>
      <button className="value" aria-label={`${label}: ${formatTime(value)}`} aria-expanded={open} onClick={() => setOpen(!open)}>{formatTime(value)}</button>
      {open && (
        <div className="picker time" role="group" aria-label={label}>
          <div className="picker-hours">
            {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
              <button key={n} aria-pressed={h % 12 === n % 12} onClick={() => set((n % 12) + (pm ? 12 : 0), m)}>{n}</button>
            ))}
          </div>
          <div className="picker-hours">
            {Array.from({ length: 12 }, (_, i) => i * 5).map((n) => (
              <button key={n} aria-pressed={m === n} onClick={() => set(h, n)}>:{pad(n)}</button>
            ))}
          </div>
          <div className="picker-foot">
            <button aria-pressed={!pm} onClick={() => set(h % 12, m)}>AM</button>
            <button aria-pressed={pm} onClick={() => set((h % 12) + 12, m)}>PM</button>
            <button className="primary" onClick={() => setOpen(false)}>Done</button>
          </div>
        </div>
      )}
    </>
  );
}
