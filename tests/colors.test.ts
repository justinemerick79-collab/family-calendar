import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { RECIPE_GROUPS } from '../functions/src/types';
import { COLORS } from '../src/categories';
import { FAMILY_TINT, TINTS } from '../src/eventColor';
import { daysFrom } from '../src/dates';
import { seasonOf } from '../src/seasons';

const css = readFileSync('src/styles.css', 'utf8');
type Color = number[];
const rgb = (hex: string): Color => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix = (a: Color, share: number, b: Color) => a.map((v, i) => v * share + b[i]! * (1 - share));
const light = (color: Color) => color.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
function contrast(a: Color, b: Color) {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}
const LOOKS = [['light', ':root {'], ['dark', ":root[data-theme='dark'] {"]] as const;
/** The value of a color in one look. */
const tokens = (start: string) => (name: string) => rgb(new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(css.slice(css.indexOf(start)))![1]!);
/** How much of a color is in a mix, read from the styles, so that a change there is measured here. */
const shareOf = (pattern: RegExp) => Number(pattern.exec(css)![1]) / 100;

test('words on an event have a contrast of 4.5:1 or more, also when it is over', () => {
  const weak: string[] = [];
  // The page color lies over an event that is over.
  const over = 1 - shareOf(/\.chip:is\(\.past, \.out\) \{ --over: color-mix\(in srgb, var\(--cell\) (\d+)%, transparent\)/);
  for (const [look, start] of LOOKS) {
    const token = tokens(start);
    for (const id of [...Object.keys(COLORS), 'none']) {
      const fill = token(`cat-${id}`);
      // An event has the tint of a person and one color for its words. The other shades are for a category.
      const word = contrast(token([...TINTS, FAMILY_TINT].includes(id) ? 'text' : `cat-${id}-word`), fill);
      const quiet = contrast(token('quiet'), mix(fill, over, token('cell')));
      if (word < 6) weak.push(`${look} ${id}: ${word.toFixed(2)}`);
      if (quiet < 4.5) weak.push(`${look} ${id}, over: ${quiet.toFixed(2)}`);
    }
  }
  expect(weak).toEqual([]);
});

test('controls and the clock have a contrast of 4.5:1 or more', () => {
  const weak: string[] = [];
  const chosen = shareOf(/\nbutton\[aria-pressed='true'\] \{ background: color-mix\(in srgb, var\(--accent\) (\d+)%/);
  for (const [look, start] of LOOKS) {
    const token = tokens(start);
    const pairs: [string, Color, Color][] = [
      ['main action', token('on-accent'), token('accent')], ['today', token('on-mark'), token('mark')], ['clock', [1, 1, 1], token('clock')],
      ['chosen', token('accent'), mix(token('accent'), chosen, token('panel'))],
      ...['bg', 'panel', 'raised', 'star-card'].flatMap((back) => ['text', 'quiet'].map((words): [string, Color, Color] => [`${words} on ${back}`, token(words), token(back)])),
    ];
    for (const [name, a, b] of pairs) if (contrast(a, b) < 4.5) weak.push(`${look} ${name}: ${contrast(a, b).toFixed(2)}`);
    // The gold of a star is too light by itself in the light look: its edge has the darker gold.
    // The saved part of the bar against the part that is still empty.
    if (contrast(token('star'), token('star-empty')) < 3) weak.push(`${look} bar: ${contrast(token('star'), token('star-empty')).toFixed(2)}`);
    if (contrast(token('star'), token('star-card')) < 3) weak.push(`${look} edge of a star: ${contrast(token('star'), token('star-card')).toFixed(2)}`);
  }
  expect(weak).toEqual([]);
});

test('the mark of a recipe group has a contrast of 4.5:1 or more on its own tint', () => {
  const weak: string[] = [];
  const share = shareOf(/\.food-mark \{[^}]*color-mix\(in srgb, var\(--food, var\(--quiet\)\) (\d+)%/);
  for (const [look, start] of LOOKS) {
    const token = tokens(start);
    for (const [group] of RECIPE_GROUPS) {
      const found = contrast(token(`food-${group}`), mix(token(`food-${group}`), share, token('panel')));
      if (found < 4.5) weak.push(`${look} ${group}: ${found.toFixed(2)}`);
    }
  }
  expect(weak).toEqual([]);
});

test('a recipe is readable on its tints: the ingredients, a finished step, the next step and a timer', () => {
  const weak: string[] = [];
  const card = shareOf(/\.ingredients \{[^}]*color-mix\(in srgb, var\(--fresh\) (\d+)%/);
  const done = shareOf(/\.steps \.check\[aria-checked='true'\] \.box \{[^}]*color-mix\(in srgb, var\(--fresh\) (\d+)%/);
  const next = shareOf(/\.steps \.next \.check \{ background: color-mix\(in srgb, var\(--accent\) (\d+)%/);
  const timer = shareOf(/\.step-start \{ background: color-mix\(in srgb, var\(--timer\) (\d+)%/);
  for (const [look, start] of LOOKS) {
    const token = tokens(start);
    const on = (color: string, share: number) => mix(token(color), share, token('panel'));
    const pairs: [string, Color, Color, number][] = [
      ['amount', token('fresh'), on('fresh', card), 4.5], ['ingredient', token('text'), on('fresh', card), 4.5], ['ingredient that is ready', token('quiet'), on('fresh', card), 4.5],
      ['tick of an ingredient', token('panel'), token('fresh'), 3], ['check of a step', token('fresh'), on('fresh', done), 3],
      ['next step', token('text'), on('accent', next), 4.5], ['timer of a step', token('text'), on('timer', timer), 4.5],
    ];
    for (const [name, a, b, least] of pairs) if (contrast(a, b) < least) weak.push(`${look} ${name}: ${contrast(a, b).toFixed(2)}`);
  }
  expect(weak).toEqual([]);
});

test('words on the page have a contrast of 4.5:1 or more in each season, light and dark', () => {
  const seasons = new Set(daysFrom('2027-01-01', 365).map(seasonOf));
  expect(seasons.size).toBe(20);
  const weak: string[] = [];
  const mixes = { light: /--bg: color-mix\(in srgb, var\(--day\) (\d+)%, (#[0-9a-f]{6})\)/, dark: /--bg: color-mix\(in srgb, var\(--night\) (\d+)%, (#[0-9a-f]{6})\)/ };
  for (const [look, start] of LOOKS) {
    const token = tokens(start);
    const [, share, other] = mixes[look].exec(css)!;
    for (const season of seasons) {
      const colors = new RegExp(`data-season='${season}'\\] { --day: (#[0-9a-f]{6}); --night: (#[0-9a-f]{6});`).exec(css);
      expect(colors, `${season} has colors`).not.toBeNull();
      const own = rgb(colors![look === 'light' ? 1 : 2]!);
      const page = mix(own, Number(share) / 100, rgb(other!));
      for (const words of ['text', 'quiet']) for (const [place, back] of [['rail', own], ['page', page]] as const) {
        const ratio = contrast(token(words), back);
        if (ratio < 4.5) weak.push(`${season} ${look}: ${words} on ${place} ${ratio.toFixed(2)}`);
      }
    }
  }
  expect(weak).toEqual([]);
});
