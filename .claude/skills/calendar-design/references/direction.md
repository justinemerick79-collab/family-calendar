# Direction

## The choice (owner, 2026-12-25): "Close to Skylight"

The owner asked for a look as close as possible to Skylight Calendar, and approved the proposal. This replaces "Calm sheet".
The research and the proposal are in the private repo: `research/skylight-visual-teardown.md` and `design/2026-12-25-style-proposal.md`.

**We take structure, proportions, color roles and tints.** We draw our own icons and write our own words. Never copy their logo, pictures,
brand names or text. Where their contrast is too weak for a dim, glossy screen, ours is stronger.

One white sheet with thin gray lines. The events are almost the only color on it. A serif says where you are and whose it is: titles, dates,
the clock, names. Figtree says what to do. One coral circle marks today. At night the sheet is a warm dark gray.

| Pattern | Why it works |
|---|---|
| Rail with an icon above a word; the chosen place joins the page | A person finds each place without reading a menu |
| Chosen is a thin dark outline, not a dark fill | The events stay the strongest thing on the page |
| Lines between days, not boxes | Fewer shapes, so the events stand out |
| Title first, then the time range | "What" is the first question |
| Past days and events are quiet | The eye goes to what is next |
| One hue in several strengths for each person | A child finds their own column, and the screen stays calm |
| A field is one calm box with its name inside | Fewer lines in a form |

**The owner kept these on purpose:** event color is the category, "+ Add" is in the top bar, Save is at the top of a form, people are letters
and not photos, and no small labels in capital letters.

**Order of the work.** All three steps were built 2026-12-25: the look, the dialogs, and the week in two rows of four boxes.

## The brief (owner, 2026-12-22)

- Clean, modern and elegant. It can do a lot, but it feels simple.
- Soft colors. Light by day, dark at night, with a Light / Dark / Auto control on the touchscreen.
- It must not look "AI generated".

## The world of this app

A kitchen wall: a paper calendar, magnets, a marker, a school schedule under a clip, light that changes through the day.
Take the shape, order and calm from that world. **Do not draw it.** No fake paper, wood, pins or handwriting.

What only this app has: the family's own words, in five to eleven colors that they named, around one clear "today".
That is the decoration. The controls and the lines stay quiet.

**The season (owner, 2026-12-25)** is the one exception. The rail, the title bar and the clock get the colors of the month or the holiday, with our own
drawings: flat fills, one dark outline, no gradient, no glow, no emoji. The days, events, badges and buttons never change. Nothing moves.

## Signs of generic design

Refuse these. Each one is a default that appears in any product.

| Sign | Do this |
|---|---|
| Purple or blue gradient, glow, glass, blur | Flat color from the tokens |
| Near-black with one bright accent (the first look of this app) | A calm dark gray, with the events as the color |
| Cream background, large serif slogans, clay on everything | A white sheet. The serif only for places, dates and names; coral only for today |
| Each thing in the same rounded card with the same soft shadow | A card only for something that a person can open. Space and alignment do the rest |
| A colored bar on the left edge of each card | The full, flat fill |
| Small labels in capital letters with wide spacing above titles | No label, or sentence case |
| Emoji or sparkles as icons | One icon set with one line weight, or a word |
| "A · B · C" lines of small gray facts | The one fact that matters |
| Large number, small label, three in a row | The sentence that a person would say |
| Fade and slide on load, or a pulse on something "live" | No motion until a person touches |
| "Welcome back!" or "Your day at a glance" | The date, the time and the events |
| Every corner with the same radius | Smaller radius for smaller things |

Being different is not the goal either. A calendar must still look like a calendar at the first look.

## Five questions for a review

1. From three meters, what do I see first? Is it today?
2. If I remove the colors, does the screen still work?
3. If I cover the top bar, do I still know which app this is?
4. Which part looks like it came from a kit?
5. What can I remove?
