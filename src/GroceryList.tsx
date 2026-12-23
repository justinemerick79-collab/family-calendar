import { useRef, useState } from 'react';
import type { Backend } from './backend';
import { newItemId } from './lists';
import { useList } from './useList';

export function GroceryList({ backend }: { backend: Backend }) {
  const { items, error, run } = useList(backend, 'grocery');
  const [text, setText] = useState('');
  const field = useRef<HTMLInputElement>(null);
  // Still to buy first, then oldest first.
  const sorted = [...(items ?? [])].sort((a, b) => Number(a.done) - Number(b.done) || a.createdAt - b.createdAt);
  const done = sorted.filter((i) => i.done);

  return (
    <section className="list" aria-label="Groceries">
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) run(backend.addItem('grocery', { id: newItemId(), text: text.trim(), done: false, createdAt: Date.now() }));
          setText('');
          // Ready for the next item.
          field.current?.focus();
        }}
      >
        <input ref={field} aria-label="Add a grocery" placeholder="Add a grocery" maxLength={200} enterKeyHint="done" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="primary">Add</button>
      </form>
      {error && <p className="banner" role="alert">{error}</p>}
      <ul>
        {sorted.map((item) => (
          <li key={item.id}>
            <button className="check" role="checkbox" aria-checked={item.done} onClick={() => run(backend.changeItem('grocery', item.id, { done: !item.done }))}>
              <span className="box" aria-hidden="true">{item.done && '✓'}</span>
              <span className="text">{item.text}</span>
            </button>
          </li>
        ))}
      </ul>
      {items?.length === 0 && <p className="quiet">The list is empty.</p>}
      {done.length > 0 && <button onClick={() => run(backend.removeItems('grocery', done.map((i) => i.id)))}>Clear checked ({done.length})</button>}
    </section>
  );
}
