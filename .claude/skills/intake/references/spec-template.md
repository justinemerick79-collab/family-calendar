# Spec template

Write in STE. A person who did not read the chat must understand it.

## Short form (small)

```markdown
# NNN: <verb and object>
**State:** Spec ready · **Asked by:** <who>, <date> · **Size:** Small
**Need:** <one or two sentences>
**Change:** <what is different, and where in the app>
**Checks:**
- Given <state>, when <action>, then <result>.
**Not included:** <…>
**Effect on other features:** <…, or "None", with the reason>
**Files:** <…>
```

## Full form (feature)

```markdown
# NNN: <verb and object>

**State:** Spec ready · **Asked by:** <who>, <date> · **Size:** Feature · **Backlog:** <ID>

## Summary
<Five lines or fewer. What a person can do after this, and why it matters to the family.>

## Decisions for you
| # | Question | Recommended | If you choose the other |
<Three or fewer. Delete this part when all are answered.>

## The need
<The words of the family, short. The problem behind them. How they solve it today.>

## What changes
1. **Where:** <screen and place, for wall and for phone>
2. **What a person sees and does:** <step by step>
3. **Rules:** <numbered, one rule in each line>

## Not included

## Checks
| # | Given | When | Then | Test |
<"Test" is: unit, rules, browser, or owner.>

## Design
<Pattern to use again. New token or pattern, or "None". Words on buttons and messages, exact.>

## Data and files
| Part | Change |
<Data: name, fields, where it is saved, who can read it. Files with their path. Limits of Google Calendar.>

## Gap check
<The table from gap-check.md. Each row has an answer or "None" with the reason.>

## Assumptions
<Choices that you made. The owner can correct them.>

## Build order
<Small steps. Each step leaves the app working.>

## How the owner tests it
<Five steps or fewer, each with the result to expect.>
```
