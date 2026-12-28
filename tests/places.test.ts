import { expect, test } from 'vitest';
import { toAddress, toPlaces, toSearch } from '../functions/src/places';
import { mapLink, placeText } from '../src/places';

const found = (placeId: string, name: string, area: string, types: string[]) =>
  ({ placePrediction: { placeId, types, structuredFormat: { mainText: { text: name }, secondaryText: { text: area } } } });

test('a search has the text, the town and nothing else', () => {
  expect(toSearch({ text: ' library ', near: { latitude: 39.8, longitude: -89.64, name: 'Springfield' } as never })).toEqual({
    input: 'library', includedRegionCodes: ['us'], languageCode: 'en',
    locationBias: { circle: { center: { latitude: 39.8, longitude: -89.64 }, radius: 50_000 } },
  });
  expect(toSearch({ text: 'library' })).not.toHaveProperty('locationBias');
  expect(toSearch({ text: 'library', near: { latitude: 200, longitude: 0 } })).not.toHaveProperty('locationBias');
  for (const wrong of [undefined, null, {}, { text: 7 }, { text: ' ab ' }, { text: 'a'.repeat(201) }]) expect(toSearch(wrong as never)).toBeNull();
});

test('the answer gives five places at most, and skips what has no name', () => {
  const library = found('id-1', 'City Library', 'Main Street, Springfield, IL, USA', ['establishment', 'library']);
  expect(toPlaces({ suggestions: [library, {}, found('id-2', '12 Elm Street', 'Springfield, IL, USA', ['premise', 'geocode']), { placePrediction: { placeId: 'id-3' } }] })).toEqual([
    { id: 'id-1', name: 'City Library', area: 'Main Street, Springfield, IL', hasName: true },
    { id: 'id-2', name: '12 Elm Street', area: 'Springfield, IL', hasName: false },
  ]);
  expect(toPlaces({ suggestions: Array(8).fill(library) })).toHaveLength(5);
  expect(toPlaces({})).toEqual([]);
});

test('the full name that a person typed stays in front of the address', () => {
  const address = toAddress({ formattedAddress: '120 Main St, Springfield, IL 62701, USA' });
  expect(address).toBe('120 Main St, Springfield, IL 62701');
  expect(toAddress({})).toBe('');
  const library = { id: '1', name: 'City Library', area: '', hasName: true };
  expect(placeText('city library ', library, address)).toBe('city library, 120 Main St, Springfield, IL 62701');
  expect(placeText('city lib', library, address)).toBe(address);
  expect(placeText('120 Main Street', { ...library, name: '120 Main Street', hasName: false }, address)).toBe(address);
});

test('a location opens Google Maps, but not a video call', () => {
  expect(mapLink('120 Main St & Oak #4')).toBe('https://www.google.com/maps/search/?api=1&query=120+Main+St+%26+Oak+%234');
  expect(mapLink('Field 3')).not.toBeNull();
  for (const text of ['https://example.com/j/1', 'Call: www.example.com', 'video.example.com/j/123', 'é'.repeat(1000)]) expect(mapLink(text), text).toBeNull();
});
