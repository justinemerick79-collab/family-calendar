import { useContext } from 'react';
import { checksOf, isFinished, type Chore } from './chores';
import { scheduleOf } from './ChoreSheet';
import { daysText } from './Days';
import { byAge, PeopleButtons, PeopleContext } from './People';
import { namesOf, partName, type Routine } from './routines';
import { Sheet } from './Sheet';

/** Everything that was set up, also what is not for today. */
export function AllTasks({ chores, routines, off, onOff, onClose, onChore, onRoutine, onClear }: {
  chores: Chore[]; routines: Routine[];
  /** The people who skip today. Missing while that is not known. */
  off: string[] | undefined; onOff: (ids: string[]) => void;
  onClose: () => void; onChore: (chore: Chore) => void; onRoutine: (routine: Routine) => void; onClear: (ids: string[]) => void;
}) {
  const people = useContext(PeopleContext);
  const sorted = [...chores].sort((a, b) => a.createdAt - b.createdAt);
  const finished = sorted.filter((c) => isFinished(c, people));
  const open = sorted.filter((c) => !finished.includes(c));
  const rows = (list: Chore[]) => (
    <div className="cards">
      {list.map((c) => {
        const names = people.filter((p) => checksOf(c, people).includes(p.id)).sort(byAge).map((p) => p.name).join(', ');
        return <button key={c.id} className="chore-line" onClick={() => onChore(c)}>{c.text}<small>{names || 'Anyone'} · {scheduleOf(c)}</small></button>;
      })}
    </div>
  );
  return (
    <Sheet title="All tasks" onClose={onClose}>
      {off && people.some((p) => !p.removed) && (
        <div className="field" role="group" aria-label="Skip today">Skip today
          <div className="options"><PeopleButtons value={off} onChange={onOff} /></div>
        </div>
      )}
      {routines.length > 0 && (
        <>
          <h3>Routines</h3>
          <div className="cards">
            {[...routines].sort((a, b) => a.createdAt - b.createdAt).map((r) => (
              <button key={r.id} className="chore-line" onClick={() => onRoutine(r)}>
                {partName(r.part)} routine
                <small>{[namesOf(r, people) || 'Nobody', daysText(r.days, true), `${r.steps.length} step${r.steps.length === 1 ? '' : 's'}`].join(' · ')}</small>
              </button>
            ))}
          </div>
          {open.length > 0 && <h3>Chores</h3>}
        </>
      )}
      {rows(open)}
      {finished.length > 0 && (
        <>
          <h3>Finished</h3>
          {rows(finished)}
          <div className="row"><button onClick={() => onClear(finished.map((c) => c.id))}>Clear finished ({finished.length})</button></div>
        </>
      )}
      {chores.length + routines.length === 0 && <p className="quiet">No tasks yet.</p>}
    </Sheet>
  );
}
