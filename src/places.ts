import type { Place } from '../functions/src/types';

/** What goes in the event for a tapped place. The words of the person stay in front if they are its full name. */
export function placeText(typed: string, place: Place, address: string): string {
  const name = typed.trim();
  return place.hasName && name.toLowerCase() === place.name.toLowerCase() ? `${name}, ${address}` : address;
}

/** Google Maps for a location. Null for a web address, such as a video call, and for text that is too long for a link. */
export function mapLink(location: string): string | null {
  if (/https?:|www\.|\w\.[a-z]{2,}\//i.test(location)) return null;
  const link = `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: location })}`;
  return link.length <= 2048 ? link : null;
}
