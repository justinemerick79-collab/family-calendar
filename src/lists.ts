import type { ReadRecipe, RecipeDraft } from '../functions/src/types';
import type { StoredChore } from './chores';
import type { Plan } from './coming';
import type { Meal } from './dinners';
import type { RecipePrompt } from './prompts';
import type { ArchivedList, Grocery, GroceryList } from './grocery';
import type { LinkedCalendar, NotGoing } from './linked';
import type { Routine } from './routines';
import type { School } from './schools';
import type { BookEntry, Goal, Prize } from './stars';

export interface Note { id: string; text: string; updatedAt: number }

/** `removed` keeps the name and badge for old events. `color` is 1 to 8, see --person-N in styles.css. */
export interface Person { id: string; name: string; kind: 'adult' | 'child'; color: number; removed: boolean; createdAt: number }

/** A recipe to cook. The ID is the ID of its meal. `checkedAt` is 0 if the app saved it and no parent has checked it. */
export interface Recipe extends ReadRecipe { id: string; checkedAt: number }

export interface Lists { grocery: Grocery; groceryLists: GroceryList; groceryArchive: ArchivedList; plans: Plan; notes: Note; chores: StoredChore; routines: Routine; people: Person; goals: Goal; schools: School; calendars: LinkedCalendar; notGoing: NotGoing; meals: Meal; recipes: Recipe; recipePrompts: RecipePrompt; recipeDrafts: RecipeDraft; starBook: BookEntry; rewards: Prize }
export type ListName = keyof Lists;

export const newItemId = () => crypto.randomUUID();
// Google event ids allow 0-9 and a-v; hex digits fit.
export const newEventId = () => newItemId().replaceAll('-', '');

/** The children of the family. Stars, bonuses and the week report are for them only. */
export const childrenOf = (people: Person[]) => people.filter((p) => p.kind === 'child' && !p.removed);
