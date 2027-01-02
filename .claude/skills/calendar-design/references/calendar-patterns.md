# Calendar patterns

The parts are in `src/`. Change the part, and do not make a second one.

## Which view answers which question

| Question | View | The rule |
|---|---|---|
| What is next? | Sidebar "Today" | Always visible on the wall. Finished events leave |
| How does this week look? | Week | Times and places are readable. Two rows of four boxes on the wall, one column on phones |
| Which day is free? | Month | An empty day is empty. Do not fill it with hints |
| What is on that day? | Day sheet | All events of the day in time order, and "+ Add" for that day |

## Dialogs (`Sheet.tsx`)

The shape tells a person what a dialog is for. Choose by the job, and do not make a fourth kind.

| The person wants to | `kind` | Wall and laptop | Phone |
|---|---|---|---|
| Look, or choose from a few things | `card` | Next to the tapped thing, no dim layer. A tap outside closes it | Up from the bottom, dim behind |
| Add or change | `panel` | At the right, full height, dim behind. Only Close and Save close it | The full page |
| Lose something for good | `ask` | In the center: what is lost, one red button, one gray button. A tap outside means no | Same |

- Things that have an Undo bar, or that can come back, do not ask.
- The button that leads to a delete has red words (`.lose`). Only the button that deletes is red.
- A card does not cover the clock and today's events, unless the calendar has no room for it. This can occur on a laptop.
- An event that opens from a day's card stays at the same side of that day.
- A panel on top of a panel is a next page. Close goes back one page.
- On the wall, the panel covers the sidebar and nothing of the calendar. The keyboard opens at its left. The clock comes back when the panel closes (owner, 2026-12-25).

## Month (`MonthView.tsx`)

- The full day is one target and opens the day sheet. A line opens its event.
- **The title is first and complete** (owner, 2026-12-25). An event uses up to three lines: two for its title, and one for its short time ("4:30p").
  All events of a day get the same number of lines, as many as fit. On a full day each has one line.
- Show as many events as fit, then **"+3 more"**. Never cut a line in half and never scroll inside a day.
- `heightOf` in `MonthView.tsx` has the height of an event. If you change `.chip.compact`, change it too.
- If the time has no room, it goes away completely. Never show half of a time.
- **An event of several days is one bar.** It says its name on its first day and again in a new week. If the bar moves to another line, it says its name there.
  Bars are always one line, and above the other events.
- The number is at the top right, under the name of its day. Today is a coral circle. Past days have quiet numbers.
- A phone shows dots, four maximum. The dots need 3:1 contrast.
- Days of other months are quiet but readable.

## Week (`WeekView.tsx`)

- **Two rows of four boxes,** so that a title has room. The first box is today (owner, 2026-12-25). The eighth box shows the dates of the next seven days and goes there. Phones do not have it.
- Each box has the day, the number of events, then the cards. An empty day stays empty: that is an answer.
- A tap on the date opens the day. **A tap on an empty place adds an event on that day.** With no connection it opens the day, because events cannot change.
- The time and the place share one line. About four cards fit in a box on the wall. A longer day ends in "+3 more", which opens the day. No card is cut.
- Cards in time order, not a grid of hours. A family has few events, and an hour grid is mostly empty. The day view has the hours.
- Two events at the same time stand one after the other. If a clash matters, say it in words.

## Day (`DayView.tsx`)

- **It answers "who is free at four?".** "Family" is the first column, then each person in the order of Settings. The names stay in sight.
- An event is in the column of each of its people. In the column of one person it has no badge. Phones have one column, with badges.
- An hour is about 96 px on the wall, so half a day shows with no scroll. An event of less than 30 minutes has the height of 30.
- Events at the same time share the width. All-day events, and events of 24 hours or more, are above the hours.
- **The line for now** is coral, and has the time at its left. It never goes through the words of an event.
- Today opens with the current hour one third from the top. Another day opens at its first event, or at 7 AM.
- A tap on an empty place adds an event at that hour, for that person. With no connection it does nothing.

## Holidays (`Holiday.tsx`)

- The name belongs to the date, so it stands with the date: next to the number in a month, under it in a week, above the names in a day.
- It is plain words, with no color and no box, because it is not an event. A long name ends with "…"; the day card has it in full.
- A month on a phone has no room. There the name is on the day card.

## Events (`EventChip.tsx`)

- A card: title, then the time range and the place on one line. "All day" replaces the time.
- Badges sit at the right.
- **All-day and multi-day events come first** in a day. A month joins them in one bar; the week repeats the card.
- A past event is quiet and still readable. It leaves the sidebar, but not the month or week. In a full day it goes behind "+3 more" first.
- A linked event that nobody goes to is quiet too, with a line through its title. It leaves "Today" and the counts, and is last in a month cell. One button for each person says "Alex is going" or "Alex is not going".

## Now and next

- Say time in family words when it helps: "in 20 min", "now". Update it with the clock that already runs in `FamilyCalendar.tsx`. Do not start a second timer.
- After midnight the calendar follows today by itself, unless a person moved to another month.

## Add and edit (`EventSheet.tsx`)

- A good event needs only a title and a time, so these are first. The form is one column.
- The start time moves the end time with it. The end is never before the start.
- Show the choices as buttons, not as a menu that opens.
- **A repeating event asks one question:** "Just this one" or "Whole series". Ask before the form opens, not after Save.
- Delete asks one time, in the center, and says what goes: "Delete whole series, past and future".
- If a save fails, keep all that the person typed.
- **"Location" suggests places** (`PlaceField.tsx`) under the field, one below the other, with "Google Maps" below them. When the list opens, the field moves up, so that a phone keyboard does not cover it.
  Any typed text is good. In the event, the address is an underlined link on phones and plain text on the wall.
- No event changes with no connection. The button says "Offline", and lists still work.

## Navigation (`FamilyCalendar.tsx`)

- The rail has the places at the top and the tools (Timer, look, Settings) at the bottom. On a phone it is the bottom bar, and the tools are next to "+ Add".
- The order is Calendar, Tasks, Dinner, Groceries, Notes. The sidebar is only for today, with no list (owner, 2026-12-28). Under the events, "3 tasks left today" opens Tasks. Then "Coming up" has three lines at most, plain and with no category fill: a cake for a birthday, a dot for others. On the wall, an event in "Today" is one line: title, badges, time.
  Its place shows after a tap (owner, 2026-12-25). Six events and the dinner fit with no scroll.
- The last button of the title bar closes and opens the sidebar (wall and laptop). It is always in the same bar. While the sidebar is closed, the clock,
  the weather, the star medals and the timers stand next to the title. Today's list and the dinner do not show there. The wall never opens the sidebar by itself.
- A list from the rail takes the place of the calendar. The clock and "Today" stay.
- The wall goes back to the calendar after 3 minutes without a touch, but never while a form or the keyboard is open.

## One person (`PersonPicker` in `People.tsx`)

- A row of names with "Everyone" first. One person at a time. The person's items show with the ones for the whole family or "Anyone".
- It filters events and chores, never groceries, notes or the "Who" choices. "Today" says whose it is.
- Something that was just saved is never hidden: the view goes back to "Everyone".
- The wall goes back to "Everyone" after 3 minutes without a touch.

## Dinner (`DinnerPlan.tsx`)

- One line under "Today", above the events, and at the top of a day's sheet. It shows in each person's view. Month and week have no dinners (owner, 2026-12-22).
- The "Dinner" page has 14 days, today first: two columns of one week, or one column on a phone. A tap on a day opens its dinner, or the form for a new one.
- A dinner has no category color, because it is not an event. The trash can takes it off the day, with an Undo bar. The owner declined "Move" and "Clear" (2026-12-25).
- The form for a new item has "Event / Dinner" at the top. A dinner has only a day, a name or a link, and the saved meals. A tap on a meal fills in the name, and "Save" plans it.

## Timer (`Timer.tsx`)

- The "Timer" button opens the choices as a pop-out in the center. Each running timer is one target under the date and above "Today", or a disc above the bottom bar on a phone. A tap on it opens the pop-out with Pause, "Add 1 minute" and Stop.
- No buttons and no Undo in the sidebar. The owner declined those, and a full page.
- The numbers go clockwise, and the red shrinks back counterclockwise to 0 (owner, 2026-12-22).
- "Time is up" is the only pop-out that opens by itself. It closes after one minute. If two timers end together, they show one after the other.
- Several timers can run (owner, 2026-12-25). Two or more are smaller and share the width. A timer from a recipe has the name of its step.

## Recipe (`RecipeView.tsx`)

- It is in the pop-out of its dinner, with the tabs "Instructions" (always first) and "Ingredients". The owner declined a "Cook" button and a large view (2026-12-25).
- All steps are in one list. The owner declined one step at a time with "Next". The ingredients have no check boxes.
- A tick fades the step and brings the next open one below the tabs. The words of a step have normal weight, so the bold ingredients stand out.
- A step with a time has "Start 20 min timer" below its words. Then its disc and time are in the same place. A tap opens the controls.
- On a phone a panel hides the floating timers, because they would cover its words. They still ring.

## Lists

- Groceries: a circle means "Shopping now", and one tap crosses an item off. It goes to the bottom, with a line through it. Without a run there are no circles: a tap selects, and "Move to", "Delete" and × take the place of the other buttons, and "2 selected" the place of the facts, so no item moves. They stay in sight during scrolling.
- A grocery card has, from the top: the title with a quiet trash icon, one line of facts ("5 items, ends Wed, Jan 20"), one row of two buttons, the field, the items (owner asked for less clutter, 2026-12-30). "Add" is in the field and shows after the first letter.
- Items are lines of one block (`.rows`) with a divider, not a box each. Between all other controls there is `--space`. `crowded` in `tests/e2e/app.ts` measures it.
- "Shopping now" is a blue band at the top edge of the card with the words, "4 of 12" and a bar. These lists come first. On the wall only the items of a column scroll.
- After an add, the field is empty and ready for the next item.
- "Items we need" is always there, before the lists with no run. Each other list has a column on the wall, and one line above it on a phone. A new item goes to "Items we need" with no question.
- A chore is a white row on the tint of its person, with its check at the right. A finished one goes back into the tint. Groceries keep the check at the left.
- Each person has a tinted group with their badge, name and a pill such as "1 of 3" that fills. In the large area the groups stand in one row, never in two. A column is not narrower than its words need. When the row is full it scrolls sideways, with a part of the next column in sight.
- "Tasks" is the word on the screen for routines and chores together. Each person has one column: stars, routines, then chores.
- A routine is a white card in that column, with its steps in order. A step has its drawing at the left and its check at the right, and the next one has an outline. The circle in its title row completes all steps, and stands above their checks. A title row has no other button. The routine for now is open. The others are one line with a count, and never "Overdue". One count is only a fact: no red, no lost streak.
- Order changes with up and down buttons, never only with a drag. A drawing is our own and always has its words next to it.
- Chores are grouped by person, children first. Late ones come first with the word "Overdue"; ones for later in the day come last. A checked chore keeps its place. A finished group folds to one line after 5 seconds. A second tap takes back a check, so only "Skip" and "Remove" have an Undo bar. "Who did it?" is one tap, with no confirm button. Weekly stars for children are approved (private spec 005). Never rank the children.

## Empty, loading and error

| State | Pattern |
|---|---|
| Nothing today | "Nothing planned." A free day is good news, so do not use a sad picture or an "Add your first event" button |
| Loading for the first time | The empty grid with the correct dates. No spinner in the center |
| Refresh | Nothing visible. The old events stay |
| Old data | The banner with the last time. The events stay visible |
| Error | What happened, what to do, and "Try again" |

## Weather
- One quiet button next to the clock (below the date on small screens): sky, temperature, high and low, and the chance of rain or snow from 20%.
- The sky is a line icon in the color of the text. Colors are for events, so there are no yellow suns and no sky pictures.
- A tap opens a card: now, the next 12 hours, the next 7 days. It opens beside the sidebar, never over the clock.
- After one hour without an answer it says from what time it is. After a day it says "No weather".
- The widest clock ("12:44 PM") must stay on one line next to it. A test checks this.
