// Pure: the requests to Google's place search, and what the app reads from the answers.
import type { Place, PlaceSearch } from './types.js';

export const SEARCH_URL = 'https://places.googleapis.com/v1/places:autocomplete';
export const addressUrl = (id: string) => `https://geocode.googleapis.com/v4/geocode/places/${id}`;

const isWithin = (value: unknown, limit: number): value is number => typeof value === 'number' && Math.abs(value) <= limit;

/** The body of one search, or null if the text is not usable. Places near `near` come first. */
export function toSearch(data: Partial<PlaceSearch> | null | undefined) {
  const text = typeof data?.text === 'string' ? data.text.trim() : '';
  if (text.length < 3 || text.length > 200) return null;
  const { latitude, longitude } = data?.near ?? {};
  return {
    input: text,
    includedRegionCodes: ['us'],
    languageCode: 'en',
    ...(isWithin(latitude, 90) && isWithin(longitude, 180) && { locationBias: { circle: { center: { latitude, longitude }, radius: 50_000 } } }),
  };
}

interface SearchAnswer {
  suggestions?: { placePrediction?: { placeId?: string; types?: string[]; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } } }[];
}
const withoutCountry = (text: string) => text.replace(/, USA$/, '');

export function toPlaces(answer: SearchAnswer | undefined): Place[] {
  return (answer?.suggestions ?? []).flatMap(({ placePrediction: found }) => {
    const name = found?.structuredFormat?.mainText?.text;
    if (!found?.placeId || !name) return [];
    return { id: found.placeId, name, area: withoutCountry(found.structuredFormat?.secondaryText?.text ?? ''), hasName: found.types?.includes('establishment') ?? false };
  }).slice(0, 5);
}

/** This comes from the address service, not from the search: Google's terms let an app save an address only from there. */
export const toAddress = (answer: { formattedAddress?: string } | undefined) => withoutCountry(answer?.formattedAddress ?? '');
