import type { StoredChore } from './chores';
import type { Meal } from './dinners';
import type { Goal } from './stars';

interface Grocery { id: string; text: string; done: boolean; createdAt: number }
export interface Note { id: string; text: string; updatedAt: number }

/** `removed` keeps the name and badge for old events. `color` is 1 to 8, see --person-N in styles.css. */
export interface Person { id: string; name: string; kind: 'adult' | 'child'; color: number; removed: boolean; createdAt: number }

export interface Lists { grocery: Grocery; notes: Note; chores: StoredChore; people: Person; goals: Goal; meals: Meal }
export type ListName = keyof Lists;

export const newItemId = () => crypto.randomUUID();
