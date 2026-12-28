/** Our own drawings for the steps of a routine (src/StepPicture.tsx), with the words that bring each one up. The first match wins,
 * so a word that says more is higher: "Dirty clothes in the hamper" is laundry, and "Go to bed" is not about making it. */
const WORDS = {
  teeth: /\b(teeth|tooth\w*|floss\w*)\b/,
  hair: /\b(hair\w*|comb)\b/,
  laundry: /\b(laundry|hamper|dirty clothes|basket)\b/,
  pajamas: /\b(pajamas?|pyjamas?|pjs?|nightgown)\b/,
  medicine: /\b(medicines?|vitamins?|pills?|inhaler)\b/,
  bottle: /\b(bottle|drink)\b/,
  lunch: /\b(lunch\w*|snacks?)\b/,
  homework: /\b(homework|worksheets?|spelling|math|study)\b/,
  music: /\b(music|piano|violin|guitar|drums?|instrument)\b/,
  screen: /\b(screens?|tablets?|tv|ipads?|phones?|games? off)\b/,
  toilet: /\b(toilet|potty|bathroom|pee)\b/,
  bath: /\b(bath|shower|tub)\b/,
  wash: /\b(wash|hands?|face|soap)\b/,
  dishes: /\b(dish\w*|plates?|sink)\b/,
  table: /\b(table|dinner)\b/,
  pet: /\b(cats?|dogs?|pets?|puppy|kitten|fish|hamster|rabbit)\b/,
  toys: /\b(toys?|legos?|blocks|playroom|tidy|clean up|pick up)\b/,
  backpack: /\b(backpack|school ?bag|pack|bag|folder)\b/,
  book: /\b(books?|read\w*|story|stories|library)\b/,
  sleep: /\b(sleep\w*|go to bed|bedtime|in bed|lights? (off|out)|lie down|nap)\b/,
  bed: /\b(bed|blankets?|pillows?)\b/,
  shoes: /\b(shoes?|socks?|boots?|sneakers)\b/,
  coat: /\b(coats?|jackets?|hoodie|mittens|gloves|hat)\b/,
  clothes: /\b(clothes|dress\w*|shirt|pants|outfit)\b/,
  breakfast: /\b(breakfast|eat|cereal|oatmeal|food)\b/,
};
export type PictureName = keyof typeof WORDS;

export const PICTURES = Object.keys(WORDS) as PictureName[];
/** What a parent chooses to see the first letter in place of a drawing. */
export const LETTER = 'letter';

/** The drawing of a step, or null for its first letter. */
export function pictureOf({ text, picture }: { text: string; picture: string }): PictureName | null {
  if (picture) return PICTURES.find((name) => name === picture) ?? null;
  return PICTURES.find((name) => WORDS[name].test(text.toLowerCase())) ?? null;
}
