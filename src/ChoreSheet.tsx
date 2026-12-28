import { useContext, useState } from 'react';
import { EVERY_DAY, PARTS, type Chore, type StoredChore } from './chores';
import { daysFrom, format, type Day } from './dates';
import { useUnsaved } from './left';
import { PeopleContext, Who } from './People';
import { DateField } from './Pickers';
import { Sheet } from './Sheet';

const WHEN: [Chore['when'], string][] = [['once', 'One time'], ['days', 'On days'], ['week', 'Any time this week']];
/** 2026-12-20 is a Sunday. */
const WEEKDAYS = daysFrom('2026-12-20', 7);
const same = (a: number[], b: number[]) => a.length === b.length && a.every((n) => b.includes(n));

export function scheduleOf({ when, date, days, part }: Chore): string {
  const on = when === 'week' ? 'Any time this week'
    : when === 'once' ? (date ? format(date, { weekday: 'short', month: 'short', day: 'numeric' }) : 'No date')
    : same(days, EVERY_DAY) ? 'Every day' : WEEKDAYS.filter((_, i) => days.includes(i)).map((d) => format(d, { weekday: 'short' })).join(', ');
  return part === 'any' ? on : `${on}, ${PARTS.find(([p]) => p === part)![1].toLowerCase()}`;
}

/** `isOld` = saved before chores had people and days, so everything must be written once. */
export function ChoreSheet({ chore, today, isOld, onClose, onSave, onRemove, onSkip }: {
  chore: Chore | null; today: Day; isOld: boolean; onClose: () => void;
  onSave: (fields: Omit<StoredChore, 'id' | 'createdAt'>) => void; onRemove: (id: string) => void; onSkip: (() => void) | undefined;
}) {
  const [text, setText] = useState(chore?.text ?? '');
  const [people, setPeople] = useState(chore?.people ?? []);
  const [when, setWhen] = useState<Chore['when']>(chore?.when ?? 'once');
  const [date, setDate] = useState(chore ? chore.date : today);
  const [days, setDays] = useState(chore?.days ?? []);
  const [part, setPart] = useState<Chore['part']>(chore?.part ?? 'any');
  const [stars, setStars] = useState(chore?.stars ?? 1);
  useUnsaved([text, people, when, date, days, part, stars]);
  // Only children have stars, and a child can take a chore for anyone.
  const children = useContext(PeopleContext).filter((p) => p.kind === 'child' && !p.removed);
  const givesStars = children.some((p) => people.length === 0 || people.includes(p.id));
  const ready = text.trim() !== '' && (when !== 'days' || days.length > 0);
  const save = () => {
    const moved = !chore || when !== chore.when || (when === 'once' && date !== chore.date) || (when === 'days' && !same(days, chore.days));
    onSave({
      text: text.trim(), people, when, part, stars, date: when === 'once' ? date : null, days: when === 'days' ? days : [],
      // New days start today: nothing was missed before. Otherwise leave the checks alone, because another device can add one now.
      ...(moved ? { from: today, finishedBy: {} } : isOld && { from: chore.from, finishedBy: chore.finishedBy }),
    });
  };
  return (
    <Sheet title={chore ? 'Edit chore' : 'New chore'} onClose={onClose} action={<button className="primary" disabled={!ready} onClick={save}>Save</button>}>
      <label className="field">Chore<input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} /></label>
      <Who value={people} onChange={setPeople} nobody="Anyone" />
      <div className="field" role="group" aria-label="When">When
        <div className="options">
          {WHEN.map(([value, label]) => <button key={value} aria-pressed={when === value} onClick={() => setWhen(value)}>{label}</button>)}
        </div>
        {when === 'once' && (
          <div className="when-row">
            {date && <DateField label="Date" value={date} onChange={setDate} />}
            <button aria-pressed={!date} onClick={() => setDate(date ? null : today)}>No date</button>
          </div>
        )}
        {when === 'days' && (
          <div className="options" role="group" aria-label="Days">
            {WEEKDAYS.map((d, i) => (
              <button key={d} aria-label={format(d, { weekday: 'long' })} aria-pressed={days.includes(i)} onClick={() => setDays(days.includes(i) ? days.filter((n) => n !== i) : [...days, i])}>{format(d, { weekday: 'short' })}</button>
            ))}
            <button aria-pressed={same(days, EVERY_DAY)} onClick={() => setDays(same(days, EVERY_DAY) ? [] : EVERY_DAY)}>Every day</button>
          </div>
        )}
      </div>
      <div className="field" role="group" aria-label="Part of the day">Part of the day
        <div className="options">
          {PARTS.map(([value, label]) => <button key={value} aria-pressed={part === value} onClick={() => setPart(value)}>{label}</button>)}
        </div>
      </div>
      {givesStars && (
        <div className="field" role="group" aria-label="Stars">Stars
          <div className="options">
            {[0, 1, 2, 3].map((n) => <button key={n} aria-pressed={stars === n} onClick={() => setStars(n)}>{n}</button>)}
          </div>
        </div>
      )}
      {chore && (
        <div className="row">
          {onSkip && <button onClick={onSkip}>Skip this time</button>}
          <button className="lose" onClick={() => onRemove(chore.id)}>Remove chore</button>
        </div>
      )}
    </Sheet>
  );
}
