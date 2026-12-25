/** The recipe that someone cooks on this device, and the ingredients that are ready. */
export interface Place { mealId: string; ready: number[] }

const KEY = 'family-calendar-cooking';
const KEEP_MS = 4 * 60 * 60_000;

export function readPlace(): Place | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (typeof saved?.mealId === 'string' && Array.isArray(saved.ready) && Date.now() - saved.at < KEEP_MS) return saved;
  } catch {
    // Unreadable or blocked storage means that nobody is cooking.
  }
  return null;
}

export function savePlace(place: Place | null) {
  try {
    if (place) localStorage.setItem(KEY, JSON.stringify({ ...place, at: Date.now() }));
    else localStorage.removeItem(KEY);
  } catch {
    // The cooking view still works until the page closes.
  }
}
