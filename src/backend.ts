import type { CalEvent, Holiday, IdeasAnswer, IdeasRequest, LinkedAnswer, Place, PlaceSearch, ReadRequest, SaveRequest, SchoolDate } from '../functions/src/types';
import type { Category } from './categories';
import type { ChoreRecord } from './chores';
import type { Plan } from './coming';
import type { Day } from './dates';
import type { Dinner } from './dinners';
import type { ArchivedList, Grocery, GroceryList } from './grocery';
import type { ListName, Lists } from './lists';
import type { Town } from './forecast';
import type { Night } from './night';
import type { Bonuses, SpendFrom, StarSettings } from './stars';

/** Everything the screens need from outside. The live one is live.ts; demo.ts is for local checks. */
export interface Backend {
  listEvents(from: string, to: string): Promise<CalEvent[]>;
  /** The events with a reminder, for the next 13 months. */
  listComingUp(): Promise<CalEvent[]>;
  /** US holidays, in the order of the days. */
  listHolidays(): Promise<Holiday[]>;
  /** The dates in the public calendar of a school. The error says what is wrong with the link. */
  listSchoolDays(id: string): Promise<SchoolDate[]>;
  /** The same for a link that is not saved yet. After it, nothing of it is kept. */
  trySchoolLink(id: string, link: string, isSaved: boolean): Promise<SchoolDate[]>;
  /** See `changesOf`. */
  changeSchool(id: string, changes: Record<string, unknown>): Promise<void>;
  /** The events of a linked calendar. The error says what is wrong with the link. */
  listLinkedEvents(id: string): Promise<LinkedAnswer>;
  /** The same for a link that is not saved yet, as for a school. */
  tryCalendarLink(id: string, link: string, isSaved: boolean): Promise<LinkedAnswer>;
  /** Changes the answer of one person only, so that two phones do not undo each other. `notAt` = the time of the event that they do not go to, or null. */
  setGoing(id: string, calendar: string, person: string, notAt: string | null): Promise<void>;
  getEvent(id: string): Promise<CalEvent>;
  saveEvent(request: SaveRequest): Promise<void>;
  deleteEvent(id: string): Promise<void>;
  watchCategories(onChange: (categories: Category[]) => void): () => void;
  saveCategories(categories: Category[]): Promise<void>;
  watchList<N extends ListName>(name: N, onChange: (items: Lists[N][]) => void, onError: (message: string) => void): () => void;
  addItem<N extends ListName>(name: N, item: Lists[N]): Promise<void>;
  changeItem<N extends ListName>(name: N, id: string, change: Partial<Omit<Lists[N], 'id'>>): Promise<void>;
  removeItems(name: ListName, ids: string[]): Promise<void>;
  /** All or nothing, so that a list and its items stay together. `moves` = the new list of items that are there already, still to buy. */
  saveGroceries(changes: { lists?: GroceryList[]; items?: Grocery[]; archive?: ArchivedList[]; moves?: { id: string; list: string }[]; removeLists?: string[]; removeItems?: string[]; removeArchive?: string[] }): Promise<void>;
  /** Changes only the given fields, and makes the plan if there is none. */
  savePlan(id: string, fields: Partial<Omit<Plan, 'id'>>): Promise<void>;
  watchChoreLog(since: Day, onChange: (records: ChoreRecord[]) => void, onError: (message: string) => void): () => void;
  /** `once` = the record is for a one-time chore, which is marked too: both or neither. */
  saveRecord(record: ChoreRecord, once: boolean): Promise<void>;
  /** Changes only the given steps of a routine's record, so that two devices can each check one. `record` has no checks. */
  saveSteps(record: ChoreRecord, steps: Record<string, boolean>): Promise<void>;
  removeRecord(record: Pick<ChoreRecord, 'id' | 'person' | 'choreId'>, once: boolean): Promise<void>;
  watchDinners(since: Day, onChange: (dinners: Dinner[]) => void, onError: (message: string) => void): () => void;
  /** All or nothing, so that a dinner that moves cannot get lost halfway. */
  saveDinners(save: Dinner[], remove: string[]): Promise<void>;
  /** Reads a recipe with AI. The result comes through the list `recipeDrafts`. */
  readRecipe(request: ReadRequest): Promise<void>;
  /** Ideas or a recipe from Claude. Costs money, so only a tap may call it. Nothing is saved. */
  askIdeas(request: IdeasRequest): Promise<IdeasAnswer>;
  /** The family's town for the weather. null = none. */
  watchTown(onChange: (town: Town | null) => void): () => void;
  saveTown(town: Town | null): Promise<void>;
  findTowns(text: string): Promise<Town[]>;
  /** The answer as it came; readWeather checks it. */
  getWeather(town: Town): Promise<unknown>;
  /** Places for an event, from Google. */
  findPlaces(search: PlaceSearch): Promise<Place[]>;
  /** The full address of one of them. */
  getPlace(id: string): Promise<string>;
  /** When the wall screen turns off. */
  watchNight(onChange: (night: Night) => void): () => void;
  saveNight(night: Night): Promise<void>;
  watchStars(onChange: (settings: StarSettings) => void): () => void;
  /** Only this child is written, so two phones can each change one. */
  saveBonuses(child: string, bonuses: Bonuses): Promise<void>;
  /** `saving` changes only the picks that it names: '' takes a pick away. */
  saveStars(fields: { spendFrom?: SpendFrom; start?: Day; saving?: Record<string, string> }): Promise<void>;
  /** One read of an old week, for a total that no device made. `to` is not in it. */
  listChoreLog(from: Day, to: Day): Promise<ChoreRecord[]>;
  signOut(): void;
}

/** What a failed call says, for the screen. */
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
