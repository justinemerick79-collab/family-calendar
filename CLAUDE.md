# CLAUDE.md

Family wall calendar: a web app shown full-screen on a wall touchscreen and used from two phones.
Decisions below were made by the owner (2026-12-21). Do not change one without asking.

## Hardware
- Wall: Raspberry Pi 5, Chromium kiosk mode, 34" ultrawide, 3440x1440 landscape, 10-point touch. The screen is dim and glossy.
- Phones: the owner and their wife.

## Layout
- Rail (132px), calendar (about 2372px), sidebar (840px), with 24px around and between them (owner, 2026-12-29). The widths are `--rail-width` and `--sidebar-width` in `src/styles.css`.
  The rail opens a list in the large area; the clock and today's events stay, except behind an open form panel (owner, 2026-12-25).
  A button in the title bar closes the sidebar. The clock, weather, star medals and timers then stand next to the title (owner, 2026-12-25; medals 2026-12-31). The choice is saved on the device (`src/useSidebar.ts`). Rail added 2026-12-22 with the redesign.
- Big touch targets, text readable across a room, high contrast. Phones collapse to one column.

## Data
- **Google Calendar is the source of truth** for events: one shared family calendar, read and written through the
  Google Calendar API. Never build our own event storage. A temporary on-device copy of the last loaded events,
  for showing during a wifi drop, is allowed (`src/savedEvents.ts`). Linked calendars are shown in the same way, from a copy on the device (owner, 2026-12-28).
- Firebase: Hosting, Auth (Google sign-in, two accounts only), Firestore for everything that is not an event.
- **Calendar access** goes through Cloud Functions running as the app's own service account, which the calendar is
  shared with. No key file: the function uses its runtime identity. Accepted trade-offs: events made in the app
  show the app as creator, and the app cannot send guest invitations.
- **Who may use it:** the Firestore document `config/access` `{ emails: [...] }` (lower case), edited only in the console.
  `firestore.rules#isFamily` and `functions/src/index.ts#requireFamily` both read it. Every function calls
  `requireFamily` first. Never commit the emails. `npm run test:rules` makes `functions/.env.local` with made-up values for the emulator, so a test cannot reach the real calendar.
- Project `family-calendar-23f1b` (Firestore `nam5`), live at https://family-calendar-23f1b.web.app. The function runs as the
  project's built-in `firebase-adminsdk-fbsvc` account (`CALENDAR_SERVICE_ACCOUNT` in `functions/.env`), the one the owner
  supplied. It has wider rights than the `calendar-app` account in SETUP.md; swapping means sharing the calendar with the new one.
- `CALENDAR_ID` in `functions/.env` picks the calendar. It began as a test calendar and is now the family's **real one** (owner, 2026-12-28). Never add, change
  or delete an event in it to test something: use the demo.

## Features decided
- Color per **person** (owner, 2026-12-30): an event has the tint of its person, and one band for each person when there are several, with slanted
  edges. Nobody chosen is the whole family: one neutral color. The badges stay. `src/eventColor.ts` (pure) has the rule. A linked calendar has the color of its people.
- **Categories are hidden, not removed** (owner, 2026-12-30): `SHOW_CATEGORIES` in `src/categories.ts`. The Google color of an event is not shown and a save leaves it alone.
- Repeats: daily, weekly, every 2 weeks, monthly, yearly or a pattern of its own, with an end (owner, 2026-12-27); edit or delete "just this one"
  or the "whole series". Patterns that the form cannot show are displayed but managed in Google Calendar.
- The wall gets a touch keyboard built into the app. Phones use their own.

The week view starts with today, and goes on by seven days (owner, 2026-12-25). The month starts on Sunday.

Assumptions shown to the owner and not corrected: 12-hour times; the wall stays signed in as one
of the two accounts, with no PIN; the sidebar shows a clock and today's
remaining events.

- **Look (2026-12-22):** soft but bright colors. Light by day, dark at night, with a Light / Dark / Auto control on the
  touchscreen. It must not look "AI generated". The owner first picked "Bright stickers", then
  asked for a calmer redesign the same day. On 2026-12-25 the owner chose "Close to Skylight" (serif titles, coral for today, softer
  colors), with our own icons and words. It replaced both. On 2026-12-29 the owner asked for
  a professional polish with vibrant colors, and chose "bright tint" event colors: one sans font, white cards on a tinted page, one spacing system. This is the look now, and is in the design skill.
  It was built in two steps, both on 2026-12-29: the calendar, title bar, sidebar and menu first, then the lists, forms and settings. On the wall, Auto is light from 7 AM and dark
  from 7 PM; other devices follow their own setting.

## How we work
Notes -> `/intake` (spec, owner approves) -> build, with `/calendar-design` for screens -> `/code-health` -> `/qa` -> commit.
`/competitor-teardown` supplies ideas. Text follows `.claude/writing-standard.md`.
- **This repo is public.** Family names, places, routines, requests, specs and research go in the private repo
  `../family-calendar-product`, never here. This includes commit messages, which the QA script does not read.
- **No commit without a QA pass** for the exact staged code. `npm install` turns the git hook on. Stage, run `npm run qa`, then commit
  in a separate step. Never skip the hook. A deploy needs `npm run qa -- --full` on the committed code.

## Phases: stop for the owner to test after each
Order changed 2026-12-21: **the web app first, the wall hardware last.** The Pi and the screen arrived 2026-12-25.
0. Setup: done and tested by the owner, 2026-12-21. (See SETUP.md.)
1. Calendar: month and week views; add, edit and delete events. Built 2026-12-21, approved by the owner 2026-12-28.
2. Sidebar lists, offline use, automatic updates, phone home-screen app. Built 2026-12-21, waiting for the owner's test.
3. Wall hardware: the Pi setup (start at boot, restart after a crash, dark at night) was built 2026-12-25. Still to do:
   check text size, touch, keyboard, wifi drops and several days of running on the real screen.

## Stack and commands
React, Vite, TypeScript (strict) in `src/`; Cloud Functions in TypeScript in `functions/`, region `us-central1`.

```bash
npm run dev                         # local app
npm run build                       # type check and build to dist/
npm test                            # calendar, date, color, dinner, recipe and weather logic. A new test file must be added to this script
npm run test:rules                  # Firestore rules, hosting settings and the functions, in the emulators (needs Java and both builds)
npm run test:e2e                    # browser tests with the demo data, wall and phone (needs Chrome)
npm run qa                          # the checks that the staged files need; --full for all, --level to see the level
npm --prefix functions run build    # type check and compile functions
npm run build && firebase deploy    # deploys hosting, functions and rules; refused without a full QA pass
```

## How it fits together
- `functions/src/index.ts`: one callable, `family`, has all calls but the recipe reader (`calls`: `listEvents`, `listComingUp`, `listHolidays`, `listSchoolDays`, `listLinkedEvents`, `findPlaces`, `getPlace`, `getEvent`, `saveEvent`, `deleteEvent`).
  A function that nobody uses for some minutes stops, and its next start takes 3 seconds or more (measured 2026-12-30). The refresh of the events each minute keeps `family` ready. So a new call goes in `calls`,
  not in a function of its own. `readRecipe` stays alone, so that only it gets the AI key. The old names stay for one release, for a device with the old app. `google.ts` (pure) translates to and
  from Google's format; `types.ts` is shared with the app.
- `src/backend.ts` is everything the screens need from outside: `live.ts` is the real one, `demo.ts` holds made-up events
  in memory. Check screens without signing in at `/?demo` under `npm run dev` (`&wall` = wall mode, `&fail` = saves fail, `&notown` and `&noweather` for the weather, `&noholidays`, `&noplaces`, `&noaddress`, `&linked`, `&nolinked`, `&school`, `&noschool`, `&manylists`, `&coming`, with `&many` for more, `&nocoming`, `&choretime`, `&report`, `&kids` (with `&five` for five children), `&household`, `&rewards`, `&meals`, `&recipes`, and `&routines`).
  The demo is not in the production build.
- Wall mode is a setting on the device (`src/wall.ts`): open the site once with `?wall`, or Settings > Use as the wall screen.
  It turns on the touch keyboard and the large date and time pickers.
- The Pi (`pi/`, put there by `pi/install.sh`): `wall-calendar` keeps Chromium open, `wall-screen` makes the screen dark at night
  after 5 minutes with no touch (owner, 2026-12-25). A touch wakes it, and the calendar does not get that touch. Dark is a black window at brightness 0. **Never
  stop the picture:** 24 seconds later the screen cuts the power of its touch panel, and no touch can wake it. Test a touch after more than a minute of dark.
  `pi/rc.xml` stops the desktop from turning the screen on by itself: only `wall-screen` does. It also makes a touch a real touch (`mouseEmulation="no"`, owner, 2026-12-30):
  Raspberry Pi OS turns a touch into a mouse click, and then a finger cannot scroll. After a wake-up, `wall-screen` gives the touches back 0.4 seconds after the finger lifts (`Touch.down`):
  with a longer wait, the first scrolls did nothing. After a change here, restart the Pi:
  two faults showed only at the start.
- Night hours: Firestore `settings/night`, 10 PM to 6 AM until someone changes it in Settings. The wall page gives them to `wall-screen` on the same
  computer (`src/useNight.ts`, 127.0.0.1:8477), which accepts only our site and keeps them in a file. `src/night.ts` and `pi/wall-screen` have the same rules:
  change both together. Only a page opened with `?wall=pi` sends them: in any other browser this brings up a permission question.
  `wall-calendar` turns that question off (`LocalNetworkAccessChecks`), so its browser must never open another site.
- The time on the screen (`src/useNow.ts`) is new only each minute, because each new time draws the full screen again: each 5 seconds made the wall slow (measured 2026-12-30).
  A part that needs seconds has its own timer: Tasks (`useNow(5000)`), the way back in the day view, the timers, a recipe that is read. A `now` from above can be a minute old: never compare it with seconds.
- The look is a setting on the device (`src/theme.ts`). `index.html` repeats its rules to prevent a white flash: change both together.
  All colors are tokens in `src/styles.css`, and `tests/colors.test.ts` measures their contrast. A component never asks which look is on.
- Google stores all-day end dates as the day after; forms use the last day. Only `src/dates.ts` converts.
- Editing a whole series moves its first date by as many days as the tapped occurrence moved (`toSeriesForm`). The repeat
  rule is sent only when it must change, so patterns the app does not understand are never overwritten.
- In a month cell or a week box that is too full, what is over is the first to go behind "+3 more" (`pastLast`). The week measures its cards for this (`Cards` in `src/WeekView.tsx`).
- The week view loads 14 days and "Today" loads 7, so that there is a copy for the days after midnight if the wifi is out. `fromOtherRanges` in
  `src/savedEvents.ts` puts a range together from other copies. If one day is missing it shows nothing, because an empty day means a free day.
- The day view (owner, 2026-12-25) has the hours, one column for the family and one for each person. `src/dayGrid.ts` (pure) says which column and which
  place. Phones and narrow windows have one column. It loads the full month, so that the next days show at once. On the wall it goes back
  to today and the current hour after 3 minutes with no touch, and follows it.
- Repeat rules: `functions/src/repeat.ts` (pure) reads and writes Google's text, `src/repeat.ts` (pure) has the dates and words, `src/RepeatFields.tsx` the form.
  A rule holds only what the first date does not say: "second Thursday" is `on: 'weekday'`. So the first date must be in the pattern (`fitTo`), or Google counts one
  event too many. `readRepeat` gives 'custom' for all that `writeRepeat` cannot build again. The functions go live before the site.
- New events get their id in the browser, so retrying a save cannot create a duplicate.
- Lists of titles (owner, 2027-01-01): recipes, the choices for a meal, starter dishes, requests for Claude and places are lines of `src/TitleRows.tsx`, never buttons in a row. The sign of a line says what a tap does:
  an arrow opens, a circle picks one, a square ticks several. Short fixed choices (Light / Dark / Auto, the days) stay buttons in a row (`.options`). A recipe group has its own color and drawing (`--food-*`, `src/FoodMark.tsx`), with no other meaning.
- **No sentence says how to use a control** (owner, 2027-01-01). What a person can want to know more about is behind a "?" (`src/Help.tsx`): a card that a tap on it or next to it closes. `.claude/writing-standard.md` says which sentences stay.
- Dialogs (`src/Sheet.tsx`) have three kinds: a card next to the tapped thing to look, a panel at the right to change, a question in the
  center before a delete. Actions sit at the top, and the wall keyboard opens at the left of a panel.
- On the wall a window closes after 5 minutes with no touch (owner, 2026-12-27), because an open window holds back updates (`src/left.ts`). A form with a change stays:
  each new form must call `useUnsaved` with what it holds. A dinner has its own 60 minutes (`stays`). A window also waits while a timer is in the center.
- Groceries (owner, 2026-12-28, second version 2026-12-30): the rules are in `src/grocery.ts` (pure), the data in `src/useGroceries.ts`. An item in `grocery` has the ID of its list; with none, or with a list that is
  gone, it is in "Items we need". So a list that ends needs no change of its open items, and none can get lost. Other lists are in `groceryLists`, with a last day.
- **Items are crossed off only in a run** ("Shopping now", `isShopping`): from the start time of its event, or while an item is crossed off. At all other times a tap selects items, to move or delete them, and there are no circles.
- A list shows an item one time (`isSame`: capitals, spaces and a simple plural). Two phones can still save two: `itemsIn` shows one line, and each change must take the copies along (`withCopies`, `arrive`).
- A grocery run is a normal event in Google Calendar, with nothing hidden in it: the list knows the event, not the other way around. The event is saved first, then the list and its items in one write.
  "Start now" makes the event in this hour, or moves the planned one. It never moves or deletes a run that repeats. Deleting a list with a planned run deletes its event too, after a question.
  A run list ends the day after the run and moves with it. Before that the app asks Google for the event. Any device with a connection ends a list, but not while a person looks at Groceries there.
- A list that ends goes to `groceryArchive`, one document with its items and the ID of the list, so two devices make one. It goes away after a year. A deleted list does not go there. Its items can only be copied.
- Birthdays and "Coming up" (owner, 2026-12-28): a birthday is a yearly all-day event in Google Calendar with its own form (`src/birthdays.ts`, pure). Two hidden fields next to `people`: `remind` (days before, or `all`)
  and `birthday` (the year of birth, or `yes`). A save without them leaves them alone. An edit or a delete is always for all years. February 29 is "the last day of February" (`on: 'last-day'`, yearly).
- `src/coming.ts` (pure) says which lines show. `listComingUp` reads 400 days and picks the events with `remind`; each device keeps a copy for an hour (`src/useComing.ts`). Firestore `plans/{event or series}` has
  the gift ideas, "All set" for one date, and `changedAt`: a save here changes it, so the other devices read again at once. **Never** show gift ideas on the wall: the children read it.
- Each tab has its own connection to Firestore (`src/tabs.ts`): with a shared one, a tab with no connection kept the others on old data. So a second tab of one browser has no copy on the device.
  The Pi takes the copy at once (`forceOwnership`), so it must have one tab only. `tests/tabs.test.ts` has two tabs in the emulator.
- Lists live in Firestore: `grocery`, `chores`, `notes`. Changes made offline are kept on the device and sent later, so never
  wait for a list write to finish before updating the screen. Event changes are disabled offline.
- People live in Firestore `people` and use the list code. An event holds only their IDs, in Google's hidden
  `extendedProperties.shared.people`; none means the whole family. A save without `people` leaves them alone. A removed person is
  only marked, so old events keep the badge. Tested 2026-12-22: the field survives edits in Google Calendar, but "All events" with a
  new time resets a date that had other people.
- One person's view is only a filter in the app (`isFor` and `OnlyContext` in `src/People.tsx`). It is not saved. No people on an item means everyone sees it.
- Timers (`src/Timer.tsx`, the data in `src/timers.ts`) belong to one device and are kept in its local storage. There can be several at once, and
  they hold back automatic updates. A timer for a recipe step has the step in its ID, and shows next to that step too. A running timer sits under the date in the sidebar (a small disc on phones) and has no buttons there. The choices and all controls are in a pop-out in the center.
- Chores: all rules are in `src/chores.ts` (pure). Each finished or skipped date is a record in Firestore `choreLog`, with an ID made
  from chore, person and date, so two devices cannot count it twice. Nothing is reset by a scheduled job. A one-time chore also keeps
  `finishedBy`, because only two weeks of the log are loaded. `readChore` reads chores from before 2026-12-22; editing one rewrites it.
- "Skip today" in "All tasks" is one `choreLog` record for a person and a day (`state: 'off'`). It hides all their tasks until midnight. A chore on days for that date is
  not late afterwards; all others come back.
- Chore time (owner, 2026-12-30): a set time when the family does the chores together. It is a normal event in Google Calendar with the hidden field `list: 'chores'`, for everyone, made with its own
  kind in the form. Only a new event gets the field, and a save never removes it. The chores are **never** in the event: the rules are in `src/choreTime.ts` (pure), the state in `src/useChoreTime.ts`.
  While one is on and a chore is open, the wall shows Tasks after a minute with no touch, and goes back there in place of the calendar (`toTasks` in `src/FamilyCalendar.tsx`). Phones never move.
  In that time all chores of the day are open to mark, with no "Later today". It is the first "line with a list": one line with an icon that opens the list (`has-list`).
- Chores at chore time (owner, 2026-12-31): a chore with `when: 'time'` is due on each day that has a chore time on the calendar, and on no other day. It is **never late**: a missed one
  is gone the next day. `turnFor` gets `isChoreDay` from `useChoreTime`, which knows only the 7 days that Today loads. While a chore time is on, Tasks is the chore board (`.chore-board` in `src/ChoreList.tsx`):
  a column for each person with such a chore or a one-time task of today (`isForChoreTime`), adults too. The counts of a chore time count only the board. The tasks for each day wait under "Also today".
  "+ Add" in a column makes a one-time task for today. On a chore day outside the time, these chores are in the normal list under their own title.
- Week report (owner, 2026-12-31): for the allowance. "Week report" in Tasks shows each child and each chore day from Monday to Sunday, this week or the last one: the two weeks of `choreLog` that are loaded.
  `src/report.ts` (pure) has the rules, `src/WeekReport.tsx` the window. Nothing is saved for it: it is made new from the chores, the marks and the chore times, which it reads from the calendar for that week (`useEvents`).
  So a deleted chore, or a chore time that was removed from the calendar, is gone from the report. A chore counts only if it was marked on its chore day. A skipped chore or day is not missed.
  A parent corrects a day that is over with "Mark as done" (not on the wall; that is not a lock): the normal record of that chore and day with `corrected: true`. It gives the stars of the chore, and **no** bonus. The demo has `&report`.
- Rewards to save for (owner, 2026-12-31): Firestore `rewards` is one list for the family, each with a price in stars. In the code it is a `Prize`; a `Reward` is one that was paid. `settings/stars.saving` has the prize that each child
  saves for, and one for the household. The medal of a child then has a ring around the badge: the dark part is the balance, the lighter part the stars of this week. **Only the balance makes it "Ready"**, and only a parent gives it ("Give reward" on a phone):
  that is a normal paid reward in `starBook` with the ID of the prize, and the pick ends. A pick spends nothing, so a child may pick on the wall; the family's pick is a parent's. A removed prize is only marked.
  `savingOf` and `barOf` in `src/stars.ts` (pure) have the rules. A save of `saving` names only its own picks (`merge`), so a device with an older app does not remove them. The demo has `&rewards`.
- On the screen, "tasks" are routines and chores together (owner, 2026-12-27). In the code the list is still `chores`.
- **Routines are hidden, not removed** (owner, 2026-12-31): `SHOW_ROUTINES` in `src/routines.ts`. The screens get their routines through `shownRoutines`, which gives none. The data stays, and the stars that a routine gave stay.
  The demo shows them with `&routines`, so their tests still run. The notes on routines below say how they work when they are on.
- Routines: all rules are in `src/routines.ts` (pure), the data in Firestore `routines`. A routine is steps in order, for one part of the day, and is **never overdue**.
  Each person and day has one record in `choreLog` with `state: 'routine'`: the checked steps, the steps it needs, and its stars, which count only when all are done.
  `saveSteps` changes single checks, so two devices can each add one. A finished routine keeps its record when a parent changes the steps; the others get the new steps.
  The parents mark the steps, not the children (owner, 2026-12-27), so the circle next to the name of a routine checks all that is open. Its Undo opens only that. No timer, and no window with one step.
  A routine is changed in "All tasks". In the large area all people stand in one row, which scrolls sideways only when it is full (owner, 2026-12-27).
- A step gets a drawing from its words (`src/pictures.ts`), or its first letter. The drawings are our own (`src/StepPicture.tsx`), with the colors of `.art`.
- Stars: all sums are in `src/stars.ts` (pure), counted from `choreLog` and never saved as a total of its own making. A check saves its stars, so changing a
  chore later changes nothing earned. An extra and a bonus are `choreLog` records too. The wall hides the parent's buttons; that is not a lock.
- The star balance (owner, 2026-12-31): the stars of a week go into a balance on Monday, and it never resets. The app loads only two weeks of `choreLog`, so Firestore `starBook` has one total
  for each child and finished week (`week_{child}_{Monday}`), and the rewards that were paid ("Spend stars"). `src/useStarBook.ts` closes a week on any device with a connection: last week follows each correction
  until the next Monday, and an older week with no total is read one time. The balance is the totals less the rewards (`balanceOf`); the stars of this week are **never** in it.
  `settings/stars` says who spends: each child, or the household. A family reward saves what each child paid (`parts`, in proportion), so the setting can change at any time and the household balance is the sum of the children.
  The weekly reward is gone from the screens: of `goals`, only `paused` is used, and the old numbers stay in the data. On the screen the balance is "Saved". The demo has `&household`.
- Star bonuses (owner, 2026-12-31): `settings/stars` has two numbers for each child. `bonusChanges` in `src/stars.ts` (pure) says which bonus records to save and to remove: one for all chores of a chore
  time (`allDone_{child}_{day}`), one for all daily tasks of a week (`weekBonus_{child}_{Monday}`). Tasks (`src/ChoreList.tsx`) does it on the device that marks, and only when the events of today are known:
  with no events, no day is a chore day. A bonus follows the checks on its day or in its week, and then stays. Extra stars have a number (1 to 10). The demo has more children with `&kids`.
- Star cards (owner, 2026-12-31): the stars are made for the children to look at, so gold is loud and only for stars. `src/StarsCard.tsx` shows a medal for each child under "Today", and a small one next to the title
  while the sidebar is closed (second version, owner, 2027-01-01: the cards scrolled sideways and cut their words). A medal has the ring, a star for each task of the child today (`tasksOf` in `src/tasks.ts`, the count of "3 tasks left today" without "Anyone"), and two short lines. A tap on a card opens the stars of that child in Tasks. **A medal never cuts a word and the sidebar never scrolls sideways:** all words are from a short fixed list (`medalText`) and wrap, and the names of the child and the reward are only in the star window.
  A medal follows its own width in steps (container queries in `src/styles.css`). Its sizes are never a part of that width (`cqw`): a height that follows the width is measured wrong. A row has 5 medals at most.
  "Coming up" gives up lines for them (`useRoom` in `src/ComingUp.tsx`), and "2 more" stands next to its title. `src/starFlight.ts` lets a star fly from the tapped check to the next empty star of today on the child's medal (or to the number in Tasks), and gives a burst for a bonus:
  only on the device that marks, under one second, and not with "reduce motion". Nothing moves by itself on the wall. A gold star on gold has its edge in `--star`: the fill alone has too little contrast.
- Meals (owner, 2027-01-01): on the screen a planned meal is a "meal" and a saved dish is a "recipe". In the code they are still `Dinner` and `Meal`, as in the data. A meal has a kind: breakfast, lunch, dinner or other,
  one of each for a day. A dinner is `dinners/{day}` with no `kind`, as before; the others are `dinners/{day}_{kind}` (`toDinner`). Words of your own ("Pizza take out") are saved on the day only, with no `mealId`, and never become a recipe;
  the form offers the last 8 again (`recentNames`). "Today" has a line only for a planned meal.
- The recipe bank (owner, 2027-01-01): "Recipes" on the Meals screen (`src/RecipeBank.tsx`, rules in `src/recipes.ts`, pure). It lists only real recipes: a `Meal` with a link, a recipe or a reading that waits (`inBank`). A name with none is hidden, **never deleted**.
  A recipe has a group (`RECIPE_GROUPS` in `functions/src/types.ts`): the reader gives it, and a group that a parent chose stays. From 12 recipes there is a search of names and ingredients. "+ Add recipe" is a link (its only field), pasted text, or typed by hand with no AI (`fromLines`).
  A tap on a recipe shows its ingredients and steps on one page (`RecipeView`). The wall reads, cooks and plans from the bank, and adds or changes nothing.
  A failed reading says why (`NOT_OPENED`, `STOPPED` and `whyFailed` in `functions/src/recipe.ts`), from the kind of failure only. The next step is always pasted text.
- Ideas from Claude (owner, 2027-01-01): "Generate ideas" in the recipe bank and in the form of a new meal, not on the wall (`src/Ideas.tsx`; `src/prompts.ts`, pure, has the ready-made requests). A request gives 4 ideas, a tap on an idea gives a full recipe, and "Change it" writes it again.
  Each of these is one paid call, so only a tap starts one, and **nothing is saved before "Save recipe"**: the answer lives in the open window. It is a second job of `readRecipe` (a request with `job`), so that still only one function has the AI key.
  `functions/src/ideas.ts` (pure) builds the request. To Claude go **only** the request, "What we have at home", the change and the recipe to change: never a name, the calendar, the town or another recipe. Claude opens no page for it.
  Firestore `recipePrompts` keeps the last 20 requests that a person typed, with an ID from the words. A saved recipe has `made: 'new'` on its `Meal` ("Generated. Not cooked yet") until "We cooked it". The demo has a made-up Claude (`&lowlimit` = two calls left).
  "Starter recipes" (`src/Starters.tsx`) is the same `write` job for the ticked dishes of `STARTERS`, one call each, one after the other. Here the tick and "Add" are the save: each answer is saved at once, and a failure stops the rest, which stay ticked.
- **The name "Claude" is only in a "?" text** (owner, 2027-01-01): buttons, titles, waiting lines and errors say "Generate ideas", "Writing…" or "the AI service". The "?" says who gets the words.
- The form of a new meal (`DinnerFields` in `src/DinnerPlan.tsx`; second version, owner, 2027-01-01) has one field for a recipe, a name or a link. With no letters it shows "Lately" (`lately` in `src/dinners.ts`: 6 meals at most), with letters 6 recipes at most, found by name and ingredient, and a count of the others.
  **It never lists all recipes:** there can be hundreds. A tap on a row makes it a card with "×" in place of the field and the list, so a wrong tap has a way back in sight. "Save" plans it; letters with no tap are a name.
  One line at the top says the meal and the day and opens to change them. From the Meals screen the form has no "Event / Meal / Birthday / Chore time" row.
- Dinners: the rules are in `src/dinners.ts` (pure), the data and changes in `src/useDinners.ts`. A new meal is made in the form for a new event, with "Event / Meal / Birthday" at the top (owner, 2026-12-28). `meals` are the saved ones; a removed meal is only marked, so its dinners keep the name. A dinner is not an
  event and is never in Google Calendar. The wall never opens a recipe link, because its browser has no way back.
- Recipes: `readRecipe` in `functions/src/index.ts` sends the link or the pasted text to Claude Opus (owner's choice, 2026-12-22), and nothing else.
  Each reading costs money (about 6 to 15 cents), so only a tap starts one, 20 a day at most together with the ideas (`recipeUse/{day}`), with no automatic second try.
  Taps that start one: "Get recipe", "Save" on a meal with a new or unread link, and "Add" for a dinner that is a link (owner's choice, 2026-12-24).
  The request, the reading of the answer and the comparison with the page are in `functions/src/recipe.ts` (pure). Many large recipe sites refuse AI
  readers: the answer is pasted text, never a way around the block. The key is `ANTHROPIC_API_KEY` in Google's secret store, typed in by the owner.
- The function saves a recipe as `recipes/{meal}` by itself (`checkedAt: 0`, "Not checked" while cooking). If a line has a mark, or there is a recipe
  already, it waits in `recipeDrafts/{meal}` until a parent saves it (`needsCheck`). Only a saved recipe can be cooked. The wall only cooks.
- A meal from a link gets a name from the link, then from the reader. `autoName` on the meal allows this; a name that a person typed always stays.
- The recipe is one page everywhere (`src/RecipeView.tsx`; owner, 2027-01-01, before that a planned meal had two tabs): the ingredients in a green card, then the steps as a numbered path. There is no "Cook" button and no large view (owner, 2026-12-25).
  It is one list with all steps, not one step at a time. **A tick is never needed:** with none, every step looks the same. After a tick, a finished step fades, the first open one has a frame, and the page scrolls to the next open step.
  An ingredient has a tick too ("on the counter"). All ticks are in `src/cooking.ts`, on this device, for 4 hours. Two columns do not fit a panel at the size that a person reads from the stove (tried 2027-01-01).
  A step says "Time is up" until a person clears it. `src/ingredients.ts` (pure, no AI) finds the ingredient words, which are bold.
- While a dinner is open, the wall waits 60 minutes before it goes back, and automatic updates wait.
  Tests use the made-up reader in `demo.ts`, so QA never costs money.
- Weather: it comes from Open-Meteo.com (owner's choice, 2026-12-25), with no key and no function: each device asks it directly. All rules are in
  `src/forecast.ts` (pure): it checks the answer, and old weather never looks new. The town is in Firestore `settings/weather`, rounded to about 1 km. It is **never**
  in this repo: tests use Springfield. The credits "Weather by Open-Meteo.com" and "Places by GeoNames" must stay.
- Places (owner, 2026-12-28): `findPlaces` asks Google's Places API for up to five US places near the weather town, and `getPlace` asks the Geocoding API for the
  address. Only that address is saved, in the normal `location` of the event: Google's terms do not let an app keep the names and addresses of the search. The words
  that a person typed stay in front if they are the full name. The function uses its own account, with no key, and never logs the text. A limit of 320 a day for each
  service, set in the Google console, keeps it free. The words "Google Maps" must stay under the list (`.google`), and the notice in Settings. No map from another maker
  may be near these places. On a phone the location is a link to Google Maps; the wall has no link. The rules are in `functions/src/places.ts` and `src/places.ts` (pure).
- US holidays (owner, 2026-12-25): the function `listHolidays` reads Google's public holiday file, and never the family calendar. `functions/src/holidays.ts` (pure)
  reads the file. Each device keeps a copy for a day (`src/useHolidays.ts`), and its own choice: All, Public only or None. A failure says nothing on the screen.
  A holiday is not an event: it has no color, is not counted, and cannot be opened.
- School days (owner, 2026-12-28): the rules are in `src/schools.ts` (pure), the data in Firestore `schools`. A day by hand is stronger than the calendar link, and
  the link is stronger than the early day of each week. Only the title of a date is read. A title that is not clear shows nothing until a parent answers in Settings.
  A label is like a holiday: not an event. `listSchoolDays` takes the ID of a school, never a link, and reads only public https addresses (`functions/src/calendarFile.ts`).
  A link that a parent is trying waits in `newLink` for a moment. `changeSchool` saves each answer and each day by itself. **Never** put the name or the link of a school in this repo.
- "School days" on a routine or chore is Monday to Friday together, with no field of its own (owner, 2026-12-28). `hasSchool` then asks the school of each child. A person with no
  school has Monday to Friday, and a title with no answer is a school day. What was started or done on a day stays when that day becomes a day off (`isOnDay` in `src/chores.ts`).
  No calendar says when summer is, so a parent sets `summer` for each school. Without it the tasks show.
- Linked calendars (owner, 2026-12-28), such as the games of a team: `calendars` in Firestore has the link, the people and the color. `listLinkedEvents` takes an ID, never a link,
  and `functions/src/linkedCalendar.ts` (pure) reads the file with the package `node-ical`. The events are **never** saved in Google Calendar or Firestore: each device keeps a copy
  for an hour (`src/useLinked.ts`; `src/useCopies.ts` is shared with the schools). Nobody can change them. A link can be private: never put one in this repo, a log or an error.
- Everyone goes to a linked event until a person says no; there is no "Not decided" (owner, 2026-12-28). `notGoing/{calendar}_{event}` has one field for each person, with the time that the event had. The rules are in
  `src/linked.ts` (pure): with nobody going, an event is faded with a line through it, is not in "Today", and is not counted. The key of an event comes from its ID in the file, so the answer
  stays when it moves. A calendar with new IDs at each reading (`byTime`) uses the title and time. For one that is empty, this is null, and the function checks it at the first event.
- `node-ical` takes UTC for a time with no zone and for a zone name that it does not know. `readLinkedCalendar` gives both the right zone first, and adds the extra dates (RDATE), which it does not read: keep its tests when you update the package.
- The look of the season (owner, 2026-12-25): `src/seasons.ts` (pure) says which look a day has, from the date only. `src/Season.tsx` has our own drawings, and
  `src/styles.css` two colors for each look: by day and by night. Only the page around the cards changes. The drawings are only in the free space of the rail
  (owner, 2026-12-29), so they never move a button. Phones have only the color. On or Off is a choice of each device (`src/useSeason.ts`).
- The sidebar is only for today (owner, 2026-12-28): no lists and no tabs. One line, "3 tasks left today" (`src/tasks.ts`, pure), opens Tasks. It counts what Tasks shows. "Coming up" stands under it, with three lines at most. On the wall an event there is one line, without its place.
- The week for chores and stars starts on **Monday**. The month starts on Sunday, and the week view with today.
- A missing file in `/assets/` must be an error, not the page, and nothing is stored for a year: for some seconds after a deploy, a
  server can have the new page without its files. `tests/hosting.test.ts` checks this.
- `public/sw.js` lets the app open with no connection (network first, saved copy as the fallback). `useAutoUpdate` reloads when a
  new version is published, only after a minute without touches and with no dialog open. The preview pane cannot load service
  workers; test them in a real Chrome.
