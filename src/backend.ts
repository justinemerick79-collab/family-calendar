import type { CalEvent, SaveRequest } from '../functions/src/types';
import type { Category } from './categories';
import type { Chore, ChoreRecord } from './chores';
import type { Day } from './dates';
import type { ListName, Lists } from './lists';

/** Everything the screens need from outside. The live one is live.ts; demo.ts is for local checks. */
export interface Backend {
  listEvents(from: string, to: string): Promise<CalEvent[]>;
  getEvent(id: string): Promise<CalEvent>;
  saveEvent(request: SaveRequest): Promise<void>;
  deleteEvent(id: string): Promise<void>;
  watchCategories(onChange: (categories: Category[]) => void): () => void;
  saveCategories(categories: Category[]): Promise<void>;
  watchList<N extends ListName>(name: N, onChange: (items: Lists[N][]) => void, onError: (message: string) => void): () => void;
  addItem<N extends ListName>(name: N, item: Lists[N]): Promise<void>;
  changeItem<N extends ListName>(name: N, id: string, change: Partial<Omit<Lists[N], 'id'>>): Promise<void>;
  removeItems(name: ListName, ids: string[]): Promise<void>;
  watchChoreLog(since: Day, onChange: (records: ChoreRecord[]) => void, onError: (message: string) => void): () => void;
  /** Saves the record and, for a one-time chore, marks the chore itself, both or neither. */
  checkChore(chore: Chore, record: ChoreRecord): Promise<void>;
  uncheckChore(chore: Chore, record: Pick<ChoreRecord, 'id' | 'person'>): Promise<void>;
  signOut(): void;
}
