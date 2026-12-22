# Tokens

The values are in `src/styles.css`: `:root` is light and `:root[data-theme='dark']` is dark. That file is the only source.
Change both looks together. Never write a color in JSX.

## Roles

| Token | Use for | Do not use for |
|---|---|---|
| `--bg` | The sheet behind everything | |
| `--rail` | The navigation | Anything else |
| `--person-1` to `--person-8` | Person badges, always round with a white letter | Same in both looks |
| `--panel` | Sidebar, sheets, keyboard | |
| `--cell`, `--outside`, `--today` | A day, a day of another month, today | Other highlights |
| `--raised` | A button that is not pressed | Cards |
| `--field`, `--edge` | A field, and the border of a field or box (3:1 or more) | Decoration |
| `--line` | A quiet divider. It has low contrast, so it never carries meaning | The border of a control |
| `--text`, `--quiet` | Words; support words | |
| `--accent`, `--on-accent` | The main action and today | Events, status |
| `--pick`, `--on-pick` | The pressed or chosen state | |
| `--danger`, `--on-danger`, `--warning` | Delete; the banner | |
| `--note` | A note | |

The owner declined an early "Soft tints" because its dots were too weak. The fills are soft now, but the dots stay strong: do not soften them.

A person's chores use three tints of their badge color, made in `.chore-group` with `color-mix`. No other place mixes its own tints, except a past event.

## Category colors

An event saves one of Google's 11 color IDs. **Do not change what is saved.** Only the shade that this app shows is ours.
So an event looks a little softer here than in Google Calendar, but it stays the same color name.

| Google ID | 11 | 4 | 6 | 5 | 2 | 10 | 7 | 9 | 1 | 3 | 8 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Name | Red | Pink | Orange | Yellow | Light green | Green | Light blue | Blue | Lavender | Purple | Gray |
| OKLCH hue | 22 | 5 | 58 | 92 | 168 | 145 | 232 | 266 | 288 | 322 | none |

- Each color has three shades: `--cat-N` (fill), `--cat-N-ink` (words on the fill) and `--cat-N-dot` (a small shape, stronger).
  `colorOf` in `src/categories.ts` gives them. OKLCH lightness and chroma: light fill .885 .075, words .29 .06, dot .6 .17;
  dark fill .41 .075, words .95 .025, dot .76 .12. Words on a fill have 7:1 or more.
- A test checks that each dot has 3:1 contrast in both looks.
- All fills in one theme have the same lightness, so no category looks more important than another one.
- An event with no category uses the gray with a slight blue tint.
- Pairs that are close: Red and Pink, Green and Light green, Blue and Lavender. Do not make both of a pair a default category.
- Color is never the only sign. The category name shows when the event opens.

## Type

Sizes use `rem`. One `rem` is 28 px on the wall, 18 px on a laptop and 17 px on a phone.

| Role | Size | Weight |
|---|---|---|
| Clock (wall) | 5.6 | 650 |
| Month or week title | 2.1 (phone 1.6) | 700 |
| Date in the sidebar | 1.5 | 400 |
| Event on a card, list item | 1.12 | 650, with the time at 500 |
| Body, buttons, forms | 1 | 600 for buttons |
| Event line in a month | 0.88 | 600 |
| Smallest text | 0.85. On the wall never below 24 px, on a phone never below 13 px | |

- One font family, Figtree, in `src/assets/`. `index.html` names the file, so `sw.js` keeps it. Do not use a font service: the wall must work with no connection, and a font service would see each visit.
- Times and the clock use `font-variant-numeric: tabular-nums`.

## Space, shape and motion

- **Space:** steps of 4 px. Related things are close. Groups are two times as far apart. Use `--gap`.
- **Radius:** buttons are fully round, a field 14 px, an event card 16 px, a chore 20 px, a person's column 24 px, a sheet 28 px. A month line is 0.65rem. Days have lines and no radius.
- **Shadow:** none on the page. One soft shadow under a sheet in the light theme only.
- **Motion:** 120 to 180 ms, only as an answer to a touch.

## Themes

- Light and dark use the same token names. A component never asks which theme is on.
- The theme sits on `<html data-theme="light|dark">`, and `color-scheme` is set with it.
- Dark is not the light theme turned around. Fills get less bright, and large areas stay calm for a dark room.
