---
name: calendar-design
description: Design, build or review any screen of the family calendar app, for the 34 inch wall touchscreen and for phones, in light and dark. Use for each change to JSX or CSS in src/, a new screen or control, a color, font or spacing choice, a redesign, an empty, loading or error state, a screenshot review, or when someone says a screen looks bad, generic, "AI generated", cluttered, too small or hard to read. Holds the look, the color tokens, the calendar patterns (month, week, day, repeats, full days) and the wall and phone rules.
---

# Calendar design

A family looks at this many times a day, most often for two seconds, from across the kitchen.
**The design is good when a person gets the answer before they touch the screen.**

The structure started from the owner's `pwhl-ui-design` skill. Ideas about generic design came from Anthropic's
`frontend-design` and from `unslop` by Damir Sokolovsky (CC BY 4.0). The rules here are written for this app.

## Read the file that you need

| File | Read it when |
|---|---|
| `references/direction.md` | A new screen, a redesign, or a "looks generic" comment. It has the character of the app and the signs to refuse |
| `references/tokens.md` | You choose a color, size, space, radius, shadow or motion |
| `references/calendar-patterns.md` | You build or change a month, week, day, event, form, repeat or list |
| `references/wall-and-phone.md` | Always for layout. Sizes, reach, reading distance, themes, offline |

Read `CLAUDE.md` too. Its layout decisions (the regions and their widths, high contrast) are the owner's. Do not change them without asking.

## Process

1. **Name the job.** "On this screen a person wants to ___." Then name the one thing that they must see first.
2. **Name the place.** Wall, phone or both? From three meters, or in the hand?
3. **Look for the pattern** in `calendar-patterns.md` and in `src/`. Use it again. Do not make a second kind of event, dialog or list line.
4. **Sketch two layouts** in plain text, with real family content. Pick one and say why.
5. **Compare it with the generic answer.** Ask: "Would I make the same screen for any other app?" If yes, change it.
6. **Build all states:** loading, empty, one item, many items, long words, error, offline, light, dark.
7. **Look at real screenshots** at `/?demo&wall` (3440 x 1440) and `/?demo` (375 x 667), in light and dark. Judge the picture, not the code.
8. **Remove one thing.** Then go to `/code-health` and `/qa`.

For a large change, show the owner a screenshot of the layout before you finish the details.

## Rules that are never optional

1. **Today and what comes next win.** Nothing on the screen is louder than them.
2. **The words of the event are the content.** Color helps a person find a kind of event. It never replaces the words.
3. **Color has one meaning in each place.** The color of an event says whose it is (`src/eventColor.ts`), and those tints are for events only. The accent is for the main action, and coral is only for today.
4. **Contrast of 4.5:1 or more** for all text, and 3:1 for dots, borders of controls and icons, in both themes. Measure it:
   `node .claude/skills/calendar-design/scripts/contrast.mjs '#1f1f1f' '#ffffff'`
5. **Touch targets:** 76 px or more on the wall, 44 px or more on phones. In a month, the full day is the target.
6. **Every action works with one tap.** No action needs hover, a long press, a double tap or a drag. A swipe is only a second way.
7. **Nothing moves under a finger.** Actions sit at the top of a sheet, so the wall keyboard does not move them.
8. **Use tokens only.** A color or size that is not in `tokens.md` is a decision, not a detail.
9. **Both themes, always.** A screen that was seen in one theme is not finished.
10. **Words follow** `.claude/writing-standard.md`. No taglines, no paragraph that explains a screen, no sentence that says how to use a control (help goes behind "?", `src/Help.tsx`), no emoji as an icon.
11. **Respect** `prefers-reduced-motion`. Motion only answers a touch. Nothing moves by itself on the wall.

## Definition of done

```
[ ] The job and the first thing to see are named
[ ] Screenshots: wall and phone, light and dark
[ ] Loading, empty, many, long words, error and offline seen
[ ] Contrast measured; dots and icons 3:1 or more
[ ] Targets: 76 px wall, 44 px phone. No hover, long press or drag needed
[ ] Only tokens used; no second version of an existing pattern
[ ] Not generic: checked against the list in direction.md
```

## When you are not sure

Use the closest existing pattern and write the question in the report. Do not add a token or a pattern in silence.
