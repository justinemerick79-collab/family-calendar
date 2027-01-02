# Writing standard (based on ASD-STE100)

Use this standard for specs, code notes, `CLAUDE.md`, commit messages and the words in the app.
It uses the main sentence rules of ASD-STE100 Simplified Technical English. It does not use the official dictionary, so do not call a text "STE certified".

## Sentences

1. An instruction has 20 words maximum. A description has 25 words maximum.
2. Give one instruction in each sentence. Use the command form: "Run the tests."
3. Use the active voice and name the actor: "The function reads the list."
4. Use the simple present, simple past or simple future.
5. Put the condition first: "If the save fails, keep the form open."
6. Use one word for one thing. The words are in the table below.
7. Keep articles and "that". Do not write in telegraph style.
8. Do not use more than three nouns in a row.
9. Put a warning before the step that it applies to. Give the command first, then the risk.
10. Keep doubt when the facts are not certain: "may", "usually", "Not verified".

## Project words

| Use | For | Do not use |
|---|---|---|
| event | One entry on the calendar | appointment, entry, item |
| series | A repeating event, all dates | recurrence, chain |
| occurrence (code), "just this one" (app) | One date of a series | instance |
| category | The named color of an event | tag, label, type |
| list | Groceries, tasks or notes | module, widget |
| item | One line in a list | entry |
| task | A routine or a chore, on the screen | to-do, activity |
| routine, step | Steps in order for a part of the day, and one of them | checklist |
| wall | The touchscreen on the wall | kiosk, display, device |
| phone | A phone of the family | mobile |
| sheet | A dialog | modal, popup |
| sidebar | The right region on the wall | panel, rail |

## Code notes

- A note explains **why**, or a rule that the code cannot show. It never repeats the code.
- Good reasons for a note: a Google or browser behavior that surprises, an order that matters, a limit and its cause, a decision and its trade-off.
- Put the note above the line that it explains. Use one or two sentences.
- Give each exported function a one-line `/** … */` when its name does not say everything.
- Delete a note that is wrong. A wrong note is worse than no note.
- Do not leave old code in notes, and do not write `TODO` with no backlog ID.

| Not good | Good |
|---|---|
| `// Loop over the events` | (no note) |
| `// Fix for the date bug` | `// Google stores the day after the last day, so subtract one.` |

## Words in the app

- **No sentence says how to use a control** (owner, 2027-01-01): not "Tap a row to open it" and not "Tick the dishes". The control must show it. What a person can want to know more about goes behind a "?" (`src/Help.tsx`). Empty lists, "You are offline", a wait, a result, an error and a warning before a change stay on the screen.

- A button is a verb of one to three words: Save, Add task, Delete whole series.
- An error says what happened and what to do, in 12 words or fewer when possible.
- Use sentence case. Do not use capital letters for a full label.
- Do not explain a screen with a paragraph. Make the screen clear.
