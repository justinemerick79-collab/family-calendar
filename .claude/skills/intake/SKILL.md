---
name: intake
description: Turn loose notes and requests from the family into a clear, complete build spec in Simplified Technical English (ASD-STE100 based) for the family calendar app. Use when the user pastes notes, says "we want", "can it also", "my wife asked", "the kids need", "new idea", "add this to the backlog", "write a spec", "what should we build next", or asks for a new feature with no approved spec. Finds duplicates, conflicts and gaps, asks only what matters, and stops for approval before any code. Not for a bug with a clear cause or a small text change.
---

# Product intake

Notes come in fast and loose. A spec goes out that a person can build **without a guess**, and that does not break what works.

Everything goes in the private repo `../family-calendar-product/`. The app repo is public: never write a name, place or routine there.
If the private repo is not there, stop and ask the owner.

## Steps

1. **Save the note word for word** in `requests/YYYY-MM-DD.md`, with who asked. Do not correct it. If a family name or place is new, propose it for `private-words.txt`.
2. **Split it.** One request is one thing that a person can do or see. Give each a `backlog.md` line and an ID.
3. **Find the need behind the words.** "Make the text bigger" can mean "I cannot read it from the stove." Write the need, and keep the words.
4. **Check before you write:**
   - `backlog.md` and `specs/`: is it a duplicate, or a part of another request?
   - The app: does it do this already? Say how. Many requests end here.
   - "Features decided" in `CLAUDE.md`: does it conflict with a decision? Show the conflict. Only the owner changes a decision.
   - `research/`: how do others solve it?
5. **Read the code** that it touches. Name the files. Never write a spec from memory.
6. **Choose the size** (below).
7. **Fill the gaps** with `references/gap-check.md`. This step finds most problems, so do not make it short.
8. **Ask three questions or fewer,** and only if the answer changes what gets built. Give a recommended answer for each. Write all other choices as assumptions.
9. **Write the spec** with `references/spec-template.md`. Save it as `specs/NNN-short-name.md`.
10. **Stop. Show the owner a summary and ask for approval.** Write no code before a clear yes.
11. **After the yes:** set the state to "Approved" with the date. Then hand off.

With many requests in one note, do steps 1 to 4 for all, rank them (`references/backlog.md`), and write a spec only for the ones that the owner picks.

## Size

| Size | When | Write |
|---|---|---|
| Small | One place, no new data, easy to undo | The short form: need, change, checks, effect on other features |
| Feature | New screen, new data, or a change in behavior | The full template |
| Large | More than about three separate checks for "done", or a new outside service | Split it. The first part must be useful by itself |

Do not write a full spec for a small change. Do not call a feature "small" to skip the gap check.

## Rules for a good spec

- **What and why are complete. How is short.** Name the files, data and limits. Leave the code to the build.
- Each check is something that a person can see or a test can prove. "Easy to use" is not a check.
- Say what it does **not** do. That line prevents most extra work.
- Use the project words in `.claude/writing-standard.md`. One word for one thing.
- No "TBD", "etc.", "as needed" or "handle errors correctly". Decide, or ask.
- Events stay in Google Calendar. If a request needs data that Google cannot hold, say so in the first lines.

## Hand-off to the build

Give the build this order, and nothing from the chat that is not in the spec:

1. `/calendar-design` if a screen changes
2. Tests from the "Given, when, then" checks, then the code
3. `/code-health` on the changed files
4. `/qa`
5. The owner tests with the list in the spec. Then set the state to "Built"

If the build finds a gap, the spec changes first, and the owner agrees if the result is different.
