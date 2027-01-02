import type { RecipeGroup } from '../functions/src/types';

/** Ideas from Claude (owner, 2027-01-01): the ready-made requests, and the memory of the requests that the family typed. */
export const USE_WHAT = 'Use what we have at home';
export const PRESETS = ['Quick weeknight dinner', 'Kid-friendly dinner', 'Vegetarian dinner', 'One-pan dinner', 'Slow cooker dinner', 'Breakfast', 'Lunch box', USE_WHAT];

/** The starter set: dishes that many families cook. Only the name and the line go to Claude, which writes the recipe. */
export const STARTERS: { name: string; group: RecipeGroup; line: string }[] = ([
  ['Pancakes', 'breakfast', 'Fluffy pancakes from scratch.'],
  ['Scrambled eggs and toast', 'breakfast', 'Soft scrambled eggs with buttered toast.'],
  ['Overnight oats', 'breakfast', 'Oats soaked in milk, made the evening before.'],
  ['Spaghetti and meat sauce', 'mains', 'Spaghetti with a simple ground beef and tomato sauce.'],
  ['Chicken stir-fry', 'mains', 'Chicken and vegetables in a mild sauce, with rice.'],
  ['Sheet-pan chicken and vegetables', 'mains', 'Chicken thighs and vegetables roasted on one pan.'],
  ['Beef tacos', 'mains', 'Ground beef tacos with simple toppings.'],
  ['Baked salmon', 'mains', 'Salmon fillets baked with lemon.'],
  ['Mac and cheese', 'mains', 'Stovetop macaroni with a real cheese sauce.'],
  ['Chicken quesadillas', 'mains', 'Crisp tortillas with chicken and cheese.'],
  ['Turkey meatballs', 'mains', 'Baked turkey meatballs in tomato sauce.'],
  ['Fried rice', 'mains', 'Rice fried with egg and vegetables.'],
  ['Roasted potatoes', 'sides', 'Crisp oven potatoes.'],
  ['Roasted broccoli', 'sides', 'Broccoli roasted until the edges are brown.'],
  ['Steamed rice', 'sides', 'Plain white rice on the stove.'],
  ['Chicken noodle soup', 'soups', 'A simple soup with chicken, carrots and noodles.'],
  ['Tomato soup', 'soups', 'Smooth tomato soup, good with grilled cheese.'],
  ['Caesar salad', 'soups', 'Romaine, croutons and a dressing without raw egg.'],
  ['Banana bread', 'baking', 'A loaf from ripe bananas.'],
  ['Chocolate chip cookies', 'baking', 'Classic soft cookies.'],
] as const).map(([name, group, line]) => ({ name, group, line }));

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
