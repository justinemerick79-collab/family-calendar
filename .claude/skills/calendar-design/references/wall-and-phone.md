# Wall and phone

**The wall values are provisional.** The owner has no wall screen yet. Check each value on the real screen, then delete this line.

## Wall: 34 inch, 3440 x 1440, landscape, dim and glossy

One pixel is about 0.23 mm (110 pixels in one inch).

| Distance | A person must read | Smallest text |
|---|---|---|
| 3 m, across the kitchen | Clock, today's date, titles of today's events | 32 px (about 7 mm); the clock much more |
| 1.5 m, walking past | Month lines, list items, buttons | 24 px (about 5.5 mm) |
| 0.6 m, touching | Forms, settings, details | 24 px |

- **Reach.** The screen is about 80 cm wide. A person stands on one side and does not reach across. Put an action near the thing that it changes.
  Most-used actions stay between the middle and the top right. Nothing important sits in the bottom corners.
- **Children** may touch it. A tap by mistake must be easy to go back from. Delete always asks.
- **Fingers:** targets of 76 px or more, with 8 px or more between them. No target at the outer 12 px: the frame is in the way.
- **Keyboard:** the built-in keyboard takes the lower 500 px, at the left of a form panel. The full form and Save stay visible. In a list it has the full width, and the field stays above it.
- **Reflections:** the glass is glossy. Large dark areas act as a mirror by day, so light is the day theme. Avoid thin, light lines and pale gray words.
- **Night:** no large white areas. The dark theme has no pure white fill, and the wall must not light up the room.
- **Always on:** the same bright shape in the same place for months can mark some screens. Prefer calm, large areas. Check the panel type when the owner buys it.
- **Months without a reload:** each timer and listener has a clean-up.
- **Nobody is signed out.** Never show a private detail on the wall that a guest must not read. Ask the owner when a feature adds one.

## Phone: 375 px is the smallest width

- One column. The bottom bar has the sections. No sideways scroll of the page. Only the names of the people scroll in their own box, when there are many.
- The thumb reaches the lower half. Text in fields is 16 px or more, or an iPhone zooms the page.
- Use the phone's own keyboard and date picker.
- Keep space for the home bar: `env(safe-area-inset-bottom)`.
- Long words wrap in cards and are cut only in the month.

## Themes (owner, 2026-12-22)

- Light by day, dark at night. **Light / Dark / Auto** is on the touchscreen, one or two taps from the calendar.
- Auto is the default. The build spec decides the times of the change and where the choice is saved.
- A change of theme does not move or resize anything.
- Look at each screen in both themes, and one time at night in a dark room.

## Access

- WCAG 2.2 AA. The browser tests run axe on each screen. axe does not judge the look or the reading distance.
- Each icon button has an `aria-label`. Each field has a visible label.
- The page works at 200% text size on a phone.
- Color is never the only sign.
