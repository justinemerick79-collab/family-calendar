import type { Remind } from '../functions/src/types';
import { ageOn, birthdayProblem, birthYear, nextBirthday, type BirthdayForm } from './birthdays';
import { SHOW_CATEGORIES, type Category } from './categories';
import { ColorChoice } from './ColorChoice';
import { format, type Day } from './dates';
import { DateField } from './Pickers';
import { isWall } from './wall';

const WEEKS: [Remind | null, string][] = [[null, 'No'], [7, '1 week before'], [14, '2 weeks before'], [30, '1 month before']];

/** When an event starts to show in "Coming up". `always` offers "From now" too. */
export function RemindChoice({ label, value, always, onChange }: { label: string; value: Remind | null; always?: boolean; onChange: (value: Remind | null) => void }) {
  const choices = always || value === 'all' ? [...WEEKS, ['all', 'From now'] as const] : WEEKS;
  return (
    <div className="field" role="group" aria-label={label}>{label}
      <div className="options">
        {choices.map(([days, text]) => <button key={text} aria-pressed={value === days} onClick={() => onChange(days)}>{text}</button>)}
      </div>
    </div>
  );
}

/** `before` = the day that the form had at the start. */
export function BirthdayFields({ form, gifts, today, before, categories, onChange, onGifts }: {
  form: BirthdayForm; gifts: string; today: Day; before: Day; categories: Category[]; onChange: (change: Partial<BirthdayForm>) => void; onGifts: (gifts: string) => void;
}) {
  const next = nextBirthday(form.day, today);
  const age = birthdayProblem({ ...form, name: 'x' }, today, before) ? null : ageOn(birthYear(form, today, before) ?? 'yes', next);
  return (
    <>
      <label className="field">Name
        <input value={form.name} maxLength={280} enterKeyHint="done" autoComplete="off" onChange={(e) => onChange({ name: e.target.value })} />
      </label>
      <div className="field" role="group" aria-label="Day">Day
        <div className="when-row"><DateField label="Day" value={form.day} onChange={(day) => onChange({ day })} /></div>
        <p>Next: {format(next, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}{age && `, turns ${age}`}</p>
      </div>
      <label className="field">Year of birth
        <input value={form.year} maxLength={4} inputMode="numeric" enterKeyHint="done" autoComplete="off" placeholder="Can be empty" onChange={(e) => onChange({ year: e.target.value })} />
      </label>
      <RemindChoice label="Remind us" value={form.remind} onChange={(remind) => onChange({ remind })} />
      {SHOW_CATEGORIES && <ColorChoice label="Category" categories={categories} value={form.colorId} onChange={(colorId) => onChange({ colorId })} />}
      {/* The children read the wall. */}
      {!isWall() && (
        <label className="field">Gift ideas (only on phones)
          <textarea rows={3} value={gifts} maxLength={2000} onChange={(e) => onGifts(e.target.value)} />
        </label>
      )}
    </>
  );
}
