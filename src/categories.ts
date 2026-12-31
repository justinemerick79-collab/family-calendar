/** Off since 2026-12-30: the color of an event says whose it is (src/eventColor.ts). The owner asked to hide categories, not to remove them. */
export const SHOW_CATEGORIES = false;

export interface Category {
  colorId: string;
  name: string;
}

/** Google Calendar's 11 event colors. Google keeps the ID; the shades are in styles.css, for each look. */
export const COLORS: Record<string, string> = {
  '11': 'Red',
  '4': 'Pink',
  '6': 'Orange',
  '5': 'Yellow',
  '2': 'Light green',
  '10': 'Green',
  '7': 'Light blue',
  '9': 'Blue',
  '1': 'Lavender',
  '3': 'Purple',
  '8': 'Gray',
};

/** `fill` is for an event, and `word` for the words on it. `dot` is stronger, because a small shape needs more contrast. */
export function colorOf(colorId: string | null | undefined) {
  const name = `--cat-${colorId && COLORS[colorId] ? colorId : 'none'}`;
  return { fill: `var(${name})`, word: `var(${name}-word)`, dot: `var(${name}-dot)` };
}

export const DEFAULT_CATEGORIES: Category[] = [
  { colorId: '9', name: 'School' },
  { colorId: '6', name: 'Work' },
  { colorId: '11', name: 'Medical' },
  { colorId: '3', name: 'Social' },
  { colorId: '10', name: 'Home' },
];
