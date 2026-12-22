import type { Backend } from './backend';
import { ChoreList } from './ChoreList';
import { GroceryList } from './GroceryList';
import type { ListName } from './lists';
import { NoteList } from './NoteList';

/** The same list in the sidebar, on a phone, or in the large area. */
export function SharedList({ backend, now, list }: { backend: Backend; now: Date; list: ListName }) {
  if (list === 'chores') return <ChoreList backend={backend} now={now} />;
  return list === 'notes' ? <NoteList backend={backend} /> : <GroceryList backend={backend} />;
}
