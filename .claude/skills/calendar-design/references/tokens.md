# Tokens

The values are in `src/styles.css`: `:root` is light and `:root[data-theme='dark']` is dark. That file is the only source.
Change both looks together. Never write a color in JSX.

## Roles

| Token | Use for | Do not use for |
|---|---|---|
| `--bg` | The sheet behind everything | |
| `--rail` | The navigation | Anything else |
| `--band` | The title bar and the clock in a seasonal look. It is made from `--rail` | The days, sheets |
| `--ink`, `--orange` to `--white` | The seasonal drawings | Words, events, controls |
| `--person-1` to `--person-8` | Person badges, always round with a white letter | Same in both looks |
| `--panel` | Sidebar, sheets, keyboard | |
| `--cell` | A day | |
| `--mark`, `--on-mark` | Today, and nothing else: a circle, or its word. Text in this color needs a white sheet behind it | Errors, buttons, events |
| `--raised` | A button that is not pressed, and a field | Cards |
| `--edge` | The border of a check box (3:1 or more) | Decoration, fields |
| `--line` | A quiet divider. It has low contrast, so it never carries meaning | The border of a control |
| `--text`, `--quiet` | Words; support words | |
| `--accent`, `--on-accent` | The main action | Today, events, status |
| `--pick` | The outline of a chosen button, and the fill of a finished check | |
| `--on-pick` | The tick on that fill, and the words of the Undo bar | |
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

- Each color has two shades: `--cat-N` (fill) and `--cat-N-dot` (a small shape, stronger). `colorOf` in `src/categories.ts` gives them.
- Words on a fill are `--text`, 7:1 or more. The time and place are the same color at 76%, 5:1 or more. A past event has 55% of its fill
  and `--quiet` words, 5:1 or more. These hold in both looks.
- The light fills are pale on purpose. **Check them on the real wall:** if they wash out, make each fill one step stronger.
- A test checks that each dot has 3:1 contrast in both looks.
- An event with no category uses the gray with a slight blue tint.
- Pairs that are close: Red and Pink, Green and Light green, Blue and Lavender. Do not make both of a pair a default category.
- Color is never the only sign. The category name shows when the event opens.

## Type

Sizes use `rem`. One `rem` is 28 px on the wall, 18 px on a laptop and 17 px on a phone.

| Role | Family | Size | Weight |
|---|---|---|---|
| Clock (wall) | Serif | 4.8 | 400 |
| Temperature now (wall) | Figtree | 2.6 (small screens 1.7) | 500 |
| Page title | Serif | 2.35 (phone 2.1) | 400 |
| Title of a sheet or part | Serif | 2 | 400 |
| Date in the sidebar, day in the week, person's name | Serif | 1.65 (laptop smaller) | 400 |
| Group title in a sheet | Serif | 1.6 | 400 |
| Names of the days above a month | Serif | 1.35 | 400 |
| Event on a card, list item | Figtree | 1.12 | 650, with the time at 500 |
| Body, buttons, forms | Figtree | 1 | 600 for buttons |
| Event in a month | Figtree | 1, with the time at 0.88 | 600, with the time at 500 |
| Smallest text | Figtree | 0.85. On the wall never below 24 px, on a phone never below 13 px | |

- **The serif** (`--serif`, Source Serif 4) says where you are and whose it is. It has one weight. Never use it bold, for an action, for a
  number that a person counts, or for the words of an event.
- Both fonts are in `src/assets/`. `index.html` names the files, so `sw.js` keeps them. Do not use a font service: the wall must work with no connection, and a font service would see each visit.
- Times and the clock use `font-variant-numeric: tabular-nums`.

## Space, shape and motion

- **Space:** steps of 4 px. Related things are close. Groups are two times as far apart. Use `--gap`.
- **Radius:** larger for larger things. Fully round: buttons, chore rows. Event in a month 0.5rem, field 0.6rem, event card 1rem, a person's column 1.7rem, a sheet 2.3rem. Days have lines, and the rail has square places.
- **Field:** `label.field` is the box, with the name inside at the top. It gets a dark outline while a person types.
- **Shadow:** none on the page. One soft shadow under a sheet in the light theme only.
- **Motion:** 120 to 180 ms, only as an answer to a touch.

## Themes

- Light and dark use the same token names. A component never asks which theme is on.
- The theme sits on `<html data-theme="light|dark">`, and `color-scheme` is set with it.
- Dark is not the light theme turned around. Fills get less bright, and large areas stay calm for a dark room.
