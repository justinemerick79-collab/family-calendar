/** Amounts and small words. They are never an ingredient. */
const NOT_FOOD = words(`a an the and or of for to with without in into from as at on per plus about if any each your more needed taste optional divided serving garnish cut
  cup tablespoon tbsp teaspoon tsp pound lb ounce oz gram g kg ml liter litre quart pint inch pinch dash handful can jar bag box package packet container bunch stick piece slice`);
/** Words that say how a food is, or what form it has. Alone they mean something else: "brown the meat", "until the sauce is thick". */
const HELPERS = words(`fresh freshly large small medium big thin thick whole half long short grain dry dried hot cold warm raw ripe frozen canned cooked cooking boiling ground chopped minced
  sliced diced grated shredded crushed crumbled peeled toasted roasted smoked melted softened packed beaten halved quartered boneless skinless bone skin lean heavy light extra virgin all purpose
  low reduced high sodium fat free plain unsalted salted kosher sweet sour baby young white black red green yellow brown golden finely roughly thinly coarsely room temperature
  sauce powder paste mix juice baking clove leaf head stalk sprig wedge strip cube spray`);

/** The same for "tomato" and "tomatoes", "berry" and "berries". */
function stem(word: string) {
  const w = word.toLowerCase();
  if (w === 'leaves' || w === 'halves') return w.replace('ves', 'f');
  return w.replace(/ies$/, 'i').replace(/(ch|sh|ss|x|to)es$/, '$1').replace(/([^s])s$/, '$1').replace(/y$/, 'i');
}
function words(list: string) {
  return new Set(list.split(/\s+/).map(stem));
}
/** Two letters or more: the "c." of "1 c. flour" is not the C of "180 °C". */
const WORD = /\p{L}{2,}/gu;

/** Finds the ingredients in the words of a step, so that they can be bold. It can miss one that the step names differently: "meat" for "ground beef". */
export function ingredientFinder(ingredients: { name: string }[]) {
  // "chicken thighs, cut into strips" or "butter (softened)": only the first part names the food.
  const names = ingredients.map(({ name }) => (name.split(/[,(]/)[0]!.match(WORD) ?? []).map(stem).filter((w) => !NOT_FOOD.has(w))).filter((name) => name.length);
  const known = new Set(names.flat());
  // "Hot sauce" and "baking powder" have only helpers, so all their words must be there.
  const phrases = names.filter((name) => name.every((w) => HELPERS.has(w))).map((name) => ` ${name.join(' ')} `);
  const isFood = (run: string[]) => run.some((w) => !HELPERS.has(w)) || phrases.some((p) => ` ${run.join(' ')} `.includes(p));

  return (text: string): { text: string; bold: boolean }[] => {
    const parts: { text: string; bold: boolean }[] = [];
    let end = 0;
    let run: { from: number; to: number; stems: string[] } | null = null;
    const finish = () => {
      if (run && isFood(run.stems)) {
        if (run.from > end) parts.push({ text: text.slice(end, run.from), bold: false });
        parts.push({ text: text.slice(run.from, run.to), bold: true });
        end = run.to;
      }
      run = null;
    };
    for (const match of text.matchAll(WORD)) {
      const [from, to, word] = [match.index, match.index + match[0].length, stem(match[0])];
      if (run && !/^[ -]$/.test(text.slice(run.to, from))) finish();
      if (!known.has(word)) finish();
      else if (run) run = { from: run.from, to, stems: [...run.stems, word] };
      else run = { from, to, stems: [word] };
    }
    finish();
    if (end < text.length) parts.push({ text: text.slice(end), bold: false });
    return parts;
  };
}
