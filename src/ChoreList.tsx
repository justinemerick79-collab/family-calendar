import { useState } from 'react';
import type { Backend } from './backend';
import type { Day } from './dates';
import { byOpenThenOldest, isChoreDone, newItemId, type Chore, type ChoreRepeat } from './lists';
import { Sheet } from './Sheet';
import { useList } from './useList';

const REPEATS: [ChoreRepeat, string][] = [['once', 'One time'], ['daily', 'Every day'], ['weekly', 'Every week']];
const LABEL: Record<ChoreRepeat, string> = { once: '', daily: 'Daily', weekly: 'Weekly' };

export function ChoreList({ backend, today }: { backend: Backend; today: Day }) {
  const { items, error, run } = useList(backend, 'chores');
  const [editing, setEditing] = useState<Chore | 'new' | null>(null);
  const isDone = (c: Chore) => isChoreDone(c, today);
  const sorted = [...(items ?? [])].sort(byOpenThenOldest(isDone));
  const finished = sorted.filter((c) => c.repeat === 'once' && c.doneOn);
  const names = [...new Set(sorted.map((c) => c.who).filter(Boolean))].sort();

  return (
    <section className="list" aria-label="Chores">
      <button className="primary" onClick={() => setEditing('new')}>+ Add chore</button>
      {error && <p className="banner" role="alert">{error}</p>}
      <ul>
        {sorted.map((c) => (
          <li key={c.id}>
            <button className="check" role="checkbox" aria-checked={isDone(c)} onClick={() => run(backend.changeItem('chores', c.id, { doneOn: isDone(c) ? null : today }))}>
              <span className="box" aria-hidden="true">{isDone(c) && '✓'}</span>
              <span className="text">
                {c.text}
                {(c.who || LABEL[c.repeat]) && <small>{[c.who, LABEL[c.repeat]].filter(Boolean).join(' · ')}</small>}
              </span>
            </button>
            <button className="edit" aria-label={`Edit ${c.text}`} onClick={() => setEditing(c)}>⋯</button>
          </li>
        ))}
      </ul>
      {items?.length === 0 && <p className="quiet">No chores yet.</p>}
      {finished.length > 0 && <button onClick={() => run(backend.removeItems('chores', finished.map((c) => c.id)))}>Clear finished ({finished.length})</button>}
      {editing && (
        <ChoreSheet
          chore={editing === 'new' ? null : editing}
          names={names}
          onClose={() => setEditing(null)}
          onSave={(fields) => {
            run(editing === 'new'
              ? backend.addItem('chores', { id: newItemId(), doneOn: null, createdAt: Date.now(), ...fields })
              : backend.changeItem('chores', editing.id, fields));
            setEditing(null);
          }}
          onDelete={(id) => {
            run(backend.removeItems('chores', [id]));
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

function ChoreSheet({ chore, names, onClose, onSave, onDelete }: {
  chore: Chore | null; names: string[]; onClose: () => void;
  onSave: (fields: Pick<Chore, 'text' | 'who' | 'repeat'>) => void; onDelete: (id: string) => void;
}) {
  const [text, setText] = useState(chore?.text ?? '');
  const [who, setWho] = useState(chore?.who ?? '');
  const [repeat, setRepeat] = useState<ChoreRepeat>(chore?.repeat ?? 'once');
  const ready = text.trim() !== '';
  return (
    <Sheet
      title={chore ? 'Edit chore' : 'New chore'}
      onClose={onClose}
      action={<button className="primary" disabled={!ready} onClick={() => onSave({ text: text.trim(), who: who.trim(), repeat })}>Save</button>}
    >
      <label className="field">Chore<input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} /></label>
      <label className="field">Who (optional)<input value={who} maxLength={30} onChange={(e) => setWho(e.target.value)} /></label>
      {names.length > 0 && (
        <div className="options" role="group" aria-label="Names used before">
          {names.map((n) => <button key={n} aria-pressed={who === n} onClick={() => setWho(who === n ? '' : n)}>{n}</button>)}
        </div>
      )}
      <div className="field" role="group" aria-label="How often">How often
        <div className="options">
          {REPEATS.map(([value, label]) => <button key={value} aria-pressed={repeat === value} onClick={() => setRepeat(value)}>{label}</button>)}
        </div>
      </div>
      {repeat !== 'once' && <p className="quiet">{repeat === 'daily' ? 'Unchecks itself every midnight.' : 'Unchecks itself every Sunday.'}</p>}
      {chore && <div className="row"><button className="danger" onClick={() => onDelete(chore.id)}>Delete chore</button></div>}
    </Sheet>
  );
}
