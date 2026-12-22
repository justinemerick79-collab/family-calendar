// Shared with the app (src/ imports these types and helpers). Keep this file free of imports.

type SimpleRepeat = 'daily' | 'weekly' | 'monthly' | 'yearly';
/** 'custom' = a pattern the app shows but does not change. */
export type Repeat = 'none' | SimpleRepeat | 'custom';

export interface CalEvent {
  id: string;
  /** Set on one occurrence of a repeating event: the id of the whole series. */
  seriesId?: string;
  title: string;
  allDay: boolean;
  /** All-day: YYYY-MM-DD, end exclusive (as Google stores it). Timed: ISO date-time with offset. */
  start: string;
  end: string;
  timeZone?: string;
  location: string;
  notes: string;
  /** Google event color '1'-'11'; absent = the calendar's own color. */
  colorId?: string;
  /** IDs of family members; absent = the whole family. */
  people?: string[];
  repeat: Repeat;
}

export interface EventDraft {
  title: string;
  allDay: boolean;
  start: string;
  end: string;
  timeZone: string;
  location: string;
  notes: string;
  colorId: string | null;
  /** Empty = the whole family. Leave out to keep the event's people: an older copy of the app does not send them. */
  people?: string[];
  /** Leave out to keep the event's repeat rule as it is. */
  repeat?: 'none' | SimpleRepeat;
}

export interface SaveRequest {
  id: string;
  /** True for a new event; the app picks the id, so a retried save cannot make a second copy. */
  isNew: boolean;
  draft: EventDraft;
}
