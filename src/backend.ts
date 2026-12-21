import type { CalEvent, SaveRequest } from '../functions/src/types';
import type { Category } from './categories';

/** Everything the screens need from outside. The live one is live.ts; demo.ts is for local checks. */
export interface Backend {
  listEvents(from: string, to: string): Promise<CalEvent[]>;
  getEvent(id: string): Promise<CalEvent>;
  saveEvent(request: SaveRequest): Promise<void>;
  deleteEvent(id: string): Promise<void>;
  watchCategories(onChange: (categories: Category[]) => void): () => void;
  saveCategories(categories: Category[]): Promise<void>;
  signOut(): void;
}
