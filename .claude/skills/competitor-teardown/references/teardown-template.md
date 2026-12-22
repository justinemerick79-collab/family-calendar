# Teardown template

Save as `research/<product>.md` in the private repo. Write in STE (`.claude/writing-standard.md` in the app repo). Aim for 1,500 words before the sources. Leave out a feature that does not matter to our family.

```markdown
# Teardown: <product>

**Date:** <date> · **Version or model:** <x> · **Confidence:** <High | Medium | Low, and why>

## Summary
<Five lines or fewer. What it is, who it is for, the one thing that it does best, its largest weakness, what we take.>

## The offer
| | |
|---|---|
| Hardware and price | |
| Subscription, and what it locks | |
| Works with | <calendars, phones> |

## Features
| Feature | How it works | Free or paid | Label and source | Do we have it? |

## Screen map
<A tree of the main screens. Mark each "Seen", "Stated" or "Inferred".>
Home (month)
├─ Day
│  └─ Event
└─ ...

- **First screen:** <what a person sees first, and what is largest>
- **Navigation:** <where, how many places, words or icons>
- **What is on the wall and what is only on the phone:**

## The five family jobs
| Job | Steps | Taps | Label | Our app |
|---|---|---|---|---|
| See what is on today | | | | 0 |
| Add an event tomorrow at 4 | | | | |
| Change one date of a weekly event | | | | |
| Finish a chore | | | | |
| Add a grocery | | | | |

## Look and behavior
<Views, how color is used (person or category), density, type, light and dark, full days, motion, sound.>

## Why it is built this way (Inferred)
| Choice | Problem that it solves | What it costs the user |

## What users say
| Theme | Praise or complaint | How often | Source |

## For our family
**Learn:** <the principle, not the feature>
**Avoid:** <what, and why>
**Ideas for the backlog:** <five or fewer: family problem, idea, evidence>

## Not found or not seen

## Sources
<Link, type (maker, competitor, reviewer with affiliate links, independent, users), date read>
```

## How to count taps

- Start on the wall, awake, on its first screen, with the first list or tab in view.
- Count each touch. Do not count typing or swipes to scroll. Write what you assumed.
- For our app, count in the running demo (`/?demo&wall`). If you cannot run it, count from `src/` and say so. Never count from memory.
- For a competitor, count only steps that a source shows. If not, write "Not found".
