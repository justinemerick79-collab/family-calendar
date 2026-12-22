# Calendar patterns

The parts are in `src/`. Change the part, and do not make a second one.

## Which view answers which question

| Question | View | The rule |
|---|---|---|
| What is next? | Sidebar "Today" | Always visible on the wall. Finished events leave |
| How does this week look? | Week | Times and places are readable. Days are in columns on the wall and stacked on phones |
| Which day is free? | Month | An empty day is empty. Do not fill it with hints |
| What is on that day? | Day sheet | All events of the day in time order, and "+ Add" for that day |

## Month (`MonthView.tsx`)

- The full day is one target and opens the day sheet. A line opens its event.
- Show as many lines as fit, then **"+3 more"**. Never cut a line in half and never scroll inside a day.
- `useChipsThatFit` calculates the number from the line height. If you change `.chip.compact`, change that function too.
- One line has the time, then the title. The title is cut with "…". Full words are one tap away.
- A phone shows dots, four maximum. The dots need 3:1 contrast.
- Days of other months are quiet but readable.

## Week (`WeekView.tsx`)

- Cards in time order, not a grid of hours. A family has few events, and an hour grid is mostly empty.
- Think again about an hour grid only if the family asks "who is free at four?". Then make it a new view with a spec.
- Two events at the same time stand one after the other. If a clash matters, say it in words.

## Events (`EventChip.tsx`)

- Order: time, title, place. "All day" replaces the time.
- **All-day and multi-day events come first** in a day. Today each day repeats the title. One bar across the days is better in a month, but it needs a spec: it changes how lines fit.
- A past event of today can become quiet. It does not disappear from the month.
- A person's name is part of the title until the family asks for people as a feature.

## Now and next

- Say time in family words when it helps: "in 20 min", "now". Update it with the clock that already runs in `FamilyCalendar.tsx`. Do not start a second timer.
- After midnight the calendar follows today by itself, unless a person moved to another month.

## Add and edit (`EventSheet.tsx`)

- The title gets the focus first. A good event needs only a title and a time.
- The start time moves the end time with it. The end is never before the start.
- Show the choices as buttons, not as a menu that opens.
- **A repeating event asks one question:** "Just this one" or "Whole series". Ask before the form opens, not after Save.
- Delete asks one time, in the same place, and says what goes: "Delete whole series, past and future".
- If a save fails, keep all that the person typed.
- No event changes with no connection. The button says "Offline", and lists still work.

## Lists

- One tap checks an item. A checked item goes to the bottom, with a line through it. "Clear checked" removes it.
- After an add, the field is empty and ready for the next item.
- Chores are grouped by person, children first. Late ones come first with the word "Overdue"; ones for later in the day come last. A checked chore keeps its place. A finished group folds to one line after 5 seconds. A second tap takes back a check, so only "Skip" and "Remove" have an Undo bar. "Who did it?" is one tap, with no confirm button. Weekly stars for children are approved (private spec 005). Never rank the children.

## Empty, loading and error

| State | Pattern |
|---|---|
| Nothing today | "Nothing planned." A free day is good news, so do not use a sad picture or an "Add your first event" button |
| Loading for the first time | The empty grid with the correct dates. No spinner in the center |
| Refresh | Nothing visible. The old events stay |
| Old data | The banner with the last time. The events stay visible |
| Error | What happened, what to do, and "Try again" |
