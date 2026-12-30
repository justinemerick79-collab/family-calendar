import { useState } from 'react';
import type { Backend } from './backend';
import { useUnsaved } from './left';
import { newItemId, type Note } from './lists';
import { Sheet } from './Sheet';
import { useList } from './useList';

export function NoteList({ backend }: { backend: Backend }) {
  const { items, error, run } = useList(backend, 'notes');
  const [editing, setEditing] = useState<Note | 'new' | null>(null);
  const sorted = [...(items ?? [])].sort((a, b) => b.updatedAt - a.updatedAt);
  return (
    <section className="list note-list" aria-label="Notes">
      <div className="row"><button className="primary" onClick={() => setEditing('new')}>+ Add note</button></div>
      {error && <p className="banner" role="alert">{error}</p>}
      {sorted.map((n) => <button key={n.id} className="note" onClick={() => setEditing(n)}>{n.text}</button>)}
      {items?.length === 0 && <p className="quiet">No notes yet.</p>}
      {editing && (
        <NoteSheet
          note={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(text) => {
            const fields = { text, updatedAt: Date.now() };
            run(editing === 'new' ? backend.addItem('notes', { id: newItemId(), ...fields }) : backend.changeItem('notes', editing.id, fields));
            setEditing(null);
          }}
          onDelete={(id) => {
            run(backend.removeItems('notes', [id]));
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

function NoteSheet({ note, onClose, onSave, onDelete }: { note: Note | null; onClose: () => void; onSave: (text: string) => void; onDelete: (id: string) => void }) {
  const [text, setText] = useState(note?.text ?? '');
  useUnsaved(text);
  const [confirming, setConfirming] = useState(false);
  return (
    <Sheet title={note ? 'Edit note' : 'New note'} onClose={onClose} action={<button className="primary" disabled={!text.trim()} onClick={() => onSave(text.trim())}>Save</button>}>
      <textarea aria-label="Note" rows={8} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />
      {note && (
        <div className="row"><button className="lose" onClick={() => setConfirming(true)}>Delete note</button></div>
      )}
      {note && confirming && (
        <Sheet kind="ask" title="Delete this note?" onClose={() => setConfirming(false)}>
          <div className="answers">
            <button className="danger" onClick={() => onDelete(note.id)}>Yes, delete it</button>
            <button onClick={() => setConfirming(false)}>Keep it</button>
          </div>
        </Sheet>
      )}
    </Sheet>
  );
}
