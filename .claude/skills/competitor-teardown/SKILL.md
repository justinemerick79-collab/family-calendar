---
name: competitor-teardown
description: Find and take apart products that compete with the family calendar (Skylight, Hearth, Cozyla, DAKboard, Mango Display, Cozi, FamilyWall and others) to learn what they do, why it probably works, how their screens are organized, and what our family can use. Use for "competitor", "teardown", "how does X do this", "what do other calendar apps have", "compare us with", feature ideas from the market, or before a spec for a feature that other products already have. Writes teardowns and ranked ideas for the backlog. Not for the hockey app.
---

# Competitor teardown

We learn from other products. **We do not copy them.** One family uses our app, so we do not need the most features. We need the right ones.

Results go in the private repo `../family-calendar-product/`. If it is not there, ask the owner. Never write them in this public repo.

## Choose the size

| The question | Do this |
|---|---|
| "How do others do X?" | One feature in 3 to 5 products. Answer in the chat, with sources |
| "Tear down X" | One full teardown with `references/teardown-template.md` |
| "Who competes with us?" or each three months | Update the list, then `research/feature-matrix.md`. Tear down only what is new or changed |

## Steps

1. **Read what we have:** `research/`, `backlog.md` and "Features decided" in `CLAUDE.md`. Do not do the same work twice.
2. **Choose products.** Start from the list below, then search for new ones. Include products that solve the job in a different way, such as a paper calendar.
3. **Collect evidence** with `references/sources.md`. A defect or a promise needs two kinds of source. For how a feature works, the maker's manual is enough.
   For three or more products, run one subagent for each. A subagent writes only its teardown; you add the ideas to the backlog.
4. **Fill the template.** Map the screens. Count the taps for the five family jobs, with the rules in the template.
   Then check the main numbers against the source again: price, counts and dates.
5. **Ask why.** For each main choice, write what problem it solves, for whom, and what it costs the user. Label it "Inferred".
6. **Look for the gap** between what the maker promises and what users report. Most good ideas are there.
7. **Turn lessons into ideas.** Each idea names a problem of *this* family, not a feature of a competitor.
8. **Add the ideas to `backlog.md`** with the state "Idea", and rank them with `../intake/references/backlog.md`. The owner accepts or declines them.

## Label each claim

| Label | Meaning |
|---|---|
| **Seen** | You saw the screen in a picture, video or manual, or you used it. Give the link |
| **Stated** | The maker says it about its own product. Also a screen that a manual describes with no picture |
| **Reported** | Users or a reviewer say it. Say how many, and if the reviewer earns money from links |
| **Inferred** | Your conclusion. Say from what |

- A product's claim about a **competitor** is "Stated by a competitor". Never use it as the only source for a defect. Many comparison pages are of this type.
- One angry review is not a pattern. Give the number: "9 of 40 recent reviews".
- Write the date for each price and version. Both change.
- If you cannot find something, write "Not found". Do not fill it from memory.
- **"Why" is always Inferred,** unless the maker explains it.

## Start list

| Product | Type | Look at it for |
|---|---|---|
| Skylight Calendar | Wall screen + phone app | The leader: import of events, chores, meals |
| Hearth Display | Wall screen + phone app | Routines for children |
| Cozyla | Wall screen, Android | Open system, no subscription |
| DAKboard, Mango Display | Software for your own screen | Layout choices; closest to our hardware |
| MagicMirror | Open source, Raspberry Pi | What works on the same computer as ours |
| Cozi, FamilyWall | Phone app | Lists, shared family life with no wall |
| Google Calendar, Apple Calendar | Phone app | The habits that our family already has |

## Limits

- Do not make an account, start a trial, buy a thing, accept terms or contact a person. If a screen is behind a sign-in, write "Not seen".
- Do not download an app or a file to look inside it.
- Do not save or copy their pictures, icons, text or exact designs. Describe the pattern in your own words and link to the source.
- Quote a user in 15 words or fewer, with the link and no name.
- We cannot touch the devices. Say it in each teardown: the feel, speed and touch quality are "Not seen".

## A good teardown

- A person who never saw the product can draw its main screens from your text.
- It has at least one thing that the product does **better** than our app, said clearly.
- It has at least one thing that we must **not** do, with the reason.
- It ends with five ideas or fewer. A long list is a list that nobody chose.
