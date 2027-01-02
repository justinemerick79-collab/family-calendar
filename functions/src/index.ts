import Anthropic from '@anthropic-ai/sdk';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { logger, setGlobalOptions } from 'firebase-functions';
import { defineSecret, defineString } from 'firebase-functions/params';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/https';
import { GoogleAuth } from 'google-auth-library';
import { publicAddress, toSchoolDates } from './calendarFile.js';
import { draftProblem, fromGoogle, toGoogle, type GoogleEvent } from './google.js';
import { HOLIDAYS_URL, readHolidays } from './holidays.js';
import { hasFixedIds, readLinkedCalendar } from './linkedCalendar.js';
import { isTimeZone } from './repeat.js';
import { addressUrl, SEARCH_URL, toAddress, toPlaces, toSearch } from './places.js';
import { checkIdeas, toIdeasAnswer, toIdeasRequest } from './ideas.js';
import { checkRequest, DAILY_LIMIT, mayRead, needsCheck, toOutcome, toRequest, whyFailed } from './recipe.js';
import { freeName, READING_MS, type IdeasAnswer, type IdeasRequest, type PlaceSearch, type ReadRequest, type RecipeDraft, type SaveRequest } from './types.js';

initializeApp();

const calendarId = defineString('CALENDAR_ID');
const serviceAccount = defineString('CALENDAR_SERVICE_ACCOUNT');
/** Typed into Google's secret store by the owner. Only `readRecipe` can read it. */
const anthropicKey = defineSecret('ANTHROPIC_API_KEY');

setGlobalOptions({ region: 'us-central1', maxInstances: 3, serviceAccount });

// Runs as the function's own service account, so there is no key file to store or leak.
const google = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/calendar.events'] });

/** For the place search. The same account, so there is no key. */
const maps = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });

/** Refuses anyone not listed in config/access. Call first in every function. */
async function requireFamily(request: CallableRequest) {
  const token = request.auth?.token;
  if (!token?.email || !token.email_verified) {
    throw new HttpsError('unauthenticated', 'Please sign in with Google.');
  }
  const access = await getFirestore().doc('config/access').get();
  const emails: unknown = access.get('emails');
  if (!Array.isArray(emails) || !emails.includes(token.email.toLowerCase())) {
    throw new HttpsError('permission-denied', 'This account is not on the family list.');
  }
}

const isId = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{5,1024}$/.test(value);

function statusOf(error: unknown): number | undefined {
  const e = error as { status?: number; response?: { status?: number } };
  return e.response?.status ?? e.status;
}

/** One Google Calendar call on the family calendar. `path` starts at /events. */
async function calendar<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; params?: Record<string, unknown>; data?: unknown } = {},
): Promise<T> {
  const { data } = await google.request<T>({
    url: `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId.value())}${path}`,
    ...options,
  });
  return data;
}

/** Turns a Google failure into a message a person can act on. */
function calendarError(error: unknown): HttpsError {
  const status = statusOf(error);
  if (status === 404 || status === 410) return new HttpsError('not-found', 'That event no longer exists.');
  logger.error('Calendar request failed', error);
  if (status === 403) return new HttpsError('failed-precondition', 'Google Calendar did not allow that change.');
  if (status === 400) return new HttpsError('invalid-argument', 'Google Calendar did not accept that event.');
  return new HttpsError('unavailable', 'Google Calendar did not answer. Try again.');
}

/** Every event, with repeats expanded, that touches the given time range. */
async function eventsBetween(timeMin: string, timeMax: string) {
  const items: GoogleEvent[] = [];
  let pageToken: string | undefined;
  do {
    const page = await calendar<{ items?: GoogleEvent[]; nextPageToken?: string }>('/events', {
      params: { timeMin, timeMax, singleEvents: true, orderBy: 'startTime', maxResults: 2500, pageToken },
    });
    items.push(...(page.items ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return items.map(fromGoogle);
}

async function listEvents(data: any) {
  const { from, to } = (data ?? {}) as { from?: string; to?: string };
  const span = Date.parse(to ?? '') - Date.parse(from ?? '');
  if (!(span > 0 && span <= 100 * 86_400_000)) throw new HttpsError('invalid-argument', 'The date range is not valid.');
  try {
    return { events: await eventsBetween(from!, to!) };
  } catch (error) {
    throw calendarError(error);
  }
}

const COMING_MS = 400 * 86_400_000;

/** The events of the next 13 months that have a reminder. The choice is made here and not by Google: that its search works for one date of a series is not proven. */
async function listComingUp() {
  try {
    const now = Date.now();
    const events = await eventsBetween(new Date(now).toISOString(), new Date(now + COMING_MS).toISOString());
    return { events: events.filter((event) => event.remind) };
  } catch (error) {
    throw calendarError(error);
  }
}

/** US holidays, some years back and ahead. It reads only Google's public file, and never the family calendar. */
async function listHolidays() {
  try {
    const answer = await fetch(HOLIDAYS_URL, { signal: AbortSignal.timeout(15_000) });
    if (!answer.ok) throw new Error(`The holiday calendar answered ${answer.status}.`);
    return { holidays: readHolidays(await answer.text()) };
  } catch (error) {
    logger.error('Holidays failed', error);
    throw new HttpsError('unavailable', 'The holiday calendar did not answer.');
  }
}

const MAX_FILE = 5_000_000;

/** Follows each step by itself, so that a public address cannot send the function to a private one. */
async function readPublicFile(link: string): Promise<string> {
  let url: string | null = link;
  const signal = AbortSignal.timeout(15_000);
  for (let steps = 0; url && steps < 4; steps++) {
    const answer: Response = await fetch(url, { redirect: 'manual', signal });
    const next = answer.headers.get('location');
    if (answer.status >= 300 && answer.status < 400 && next) {
      url = publicAddress(new URL(next, url).href);
      continue;
    }
    if (!answer.ok || !answer.body) throw new Error(`The calendar answered ${answer.status}.`);
    const parts: Uint8Array[] = [];
    let size = 0;
    for await (const part of answer.body) {
      size += part.length;
      if (size > MAX_FILE) throw new Error('The calendar is too large.');
      parts.push(part);
    }
    return Buffer.concat(parts).toString('utf8');
  }
  throw new Error('The calendar sends to an address that is not allowed.');
}

/** The dates of a school. The link comes from Firestore, never from the caller. `isNew` = the link that a parent is trying, not saved yet. */
async function listSchoolDays(data: any) {
  const { id, isNew, today } = (data ?? {}) as { id?: string; isNew?: boolean; today?: string };
  if (typeof id !== 'string' || !/^[\w-]{1,100}$/.test(id) || !/^\d{4}-\d\d-\d\d$/.test(today ?? '')) throw new HttpsError('invalid-argument', 'This school was not found.');
  const school = (await getFirestore().doc(`schools/${id}`).get()).data();
  const url = publicAddress(isNew ? school?.newLink : school?.link);
  if (!url) throw new HttpsError('invalid-argument', 'This is not a calendar link. It starts with https:// or webcal://.');
  let file: string;
  try {
    file = await readPublicFile(url);
  } catch (error) {
    // Not the link: it says where a child goes to school.
    logger.error('School calendar failed', error instanceof Error ? error.message : 'Unknown');
    throw new HttpsError('unavailable', 'The school calendar did not answer.');
  }
  if (!file.includes('BEGIN:VCALENDAR')) throw new HttpsError('invalid-argument', 'This page is not a calendar file. Look for "Subscribe" or "iCal" on the website of the school.');
  return { dates: toSchoolDates(file, today!) };
}

/** The events of a linked calendar, such as the games of a team. As for a school, the caller gives an ID and never a link. */
async function listLinkedEvents(data: any) {
  const { id, isNew, timeZone } = (data ?? {}) as { id?: string; isNew?: boolean; timeZone?: string };
  if (typeof id !== 'string' || !/^[\w-]{1,100}$/.test(id) || typeof timeZone !== 'string' || timeZone.length > 60 || !isTimeZone(timeZone)) throw new HttpsError('invalid-argument', 'This calendar was not found.');
  const place = getFirestore().doc(`calendars/${id}`);
  const calendar = (await place.get()).data();
  const url = publicAddress(isNew ? calendar?.newLink : calendar?.link);
  if (!url) throw new HttpsError('invalid-argument', 'This is not a calendar link. It starts with https:// or webcal://.');
  const load = async () => {
    const file = await readPublicFile(url);
    if (!file.includes('BEGIN:VCALENDAR')) throw new HttpsError('invalid-argument', 'This page is not a calendar file. Look for "Subscribe", "Sync" or "iCal" where you found it.');
    return file;
  };
  try {
    const file = await load();
    const options = { timeZone, now: Date.now(), byTime: !isNew && calendar?.byTime === true };
    const answer = readLinkedCalendar(file, options);
    if (!isNew && typeof calendar?.byTime === 'boolean') return { ...answer, byTime: options.byTime };
    if (!answer.events.length) return { ...answer, byTime: null };
    // Some services make new IDs each time. An ID from the clock changes only after a second.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const byTime = !hasFixedIds(answer.events, readLinkedCalendar(await load(), options).events);
    // The calendar was empty when it was added. If it is gone now, there is nothing to change.
    if (!isNew) await place.update({ byTime }).catch(() => {});
    return byTime ? { ...readLinkedCalendar(file, { ...options, byTime }), byTime } : { ...answer, byTime };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    // Not the link: a person who has it can see the calendar.
    logger.error('Linked calendar failed', error instanceof Error ? error.message : 'Unknown');
    throw new HttpsError('unavailable', 'The calendar did not answer.');
  }
}

/** Not the error itself: it holds what a person typed. */
function placesError(error: unknown): HttpsError {
  logger.error('Place search failed', { status: statusOf(error) ?? 'none' });
  return new HttpsError('unavailable', 'The place search did not answer.');
}

/** Up to five places for the letters typed so far. A daily limit at Google keeps this free. */
async function findPlaces(data: any) {
  const search = toSearch(data as PlaceSearch);
  if (!search) throw new HttpsError('invalid-argument', 'The text is not valid.');
  try {
    const { data } = await maps.request<Parameters<typeof toPlaces>[0]>({ url: SEARCH_URL, method: 'POST', data: search, timeout: 8000 });
    return { places: toPlaces(data) };
  } catch (error) {
    throw placesError(error);
  }
}

/** The full address of a place from the search. */
async function getPlace(data: any) {
  const id: unknown = data?.id;
  if (!isId(id)) throw new HttpsError('invalid-argument', 'The place id is not valid.');
  try {
    const { data } = await maps.request<Parameters<typeof toAddress>[0]>({ url: addressUrl(id), timeout: 8000 });
    const address = toAddress(data);
    if (!address) throw new Error('No address.');
    return { address };
  } catch (error) {
    throw placesError(error);
  }
}

/** One event as stored. For a repeating event this is the series, with its rule and first date. */
async function getEvent(data: any) {
  const id: unknown = data?.id;
  if (!isId(id)) throw new HttpsError('invalid-argument', 'The event id is not valid.');
  try {
    const event = await calendar<GoogleEvent>(`/events/${id}`);
    if (event.status === 'cancelled') throw new HttpsError('not-found', 'That event no longer exists.');
    return { event: fromGoogle(event) };
  } catch (error) {
    throw error instanceof HttpsError ? error : calendarError(error);
  }
}

async function saveEvent(data: any) {
  const { id, isNew, draft } = (data ?? {}) as SaveRequest;
  if (!isId(id)) throw new HttpsError('invalid-argument', 'The event id is not valid.');
  const problem = draftProblem(draft);
  if (problem) throw new HttpsError('invalid-argument', problem);
  const patch = () => calendar(`/events/${id}`, { method: 'PATCH', data: toGoogle(draft, false) });
  try {
    if (!isNew) await patch();
    else {
      try {
        await calendar('/events', { method: 'POST', data: { id, ...toGoogle(draft, true) } });
      } catch (error) {
        // An earlier try of this same save got through: bring that event up to date instead of adding another.
        if (statusOf(error) !== 409) throw error;
        await patch();
      }
    }
    return { ok: true };
  } catch (error) {
    throw calendarError(error);
  }
}

/** An occurrence's id removes that occurrence; a series id removes the whole series. */
async function deleteEvent(data: any) {
  const id: unknown = data?.id;
  if (!isId(id)) throw new HttpsError('invalid-argument', 'The event id is not valid.');
  try {
    await calendar(`/events/${id}`, { method: 'DELETE' });
  } catch (error) {
    if (![404, 410].includes(statusOf(error) ?? 0)) throw calendarError(error);
  }
  return { ok: true };
}

const calls: Record<string, (data: any) => Promise<unknown>> = { listEvents, listComingUp, listHolidays, listSchoolDays, listLinkedEvents, findPlaces, getPlace, getEvent, saveEvent, deleteEvent };

/**
 * All calls of the app but the recipe reader. A function that is not used for some minutes stops, and its next start takes 3 seconds or more.
 * Each open screen asks for the events every minute, so this one stays ready for a save or a place search.
 */
export const family = onCall(async (request) => {
  await requireFamily(request);
  const { name, input } = (request.data ?? {}) as { name?: unknown; input?: unknown };
  if (typeof name !== 'string' || !Object.hasOwn(calls, name)) throw new HttpsError('invalid-argument', 'This call is not known.');
  return calls[name]!(input);
});

/** For a device that still has the app from before 2026-12-31. Remove them when both phones and the wall have the new one. */
const alone = (name: string) => onCall(async (request) => {
  await requireFamily(request);
  return calls[name]!(request.data);
});
const [a, b, c, d, e, f, g, h, i, j] = Object.keys(calls).map(alone);
export { a as listEvents, b as listComingUp, c as listHolidays, d as listSchoolDays, e as listLinkedEvents, f as findPlaces, g as getPlace, h as getEvent, i as saveEvent, j as deleteEvent };

const ENOUGH = 'That is enough for today. Try again tomorrow.';

/** Ideas and recipes from Claude. Nothing is saved here: the answer goes back to the device, and a parent saves a recipe there. */
async function askIdeas(data: IdeasRequest): Promise<IdeasAnswer> {
  const input = checkIdeas(data, Date.now());
  if ('problem' in input) return input;
  const use = getFirestore().doc(`recipeUse/${input.day}`);
  const may = await getFirestore().runTransaction(async (change) => {
    const count = Number((await change.get(use)).get('count') ?? 0);
    if (count < DAILY_LIMIT) change.set(use, { count: count + 1 });
    return count < DAILY_LIMIT;
  });
  if (!may) throw new HttpsError('resource-exhausted', ENOUGH);
  try {
    const ai = new Anthropic({ apiKey: anthropicKey.value().trim(), maxRetries: 0, timeout: READING_MS - 20_000 });
    const message = await ai.messages.create(toIdeasRequest(input));
    logger.info('Ideas asked', { job: input.job, stop: message.stop_reason, input: message.usage.input_tokens, output: message.usage.output_tokens });
    return toIdeasAnswer(message, input.job);
  } catch (error) {
    return { problem: whyFailed(kindOf(error)) };
  }
}

/** Only the kind of failure: the full error can hold the text that the family typed or pasted. The SDK gives its errors no name of their own. */
function kindOf(error: unknown) {
  const name = error instanceof Anthropic.APIConnectionTimeoutError ? 'APIConnectionTimeoutError' : error instanceof Anthropic.APIConnectionError ? 'APIConnectionError' : (error as Error).name;
  const kind = { name, ...(error instanceof Anthropic.APIError && { status: error.status, type: error.type }) };
  logger.error('Recipe reader failed', kind);
  return kind;
}

/**
 * Reads one recipe with AI, which costs money. The result, or the reason for a failure, goes to recipeDrafts, so a person can close
 * the app and find it later.
 */
export const readRecipe = onCall({ secrets: [anthropicKey], timeoutSeconds: READING_MS / 1000 }, async (request) => {
  await requireFamily(request);
  // The second job of this function, so that still only one function has the AI key.
  if ((request.data as Partial<IdeasRequest> | undefined)?.job) return askIdeas(request.data as IdeasRequest);
  const input = (request.data ?? {}) as ReadRequest;
  if (!isId(input.mealId)) throw new HttpsError('invalid-argument', 'The meal id is not valid.');
  const startedAt = Date.now();
  const source = checkRequest(input, startedAt);
  const draft = getFirestore().doc(`recipeDrafts/${input.mealId}`);
  const save = (fields: Omit<RecipeDraft, 'id' | 'startedAt'>) => draft.set({ ...fields, startedAt });
  if ('problem' in source) {
    await save({ state: 'failed', problem: source.problem });
    return { ok: false };
  }

  const use = getFirestore().doc(`recipeUse/${input.day}`);
  const answer = await getFirestore().runTransaction(async (change) => {
    const [used, old] = await change.getAll(use, draft);
    const count = Number(used!.get('count') ?? 0);
    const may = mayRead(count, old!.data(), startedAt);
    if (may === 'yes') {
      change.set(use, { count: count + 1 });
      change.set(draft, { state: 'reading', startedAt } satisfies Omit<RecipeDraft, 'id'>);
    }
    return may;
  });
  if (answer === 'limit') throw new HttpsError('resource-exhausted', ENOUGH);
  // Another tap or the other phone started it. Its result will appear on this phone too.
  if (answer === 'busy') return { ok: true };

  try {
    // No second try by itself: each one costs money. It stops before the function does, so that the failure is saved.
    const ai = new Anthropic({ apiKey: anthropicKey.value().trim(), maxRetries: 0, timeout: READING_MS - 20_000 });
    const message = await ai.messages.create(toRequest(source));
    logger.info('Recipe read', { stop: message.stop_reason, input: message.usage.input_tokens, output: message.usage.output_tokens });
    const outcome = toOutcome(message, source);
    if ('problem' in outcome) {
      await save({ state: 'failed', problem: outcome.problem });
      return { ok: false };
    }
    const { title, group, recipe } = outcome;
    const meals = getFirestore().collection('meals');
    const saved = getFirestore().doc(`recipes/${input.mealId}`);
    await getFirestore().runTransaction(async (change) => {
      const [old, all] = await Promise.all([change.get(saved), change.get(meals)]);
      if (needsCheck(recipe, old.exists)) change.set(draft, { state: 'ready', startedAt, recipe } satisfies Omit<RecipeDraft, 'id'>);
      else change.set(saved, { ...recipe, checkedAt: 0 }).delete(draft);
      // A name that a person typed stays.
      const meal = all.docs.find((d) => d.id === input.mealId);
      if (!meal) return;
      const others = all.docs.filter((d) => d !== meal).map((d) => String(d.get('name')));
      change.update(meal.ref, {
        ...(title && meal.get('autoName') && { name: freeName(title, source.link, others), autoName: false }),
        // A group that a parent chose stays too.
        ...(!meal.get('group') && { group }),
      });
    });
    return { ok: true };
  } catch (error) {
    await save({ state: 'failed', problem: whyFailed(kindOf(error)) });
    return { ok: false };
  }
});
