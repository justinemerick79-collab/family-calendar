import { useEffect, useRef, useState } from 'react';
import type { Backend } from './backend';
import { formatTime, toDay, toTime, type Day, shortDay } from './dates';
import { inOrder, isTooOld, type ArchivedList, type Grocery, type GroceryList } from './grocery';
import { itemCount, ListChoice } from './GroceryForms';
import { Sheet } from './Sheet';
import { useList } from './useList';

const boughtOf = ({ hadRun, items }: ArchivedList) => (hadRun ? `${items.filter((i) => i.bought).length} of ${items.length} bought` : 'No run');
function endedOn({ endedAt }: ArchivedList) {
  const at = new Date(endedAt);
  return `${shortDay(toDay(at))}, ${formatTime(toTime(at))}`;
}

/** The lists that are over, newest first. Only their items can be used again: a copy goes to a list of today. */
export function GroceryArchive({ backend, today, now, items, lists, onClose, onCopy, onNew }: {
  backend: Backend; today: Day; now: Date; items: Grocery[]; lists: GroceryList[]; onClose: () => void;
  onCopy: (texts: string[], list: GroceryList | null) => void; onNew: (texts: string[]) => void;
}) {
  const { items: all, error, run } = useList(backend, 'groceryArchive');
  const [shown, setShown] = useState<string | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [copying, setCopying] = useState(false);

  // One time for each opening is enough.
  const cleaned = useRef(false);
  useEffect(() => {
    if (!all || cleaned.current) return;
    cleaned.current = true;
    const old = all.filter((l) => isTooOld(l, today));
    if (old.length) run(backend.removeItems('groceryArchive', old.map((l) => l.id)));
  }, [all, today, backend, run]);

  const known = all?.filter((l) => !isTooOld(l, today)).sort((a, b) => b.endedAt - a.endedAt);
  const one = known?.find((l) => l.id === shown);
  const show = (id: string | null) => {
    setShown(id);
    setSelected([]);
  };
  const texts = one ? selected.map((n) => one.items[n]!.text) : [];
  const isAll = one !== undefined && selected.length === one.items.length;

  return (
    <Sheet title="Archived lists" onClose={onClose}>
      {error && <p className="banner" role="alert">{error}</p>}
      {!known ? !error && <p className="quiet">Loading…</p> : one ? (
        <>
          <div className="row"><button onClick={() => show(null)}>‹ All archived lists</button></div>
          <div>
            <h3 className="clamp">{one.name}</h3>
            <p className="quiet">{boughtOf(one)}, ended {endedOn(one)}</p>
          </div>
          <div className="row">
            <button aria-pressed={isAll} onClick={() => setSelected(isAll ? [] : one.items.map((_, n) => n))}>Select all</button>
            <button className="primary" disabled={!selected.length} onClick={() => setCopying(true)}>Copy to</button>
          </div>
          <ul className="archived rows">
            {one.items.map((item, n) => (
              <li key={n}>
                <button className="check" aria-pressed={selected.includes(n)} onClick={() => setSelected(selected.includes(n) ? selected.filter((other) => other !== n) : [...selected, n])}>
                  <span className="text">{item.text}</span>
                  <small>{item.bought ? 'Bought' : 'Not bought'}</small>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : known.length === 0 ? <p className="quiet">No archived lists yet.</p> : known.map((l) => (
        <button key={l.id} className="list-line" onClick={() => show(l.id)}>
          <span className="clamp">{l.name}</span>
          <small>{boughtOf(l)}<br />{endedOn(l)}</small>
        </button>
      ))}
      {copying && (
        <ListChoice title={`Copy ${itemCount(texts.length)} to`} choices={inOrder(items, lists, now)} lists={lists} onClose={() => setCopying(false)} onChoose={(list) => onCopy(texts, list)} onNew={() => onNew(texts)} />
      )}
    </Sheet>
  );
}
