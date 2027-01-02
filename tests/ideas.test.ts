import { expect, test } from 'vitest';
import { checkIdeas, toIdeasAnswer, toIdeasRequest } from '../functions/src/ideas';
import { DAILY_LIMIT } from '../functions/src/recipe';
import type { IdeasRequest, Written } from '../functions/src/types';
import { RECIPE_GROUPS } from '../functions/src/types';
import { askedBefore, isPreset, promptId, STARTERS, timeText, tooMany } from '../src/prompts';

const NOW = Date.parse('2027-01-13T16:00:00Z');
const day = '2027-01-13';
const written: Written = { name: 'Lemon chicken', group: 'mains', recipe: { servings: '4', link: '', ingredients: [{ group: null, line: '6 chicken thighs', amount: '6', name: 'chicken thighs' }], steps: [{ text: 'Roast 35 minutes.', minutes: 35 }] } };
const answer = (json: unknown, stop_reason = 'end_turn') => ({ stop_reason, content: [{ type: 'text', text: JSON.stringify(json) }] }) as Parameters<typeof toIdeasAnswer>[0];
const sent = (request: IdeasRequest) => JSON.stringify(toIdeasRequest(checkIdeas(request, NOW) as IdeasRequest));

test('only the request, what is at home and the change go to Claude, each with a limit', () => {
  const extra = { job: 'ideas', day, ask: `  Quick   dinner ${'x'.repeat(400)}`, have: 'rice', town: 'Springfield', people: ['Alex'] } as unknown as IdeasRequest;
  const checked = checkIdeas(extra, NOW) as IdeasRequest;
  expect(Object.keys(checked).sort()).toEqual(['ask', 'before', 'day', 'have', 'job']);
  expect(checked.ask).toHaveLength(300);
  expect(checked.ask.startsWith('Quick dinner x')).toBe(true);
  const body = sent(extra);
  expect(body).not.toMatch(/Springfield|Alex/);
  expect(body).toContain('What we have at home: rice');
  // Claude writes from what it knows: no page is opened for an idea.
  expect(toIdeasRequest(checked).tools).toBeUndefined();
  expect(toIdeasRequest(checked).model).toBe('claude-opus-5-6');
});

test('a request needs words, a real day, and what its job needs', () => {
  expect(checkIdeas({ job: 'ideas', day, ask: '  ', have: 'rice' }, NOW)).toEqual({ problem: 'Write what you want to cook, or choose a request.' });
  expect(checkIdeas({ job: 'ideas', day: '2026-01-13', ask: 'Soup', have: '' }, NOW)).toEqual({ problem: 'The date of this device is not correct.' });
  expect(checkIdeas({ job: 'write', day, ask: 'Soup', have: '', idea: { name: '', line: '', minutes: null } }, NOW)).toEqual({ problem: 'Choose an idea first.' });
  expect(checkIdeas({ job: 'change', day, ask: 'Soup', have: '', written }, NOW)).toEqual({ problem: 'Write what to change.' });
  const long = { ...written, recipe: { ...written.recipe, steps: Array.from({ length: 300 }, () => ({ text: 'Stir for a long time and then stir more.', minutes: null })) } };
  expect(checkIdeas({ job: 'change', day, ask: 'Soup', have: '', change: 'no rice', written: long }, NOW)).toHaveProperty('problem');
  expect(sent({ job: 'ideas', day, ask: 'Soup', have: '', before: ['Pho', 'Chili'] })).toContain('Not these again: Pho, Chili');
  expect(sent({ job: 'write', day, ask: 'Soup', have: '', idea: { name: 'Pho', line: 'A noodle soup.', minutes: 40 } })).toContain('The dish to write: Pho. A noodle soup. About 40 minutes.');
  const change = sent({ job: 'change', day, ask: 'Soup', have: '', change: 'no lemon', written });
  expect(change).toContain('Change: no lemon');
  expect(change).toContain('6 chicken thighs');
});

test('the answer becomes four ideas at most, a recipe, or a reason', () => {
  const ideas = Array.from({ length: 6 }, (_, n) => ({ name: ` Idea ${n} `, line: 'Good.', minutes: n ? 20.4 : 0 }));
  const found = toIdeasAnswer(answer({ ideas }), 'ideas');
  expect(found).toEqual({ ideas: [{ name: 'Idea 0', line: 'Good.', minutes: null }, ...[1, 2, 3].map((n) => ({ name: `Idea ${n}`, line: 'Good.', minutes: 20 }))] });
  expect(toIdeasAnswer(answer({ ideas: [] }), 'ideas')).toEqual({ problem: 'Claude has no ideas for this request. Ask for a kind of meal or food.' });
  expect(toIdeasAnswer(answer({ ideas }, 'refusal'), 'ideas')).toEqual({ problem: 'Claude refused this request.' });
  expect(toIdeasAnswer(answer({ ideas }, 'max_tokens'), 'ideas')).toHaveProperty('problem');
  expect(toIdeasAnswer({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"ideas":' }] } as Parameters<typeof toIdeasAnswer>[0], 'ideas')).toHaveProperty('problem');

  const recipe = { found: true, title: 'Lemon chicken', group: 'dinner', servings: '4', ingredients: [{ group: null, line: '6 chicken thighs', amount: '6', name: 'chicken thighs', check: false }], steps: [{ text: 'Roast 35 minutes.', minutes: 35, check: false }] };
  // A group that is not in the list goes to Other. A recipe from Claude has no link and no marks.
  expect(toIdeasAnswer(answer(recipe), 'write')).toEqual({ written: { ...written, group: 'other' } });
  expect(toIdeasAnswer(answer({ ...recipe, group: 'mains' }), 'change')).toEqual({ written });
  expect(toIdeasAnswer(answer({ ...recipe, found: false }), 'write')).toEqual({ problem: 'Claude wrote no recipe for this request. Ask for a kind of meal or food.' });
  expect(toIdeasAnswer(answer({ ...recipe, steps: [] }), 'write')).toHaveProperty('problem');
});

test('readings and ideas share 20 calls a day', () => expect(DAILY_LIMIT).toBe(20));

test('the memory keeps 20 requests that a person typed, the last one first', () => {
  expect(isPreset(' quick weeknight dinner ')).toBe(true);
  expect(isPreset('A soup for a cold day')).toBe(false);
  expect(promptId('  A soup, for a COLD day! ')).toBe('a-soup-for-a-cold-day');
  expect(promptId('!!!')).toBe('request');
  const prompts = Array.from({ length: 22 }, (_, n) => ({ id: `p${n}`, text: `Request ${n}`, usedAt: n }));
  expect(askedBefore(prompts).map((p) => p.id).slice(0, 2)).toEqual(['p21', 'p20']);
  expect(askedBefore(prompts)).toHaveLength(20);
  // A new request makes 23: the three oldest go. The same request again removes only what is over.
  expect(tooMany(prompts, 'new')).toEqual(['p2', 'p1', 'p0']);
  expect(tooMany(prompts, 'p0')).toEqual(['p2', 'p1']);
  expect(tooMany(prompts.slice(0, 5), 'new')).toEqual([]);
  expect([timeText(null), timeText(25), timeText(60), timeText(95)]).toEqual(['', '25 min', '1 h', '1 h 35 min']);
});

test('the starter set has 20 dishes with different names, each in a group, and each passes the check of the function', () => {
  expect(STARTERS).toHaveLength(20);
  expect(new Set(STARTERS.map((s) => s.name.toLowerCase())).size).toBe(20);
  for (const { name, group, line } of STARTERS) {
    expect(RECIPE_GROUPS.map(([id]) => id)).toContain(group);
    const checked = checkIdeas({ job: 'write', day, ask: 'A family recipe', have: '', idea: { name, line, minutes: null } }, NOW);
    expect(checked).toMatchObject({ idea: { name, line } });
  }
});
