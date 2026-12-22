import { startOfWeek, type Day } from './dates';

export interface Grocery { id: string; text: string; done: boolean; createdAt: number }
export interface Note { id: string; text: string; updatedAt: number }
export type ChoreRepeat = 'once' | 'daily' | 'weekly';
export interface Chore { id: string; text: string; who: string; repeat: ChoreRepeat; doneOn: Day | null; createdAt: number }

/** `removed` keeps the name and badge for old events. `color` is 1 to 8, see --person-N in styles.css. */
export interface Person { id: string; name: string; kind: 'adult' | 'child'; color: number; removed: boolean; createdAt: number }

export interface Lists { grocery: Grocery; notes: Note; chores: Chore; people: Person }
export type ListName = keyof Lists;

/** Only the day it was done is stored, so repeating chores reset by themselves: each midnight, or each Sunday. */
export function isChoreDone(chore: Chore, today: Day): boolean {
  if (!chore.doneOn) return false;
  if (chore.repeat === 'daily') return chore.doneOn === today;
  if (chore.repeat === 'weekly') return startOfWeek(chore.doneOn) === startOfWeek(today);
  return true;
}

/** Things still to do first, then oldest first. */
export const byOpenThenOldest = <T extends { createdAt: number }>(isDone: (item: T) => boolean) => (a: T, b: T) =>
  Number(isDone(a)) - Number(isDone(b)) || a.createdAt - b.createdAt;

export const newItemId = () => crypto.randomUUID();
