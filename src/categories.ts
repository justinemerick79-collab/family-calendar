export interface Category {
  colorId: string;
  name: string;
}

/** Google Calendar's 11 event colors, with the text color that reads best on each. */
export const COLORS: Record<string, { label: string; fill: string; text: string }> = {
  '11': { label: 'Red', fill: '#d50000', text: '#fff' },
  '4': { label: 'Pink', fill: '#e67c73', text: '#000' },
  '6': { label: 'Orange', fill: '#f4511e', text: '#000' },
  '5': { label: 'Yellow', fill: '#f6bf26', text: '#000' },
  '2': { label: 'Light green', fill: '#33b679', text: '#000' },
  '10': { label: 'Green', fill: '#0b8043', text: '#fff' },
  '7': { label: 'Light blue', fill: '#039be5', text: '#000' },
  '9': { label: 'Blue', fill: '#3f51b5', text: '#fff' },
  '1': { label: 'Lavender', fill: '#7986cb', text: '#000' },
  '3': { label: 'Purple', fill: '#8e24aa', text: '#fff' },
  '8': { label: 'Gray', fill: '#616161', text: '#fff' },
};
const NO_CATEGORY = { label: 'None', fill: '#d5dbe3', text: '#000' };

export const colorOf = (colorId: string | null | undefined) => COLORS[colorId ?? ''] ?? NO_CATEGORY;

export const DEFAULT_CATEGORIES: Category[] = [
  { colorId: '9', name: 'School' },
  { colorId: '6', name: 'Work' },
  { colorId: '11', name: 'Medical' },
  { colorId: '3', name: 'Social' },
  { colorId: '10', name: 'Home' },
];
