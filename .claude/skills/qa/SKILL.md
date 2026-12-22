---
name: qa
description: Check the family calendar app before a commit, push or deploy, and decide how much testing a change needs. Use before every git commit in this repo, when the user says "commit", "push", "deploy", "ship it", "test this", "is it ready" or "run QA", when a commit is refused with "QA STOPPED", when a test fails, and when a bug is fixed. Runs the checks in a loop until they pass, adds the tests that are missing, and says what only the owner can test.
---

# Quality assurance

A git hook refuses a commit that has no QA pass for the exact staged code. The script `scripts/qa.mjs` gives the pass.
The script knows which files changed. **You must judge what the change can break.** Do both parts.

## Steps

1. **Read the diff.** Say in one sentence what a person can now do, or what is now different.
2. **Clean first.** If the change has code, use `/code-health` on the changed files. A clean-up after QA cancels the pass.
3. **Look for missing tests.** Use the table "When to add a test". Write the missing tests before you run the checks.
4. **Stage, then run.** The script stops if a file is not staged, because it would test different code.
   ```bash
   git add -A && npm run qa
   ```
5. **If a check fails, go into the loop** (below).
6. **If the level is full, run `/code-review`** on the diff. The script cannot do this. Fix the real defects, then run QA again.
7. **Look at each changed screen** in the browser: wall (3440 x 1440) and phone (375 x 667), at `/?demo&wall` and `/?demo`. Tests do not see ugly.
8. **Commit in a separate step,** and only if the user asked for a commit. Then report.

## The loop

1. Read the full error. Find the cause. Do not guess.
2. Decide: is the code wrong, or is the test wrong? A test is wrong only if the spec changed or if the test has a mistake. Say which one.
3. Fix the cause. Run `npm run qa` again from the start.
4. **Stop after three attempts at the same failure.** Tell the user what fails, what you tried and what you think the cause is.

Never do these things to get a pass:
- delete, skip or weaken a test, or make a time limit longer to hide a slow or unstable result
- add a broad `ignore` to `knip.json`, or raise the agreed size with no true reason
- skip the hook

If a test sometimes passes and sometimes fails, that is a defect. Find the cause.

## Levels

The script picks the level from the file names. `npm run qa -- --level` shows the choice.

| Level | For | Adds |
|---|---|---|
| quick | Documents and skills | Private details, file format |
| standard | Screens and styles | Types, build, size, unused code, date logic, main jobs on wall and phone |
| full | Everything else, and each file that the script does not know | Functions, access rules, failed saves, no connection, accessibility |
| release | Before a deploy | `npm run qa -- --full` on the committed code, plus the owner's list |

**Raise the level yourself** with `--full` when a small file has a large effect:
- a screen file now holds date, saving, sign-in or offline logic
- the change touches how events are created, repeated or deleted
- a shared component changed that most screens use (`Sheet`, `Pickers`, `Keyboard`)

If a screen file now holds such logic for good, change `levelOf` in `scripts/qa.mjs`.

## When to add a test

| The change | The test |
|---|---|
| Fixes a bug | Write the test first and see it fail. Then fix the bug and see it pass |
| Changes behavior | One test for each "Given, when, then" check in the spec |
| Has date, time zone or repeat logic | `tests/calendar.test.ts`, with a daylight saving change and a year end |
| Adds a Firestore collection or changes a rule | `tests/rules.test.ts`: family allowed; stranger, unverified and signed-out refused |
| Adds a screen or a main job | `tests/e2e/main-jobs.spec.ts`, on wall and phone. Add the screen to the accessibility test |
| Can fail in an unusual state | `tests/e2e/hard-cases.spec.ts`, with the tag `@full` |

**Prove that a new test can fail.** Break the code for a moment, see the test fail, then restore the code.

## When larger tests are due

Stop and tell the user that the tests need a step up when one of these is true:

| Sign | The step up |
|---|---|
| A new outside service (weather, photos, email) | A pretend version of it in `src/demo.ts`, with its failed and slow states |
| The functions get a second job or a schedule | Tests that run the functions in the Firebase emulator |
| A second bug in the same area in one month | A full review of that area, and tests for its whole behavior |
| Two people can edit the same thing | A test with two browser windows on one emulator |
| The browser tests take more than two minutes | Split them, and keep the main jobs under one minute |
| The wall hardware arrives | A run of several days on the real screen: memory, wifi drops, restarts, midnight |

## What tests here cannot prove

Say this in the report when it matters. Never say "tested" for these.
- **Real Google Calendar and sign-in.** The browser tests use made-up data (`src/demo.ts`).
- **Two real phones in sync**, and sign-in from an iPhone home-screen app.
- **The wall:** touch, glare, reading distance, the Raspberry Pi.

Before a deploy, give the owner a short list of these that fit the change. Five steps maximum, each with the result to expect.

## Report

```
QA: passed at level <level> for <commit or staged change>
Tests added: <names, or "none", with the reason>
Not tested: <what, and who can test it>
```

Give real results only. If a step did not run, say so.
