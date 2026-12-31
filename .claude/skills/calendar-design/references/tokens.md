# Tokens

The values are in `src/styles.css`: `:root` is light and `:root[data-theme='dark']` is dark. That file is the only source.
Change both looks together. Never write a color in JSX.

## Roles

| Token | Use for | Do not use for |
|---|---|---|
| `--bg` | The page behind the cards. A season tints it | |
| `--rail` | The full color of the season | Large areas |
| `--clock` | The card with the clock, with white words | Anything else |
| `--card-shadow` | The edge of a white card or box on the page | Events, things in a card |
| `--ink`, `--orange` to `--white` | The seasonal drawings | Words, events, controls |
| `--person-1` to `--person-8` | Person badges, always round with a white letter. On an event the circle is white and the letter has the color | |
| `--panel` | Cards, boxes of buttons, sheets, keyboard | |
| `--cell` | A day | |
| `--mark`, `--on-mark` | Today, and nothing else: a circle, or its word. Text in this color needs a white sheet behind it | Errors, buttons, events |
| `--raised` | A button that is not pressed, and a field | Cards |
| `--edge` | The border of a check box (3:1 or more) | Decoration, fields |
| `--line` | A quiet divider. It has low contrast, so it never carries meaning | The border of a control |
| `--text`, `--quiet` | Words; support words | |
| `--accent`, `--on-accent` | The main action | Today, events, status |
| `--pick` | The fill of a finished check | |
| `--on-pick` | The tick on that fill, and the words of the Undo bar | |
| `--danger`, `--on-danger`, `--warning` | Delete; the banner | |
| `--note` | A note | |

A chosen button has 13% of `--accent` and words in `--accent`. The owner declined an early "Soft tints" because its dots were too weak: do not soften the dots.

A person's chores use three tints of their badge color, made in `.chore-group` with `color-mix`. No other place mixes its own tints, except a past event.

## Event colors

Since 2026-12-30 the color of an event is the tint of its person: `TINTS` in `src/eventColor.ts` gives one of the shades below to each of the 8 person colors.
Several people give one band each, at 115 degrees. The words are `--text` on each tint. Nobody chosen uses `--cat-none`. Categories are hidden (`SHOW_CATEGORIES`).

An event saves one of Google's 11 color IDs. **Do not change what is saved.** Only the shade that this app shows is ours.
So an event looks a little softer here than in Google Calendar, but it stays the same color name.

| Google ID | 11 | 4 | 6 | 5 | 2 | 10 | 7 | 9 | 1 | 3 | 8 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Name | Red | Pink | Orange | Yellow | Light green | Green | Light blue | Blue | Lavender | Purple | Gray |

- Each color has three shades: `--cat-N` (fill), `--cat-N-word` (its words) and `--cat-N-dot` (a small shape, stronger). `colorOf` in `src/categories.ts` gives them.
- The owner chose "bright tint" (2026-12-29) over full color with white words. Words on a fill are 6:1 or more. A past event has 42% of its fill and
  `--quiet` words, 4.5:1 or more. Never use `opacity` for quiet words: it puts them above other layers.
- **Check the fills on the real wall:** if they wash out, make each fill one step stronger.
- `tests/colors.test.ts` measures the words in both looks, and `look.spec.ts` the dots (3:1).
- An event for the whole family uses the gray with a slight blue tint.
- Pairs that are close: Red and Pink, Green and Light green, Blue and Lavender. Do not make both of a pair a default category.
- Color is never the only sign. The badge of each person is on the event, and the names show when it opens.

## Type

Sizes use `rem`. One `rem` is 28 px on the wall, 18 px on a laptop and 17 px on a phone.

| Role | Size | Weight |
|---|---|---|
| Clock (wall) | 4.1 | 700 |
| Temperature now (wall) | 2.6 (small screens 1.7) | 500 |
| Page title | 2.1 (laptop 1.6, phone 1.5) | 700 |
| Title of a sheet | 1.6 | 700 |
| Title of a card, day in the week | 1.35 (laptop smaller) | 700 |
| Date in the clock card | 1.25 | 700 |
| Event on a card, list item | 1.12 | 650, with the time at 500 |
| Body, buttons, forms | 1 | 600 for buttons |
| Event in a month | 1, with the time at 0.88 | 600, with the time at 500 |
| Smallest text | 0.85. On the wall never below 24 px, on a phone never below 13 px | |

- One font, Figtree, in `src/assets/`. `index.html` names the file, so `sw.js` keeps it. Do not use a font service: the wall must work with no connection, and a font service would see each visit.
- Titles have a letter spacing of -0.015em.
- Times and the clock use `font-variant-numeric: tabular-nums`.

## Space, shape and motion

- **Space:** steps of `--u` (8 px wall, 5 laptop, 4 phone). `--gap` (24, 14, 12) is around and between cards. Never write another number of pixels.
- **Corners:** three only. `--round` for a control or an event, `--round-group` for a group in a card, `--round-card` for a card or a sheet. Fully round: badges, checks and today.
- **Boxes of buttons:** `--bar` high, with `--inside` around the buttons. An `::after` gives each button the full `--touch`.
- **Buttons in a form or a list:** `--control` high, with `--space` between them. An `::after` gives each one the full `--touch`, so a smaller space makes two targets overlap.
- **Settings:** each subject is a `.setting` card. Its button "+ Add" stands at the right of the title (`.setting-head`), never under the entries.
- **Yes or no:** `.toggle` is one line with a switch and the word. The line has no fill of its own when it is on.
- **Field:** `label.field` is the box, with the name inside at the top. It gets an outline in the accent color while a person types.
- **Shadow:** `--card-shadow` under a card on the page, and one soft shadow under a sheet. Nothing in a card has a shadow.
- **Motion:** 120 to 180 ms, only as an answer to a touch.

## Themes

- Light and dark use the same token names. A component never asks which theme is on.
- The theme sits on `<html data-theme="light|dark">`, and `color-scheme` is set with it.
- Dark is not the light theme turned around. Fills get less bright, and large areas stay calm for a dark room.
