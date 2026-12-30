import { createContext, useContext, useState, type CSSProperties } from 'react';
import type { Backend } from './backend';
import { useUnsaved } from './left';
import { newItemId, type Person } from './lists';
import { badgeText } from './badges';
import { Sheet } from './Sheet';

/** Order matters: a person stores the number, so add new colors at the end. */
const BADGE_COLORS = ['Red', 'Orange', 'Green', 'Teal', 'Blue', 'Indigo', 'Purple', 'Pink'];

/** Everyone who was ever added, so that old events keep their badges. */
export const PeopleContext = createContext<Person[]>([]);

/** The one person whose events and chores show, or null for everyone. */
export const OnlyContext = createContext<{ only: Person | null; show: (id: string | null) => void }>({ only: null, show: () => {} });

/** An item with no people is for the whole family, so everyone sees it. */
export const isFor = (ids: string[] | undefined, only: Person | null) => !only || !ids?.length || ids.includes(only.id);

/** One tap shows one person, with the items for the whole family. */
export function PersonPicker() {
  const people = useContext(PeopleContext).filter((p) => !p.removed).sort(byAge);
  const { only, show } = useContext(OnlyContext);
  if (people.length < 2) return null;
  return (
    <div className="picker-people" role="group" aria-label="Show">
      <button aria-pressed={!only} onClick={() => show(null)}>Everyone</button>
      {people.map((p) => <button key={p.id} aria-pressed={only?.id === p.id} onClick={() => show(p.id)}><Badge person={p} />{p.name}</button>)}
    </div>
  );
}

export const byAge = (a: Person, b: Person) => a.createdAt - b.createdAt;
const known = (people: Person[], ids: string[] = []) => people.filter((p) => ids.includes(p.id)).sort(byAge);

export function Badge({ person }: { person: Person }) {
  const people = useContext(PeopleContext);
  return <b className="badge" aria-hidden="true" style={{ '--who': `var(--person-${person.color})` } as CSSProperties}>{badgeText(person, people)}</b>;
}

/** Whose event it is, for a chip. The whole family has no badge. */
export function Badges({ ids }: { ids: string[] | undefined }) {
  const shown = known(useContext(PeopleContext), ids);
  if (shown.length === 0) return null;
  return (
    <span className="badges">
      {shown.slice(0, 2).map((p) => <Badge key={p.id} person={p} />)}
      {shown.length > 2 && <b aria-hidden="true">+{shown.length - 2}</b>}
      <span className="sr-only">, for {shown.map((p) => p.name).join(', ')}</span>
    </span>
  );
}

export function PeopleNames({ ids }: { ids: string[] | undefined }) {
  const shown = known(useContext(PeopleContext), ids);
  if (shown.length === 0) return null;
  return <p className="detail names">{shown.map((p) => <span key={p.id}><Badge person={p} />{p.name}</span>)}</p>;
}

/** One button for each person. `kept` = removed people who are on this item already, so they can stay. */
export function PeopleButtons({ value, kept = [], childrenOnly, onChange }: { value: string[]; kept?: string[]; childrenOnly?: boolean; onChange: (ids: string[]) => void }) {
  return useContext(PeopleContext).filter((p) => (!p.removed && (!childrenOnly || p.kind === 'child')) || kept.includes(p.id)).sort(byAge).map((p) => (
    <button key={p.id} aria-pressed={value.includes(p.id)} onClick={() => onChange(value.includes(p.id) ? value.filter((id) => id !== p.id) : [...value, p.id])}>
      <Badge person={p} />{p.name}
    </button>
  ));
}

/** Chooses nobody in particular (an empty list), or one or more people. */
export function Who({ label = 'Who', value, onChange, nobody }: { label?: string; value: string[]; onChange: (ids: string[]) => void; nobody: 'Whole family' | 'Anyone' }) {
  const people = useContext(PeopleContext);
  const [kept] = useState(value);
  const current = people.filter((p) => !p.removed);
  if (current.length === 0 && kept.length === 0) return null;
  const everyone = nobody === 'Whole family' && current.length > 1 && current.every((p) => value.includes(p.id));
  return (
    <div className="field" role="group" aria-label={label}>{label}
      <div className="options">
        <button aria-pressed={value.length === 0} onClick={() => onChange([])}>{nobody}</button>
        <PeopleButtons value={value} kept={kept} onChange={onChange} />
      </div>
      {everyone && <button className="hint" onClick={() => onChange([])}>Use Whole family instead?</button>}
    </div>
  );
}

/** The "Family" part of Settings. Each person is saved on their own, so two phones do not undo each other. */
export function FamilySettings({ backend }: { backend: Backend }) {
  const people = useContext(PeopleContext);
  const [editing, setEditing] = useState<Person | 'new' | null>(null);
  const [showRemoved, setShowRemoved] = useState(false);
  const [error, setError] = useState('');
  const removed = people.filter((p) => p.removed);
  const save = (change: Promise<void>) => {
    setError('');
    // Do not wait: with no connection the change is sent later.
    change.catch((e: Error) => setError(`Not saved. ${e.message}`));
    setEditing(null);
  };
  return (
    <div className="setting" role="group" aria-label="Family">
      <div className="setting-head"><h3>Family</h3><button onClick={() => setEditing('new')}>+ Add person</button></div>
      {error && <p className="banner" role="alert">{error}</p>}
      <div className="row">
        {people.filter((p) => !p.removed || showRemoved).sort(byAge).map((p) => (
          <button key={p.id} onClick={() => setEditing(p)}><Badge person={p} />{p.name}{p.removed && ' (removed)'}</button>
        ))}
        {removed.length > 0 && !showRemoved && <button onClick={() => setShowRemoved(true)}>Show removed</button>}
      </div>
      {editing && (
        <PersonSheet
          person={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(fields) => save(editing === 'new'
            ? backend.addItem('people', { id: newItemId(), removed: false, createdAt: Date.now(), ...fields })
            : backend.changeItem('people', editing.id, fields))}
          onRemove={(value) => save(backend.changeItem('people', (editing as Person).id, { removed: value }))}
        />
      )}
    </div>
  );
}

function PersonSheet({ person, onClose, onSave, onRemove }: {
  person: Person | null; onClose: () => void;
  onSave: (fields: Pick<Person, 'name' | 'kind' | 'color'>) => void; onRemove: (removed: boolean) => void;
}) {
  const used = useContext(PeopleContext).filter((p) => !p.removed).map((p) => p.color);
  const [name, setName] = useState(person?.name ?? '');
  const [kind, setKind] = useState<Person['kind']>(person?.kind ?? 'child');
  const [color, setColor] = useState(person?.color ?? (BADGE_COLORS.map((_, i) => i + 1).find((n) => !used.includes(n)) ?? 1));
  useUnsaved([name, kind, color]);
  const [asking, setAsking] = useState(false);
  return (
    <Sheet
      title={person ? person.name : 'Add person'}
      onClose={onClose}
      action={<button className="primary" disabled={!name.trim()} onClick={() => onSave({ name: name.trim(), kind, color })}>Save</button>}
    >
      <label className="field">Name<input value={name} maxLength={20} autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
      <div className="options" role="group" aria-label="Adult or child">
        <button aria-pressed={kind === 'child'} onClick={() => setKind('child')}>Child</button>
        <button aria-pressed={kind === 'adult'} onClick={() => setKind('adult')}>Adult</button>
      </div>
      <div className="field" role="group" aria-label="Badge color">Badge color
        <div className="options">
          {BADGE_COLORS.map((label, i) => (
            <button key={label} aria-pressed={color === i + 1} onClick={() => setColor(i + 1)}><i style={{ background: `var(--person-${i + 1})` }} />{label}</button>
          ))}
        </div>
      </div>
      {person?.removed && <div className="row"><button onClick={() => onRemove(false)}>Bring back</button></div>}
      {person && !person.removed && <div className="row"><button className="lose" onClick={() => setAsking(true)}>Remove person</button></div>}
      {person && asking && (
        <Sheet kind="ask" title={`Remove ${person.name}?`} onClose={() => setAsking(false)}>
          <p>Old events keep this badge. New ones do not offer it.</p>
          <div className="answers">
            <button className="danger" onClick={() => onRemove(true)}>Yes, remove</button>
            <button onClick={() => setAsking(false)}>Keep</button>
          </div>
        </Sheet>
      )}
    </Sheet>
  );
}
