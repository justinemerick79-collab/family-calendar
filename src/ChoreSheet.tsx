import { useContext, useState, type ReactNode } from 'react';
import { nextText } from './choreTime';
import { ChoreTimeContext } from './useChoreTime';
import { EVERY_DAY, PARTS, sameDays, SCHOOL_DAYS, type Chore, type StoredChore } from './chores';
import { format, type Day } from './dates';
import { DayButtons, daysText, SchoolDaysNote } from './Days';
import { useUnsaved } from './left';
import { PeopleContext, Who } from './People';
import { DateField } from './Pickers';
import { Sheet } from './Sheet';

const WHEN: [Chore['when'], string][] = [['time', 'At chore time'], ['once', 'One time'], ['days', 'On days'], ['week', 'Any time this week']];
export function scheduleOf({ when, date, days, part }: Chore): string {
  if (when === 'time') return 'At chore time';
  const on = when === 'week' ? 'Any time this week'
    : when === 'once' ? (date ? format(date, { weekday: 'short', month: 'short', day: 'numeric' }) : 'No date')
    : daysText(days);
  return part === 'any' ? on : `${on}, ${PARTS.find(([p]) => p === part)![1].toLowerCase()}`;
}

/** `isOld` = saved before chores had people and days, so everything must be written once. */
export function ChoreSheet({ chore, what, today, isOld, onClose, onSave, onRemove, onSkip }: {
  chore: Chore | null;
  /** The choice between a chore and a routine, for a new one. */
  what: ReactNode;
  today: Day; isOld: boolean; onClose: () => void;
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
  const { times } = useContext(ChoreTimeContext);
  // Only children have stars, and a child can take a chore for anyone.
  const children = useContext(PeopleContext).filter((p) => p.kind === 'child' && !p.removed);
  const givesStars = children.some((p) => people.length === 0 || people.includes(p.id));
  const ready = text.trim() !== '' && (when !== 'days' || days.length > 0);
  const save = () => {
    const moved = !chore || when !== chore.when || (when === 'once' && date !== chore.date) || (when === 'days' && !sameDays(days, chore.days));
    onSave({
      text: text.trim(), people, when, part: when === 'time' ? 'any' : part, stars, date: when === 'once' ? date : null, days: when === 'days' ? days : [],
      // New days start today: nothing was missed before. Otherwise leave the checks alone, because another device can add one now.
      ...(moved ? { from: today, finishedBy: {} } : isOld && { from: chore.from, finishedBy: chore.finishedBy }),
    });
  };
  return (
    <Sheet title={chore ? 'Edit chore' : 'New chore'} onClose={onClose} action={<button className="primary" disabled={!ready} onClick={save}>Save</button>}>
      {what}
      <label className="field">Chore<input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} /></label>
      <Who value={people} onChange={setPeople} nobody="Anyone" />
      <div className="field" role="group" aria-label="When">When
        <div className="options">
          {WHEN.map(([value, label]) => <button key={value} aria-pressed={when === value} onClick={() => setWhen(value)}>{label}</button>)}
        </div>
        {when === 'time' && <p className="quiet">{nextText(times, new Date())}</p>}
        {when === 'once' && (
          <div className="when-row">
            {date && <DateField label="Date" value={date} onChange={setDate} />}
            <button aria-pressed={!date} onClick={() => setDate(date ? null : today)}>No date</button>
          </div>
        )}
        {when === 'days' && (
          <div className="options" role="group" aria-label="Days">
            <DayButtons value={days} onChange={setDays} />
            <button aria-pressed={sameDays(days, EVERY_DAY)} onClick={() => setDays(sameDays(days, EVERY_DAY) ? [] : EVERY_DAY)}>Every day</button>
            <button aria-pressed={sameDays(days, SCHOOL_DAYS)} onClick={() => setDays(sameDays(days, SCHOOL_DAYS) ? [] : SCHOOL_DAYS)}>School days</button>
          </div>
        )}
        {when === 'days' && sameDays(days, SCHOOL_DAYS) && <SchoolDaysNote people={people} />}
      </div>
      {when !== 'time' && (
        <div className="field" role="group" aria-label="Part of the day">Part of the day
          <div className="options">
            {PARTS.map(([value, label]) => <button key={value} aria-pressed={part === value} onClick={() => setPart(value)}>{label}</button>)}
          </div>
        </div>
      )}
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
