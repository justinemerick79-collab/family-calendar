---
name: code-health
description: Keep the family calendar code small, clear and fast. Removes dead and repeated code, simplifies, and makes sure code notes explain why, in Simplified Technical English (ASD-STE100 based). Use after code is written and before QA, when the user says "refactor", "clean up", "simplify", "bloated", "too slow", "optimize", "performance" or "are the comments good", when QA prints that a sweep is due, and at the end of each phase.
---

# Code health

The goal is code that the next person understands on the first read, with nothing extra to load or maintain.
**Fewer lines is not the goal.** Do not make code dense to make it short.

Read `CLAUDE.md` ("How it fits together") and `.claude/writing-standard.md` ("Code notes") first.

## Rules that are never optional

1. **Behavior stays the same.** The tests pass before and after, and you do not change them in the same step.
2. If no test covers the code that you want to change, write that test first.
3. A clean-up does not share a commit with a feature or a bug fix.
4. Make small, safe changes yourself. **Ask first** when a change moves files, changes data in Firestore, adds or replaces a package, or changes how parts talk to each other.
5. Do not add a layer, option or helper for a future need. Add it when two real uses exist.
6. Measure before you call something slow. Give the number before and after.

## Mode 1: the changed files (each change)

1. List the changed files: `git diff HEAD --stat`.
2. Run the built-in `/simplify` skill on them.
3. Then check what it does not know about this app:

| Look for | In this app |
|---|---|
| A second way to do one thing | Dates only through `src/dates.ts`. Colors only through `colorOf`. Dialogs only through `Sheet`. Lists only through `useList` |
| Logic in the wrong place | Google's format belongs in `functions/src/google.ts`. The screens talk only to `backend.ts` |
| State that can be calculated | Calculate it during the render. Do not copy it with `useEffect` |
| Work left running | Each timer, listener and Firestore watch has a clean-up. The wall runs for months without a reload |
| A style with no use | Search `src/styles.css` for the class. `knip` does not check styles |
| A number used twice | Make one variable, or write a note that joins the two places |

4. **Check the notes** in the changed files:
   - Is each surprise, limit and trade-off explained? Is each note still true?
   - Does a note repeat the code? Delete it.
   - Does it follow the writing standard: active voice, simple tense, 25 words maximum?
5. Go to `/qa`.

## Mode 2: the full sweep (each phase, or after 10 commits)

QA prints a reminder when a sweep is due. Read all of `src/`, `functions/src/` and `tests/`.

1. **Unused:** `npx knip`, then unused styles, then packages that a few lines of code can replace.
2. **Repeated:** the same logic or markup in three places. Two places can stay.
3. **Too big:** a file above 250 lines, or a component with more than one job. Propose a split only if each part gets a clear name.
4. **Notes and documents:** all notes, and `CLAUDE.md` against the real code. Correct what is out of date.
5. **Speed and cost.** Measure, do not guess:

| What | How | Look again if |
|---|---|---|
| Download size | `npm run qa` prints it | It grew, or one library is most of it |
| Google calls | Count the calls in `src/useEvents.ts` for one open wall in one hour | The number grows with screens or lists |
| Firestore reads | Count the open watches and the documents that each one reads | A list has no limit, or a watch opens twice |
| Function time | `firebase functions:log` (read only) | Usual time is above two seconds |
| Slow screens | The browser performance tool, with 200 events in one month in the demo | A tap needs more than 100 ms |
| Memory on the wall | Browser memory after one hour of the demo in wall mode | It only grows |

6. **Do the safe work.** Put the rest in `../family-calendar-product/backlog.md` as an idea, with the measured benefit.
7. **Set the new baseline** in `baseline.json`: the real size, a true reason, and `sweptAt` as the current commit (`git rev-parse HEAD`).

## Stop when

- The next change is a matter of taste.
- A change makes the code shorter but harder to read.
- You cannot say what gets better for the family or for the next change.

## Report

```
Removed: <what, and the number of lines or KB>
Simplified: <what, and why it is clearer>
Notes: <added, corrected, deleted>
Measured: <before and after, or "not measured">
For you to decide: <larger changes, or "none">
```

If the code is already good, say so and change nothing.
