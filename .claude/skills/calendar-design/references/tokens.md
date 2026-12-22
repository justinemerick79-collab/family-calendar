# Tokens

**Status: draft.** The app still uses the old dark look in `src/styles.css`. These values enter the code only after the owner picks a direction.
All values go in `:root` in `src/styles.css`, and the event shades in `src/categories.ts`. Never write a color in JSX.

## Candidates (shown to the owner 2026-12-22)

| Role | A. Bright stickers, light / dark | B. Soft tints, light / dark | C. Color dots, light / dark |
|---|---|---|---|
| Font | Figtree | Atkinson Hyperlegible Next | Bricolage Grotesque |
| `--bg` | `#eaf2fb` / `#161d2c` | `#f7f8f6` / `#17201d` | `#ffffff` / `#1f1830` |
| `--panel` (sidebar) | `#ffffff` / `#1e273a` | `#eaf0ea` / `#1d2925` | `#ffe7dc` / `#33233a` |
| `--cell` | `#ffffff` / `#1e273a` | `#ffffff` / `#1b2622` | as `--bg` |
| `--raised` (buttons) | `#dbe7f5` / `#2f3b54` | `#e1e8e1` / `#2c3b35` | `#f1eef6` / `#352b4a` |
| `--line` | `#d3dfed` / `#323f58` | `#d6dfd6` / `#31413a` | `#ded8ea` / `#43385a` |
| `--text` | `#17233a` / `#eef3fb` | `#1f2b26` / `#ecf2ee` | `#2a1f3d` / `#f6f1fb` |
| `--quiet` | `#51617b` / `#a9b6cc` | `#56645d` / `#a8b8b0` | `#655a78` / `#b9adcb` |
| `--accent` | `#1f5fd6` / `#8fb8ff` | `#22594a` / `#a9dcc6` | `#c4361f` / `#ff9d85` |
| `--today` | `#fff6cf` / `#33405c` | `#e4f3ea` / `#263a32` | `#ffe7dc` / `#46303f` |
| Event | Bright fill, dark words | Pale fill, dark words of the same hue | Dot, normal words |
| Event fill, OKLCH L and C | .82 .13 / .76 .12 | .915 .062 / .37 .075 | .66 .19 / .76 .15 |
| Event words, OKLCH L and C | .27 .06 / .22 .05 | .36 .11 / .93 .05 | `--text` |
| Grid | Separate rounded days | Thin lines | Line above each week only |

All text pairs in this table measured 4.5:1 or more on 2026-12-22.
**Known problem in B:** the pale fills are too weak for the small dots in the phone month. Dots need their own, stronger shade.

## Category colors

An event saves one of Google's 11 color IDs. **Do not change what is saved.** Only the shade that this app shows is ours.
So an event looks a little softer here than in Google Calendar, but it stays the same color name.

| Google ID | 11 | 4 | 6 | 5 | 2 | 10 | 7 | 9 | 1 | 3 | 8 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Name | Red | Pink | Orange | Yellow | Light green | Green | Light blue | Blue | Lavender | Purple | Gray |
| OKLCH hue | 22 | 5 | 58 | 92 | 168 | 145 | 232 | 266 | 288 | 322 | none |

- All shades in one theme have the same lightness, so no category looks more important than another one.
- An event with no category uses the gray with a slight blue tint.
- Pairs that are close: Red and Pink, Green and Light green, Blue and Lavender. Do not make both of a pair a default category.
- Color is never the only sign. The category name shows when the event opens.

## Type

Sizes use `rem`. One `rem` is 28 px on the wall, 18 px on a laptop and 17 px on a phone.

| Role | Size | Weight |
|---|---|---|
| Clock (wall) | 5.6 | 700 |
| Month or week title | 2.1 (phone 1.6) | 700 |
| Date in the sidebar | 1.5 | 400 |
| Event on a card, list item | 1.15 | 600 |
| Body, buttons, forms | 1 | 600 for buttons |
| Event line in a month | 0.88 | 600 |
| Smallest text | 0.85. On the wall never below 24 px, on a phone never below 13 px | |

- One font family. Host the font file with the app: the wall must work with no connection, and a font service would see each visit.
- Times and the clock use `font-variant-numeric: tabular-nums`.

## Space, shape and motion

- **Space:** steps of 4 px. Related things are close. Groups are two times as far apart. Use `--gap`.
- **Radius:** month line 6 px, button and field 12 px, day 14 px, sheet 22 px. A direction can change the set, but smaller things keep a smaller radius.
- **Shadow:** none on the page. One soft shadow under a sheet in the light theme only.
- **Motion:** 120 to 180 ms, only as an answer to a touch.

## Themes

- Light and dark use the same token names. A component never asks which theme is on.
- The theme sits on `<html data-theme="light|dark">`, and `color-scheme` is set with it.
- Dark is not the light theme turned around. Fills get less bright, and large areas stay calm for a dark room.
