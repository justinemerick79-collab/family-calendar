/** Ideas from Claude (owner, 2027-01-01): the ready-made requests, and the memory of the requests that the family typed. */
export const USE_WHAT = 'Use what we have at home';
export const PRESETS = ['Quick weeknight dinner', 'Kid-friendly dinner', 'Vegetarian dinner', 'One-pan dinner', 'Slow cooker dinner', 'Breakfast', 'Lunch box', USE_WHAT];

/** A request that a person typed. Firestore `recipePrompts`. */
export interface RecipePrompt { id: string; text: string; usedAt: number }
const MAX_PROMPTS = 20;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const isPreset = (text: string) => PRESETS.some((p) => same(p, text));
/** The same words give the same ID, so two phones keep one request. */
export const promptId = (text: string) => text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'request';

/** The requests under "Asked before", the last one first. */
export const askedBefore = (prompts: RecipePrompt[]) => [...prompts].sort((a, b) => b.usedAt - a.usedAt).slice(0, MAX_PROMPTS);
/** The requests to remove after a new one, so that the memory stays short. */
export const tooMany = (prompts: RecipePrompt[], added: string) =>
  [...prompts].filter((p) => p.id !== added).sort((a, b) => b.usedAt - a.usedAt).slice(MAX_PROMPTS - 1).map((p) => p.id);

export const timeText = (minutes: number | null) =>
  !minutes ? '' : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
