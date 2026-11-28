# 0009. Block revisions are numbered comments below the block

- **Status:** accepted
- **Date:** 2026-11-28
- **Specs:** writing-blocks, writing-timer, word-log
- **Supersedes:** [0006](0006-writing-block-first-draft-in-a-comment.md)

## Context

ADR 0006 made a writing block a `[!writing]` callout holding the current text, with one first draft and the block's mode (Draft, Review, Edited) in a `%% … %%` comment below it. The writer now wants a revision block to keep any number of revisions, with a selector to move between them and tools to keep, restore, rename and delete them (change `block-revisions`). The format is hard to change once notes hold it. Since ADR 0007, Inkwell counts only the writer's typing in blocks, so hidden text no longer distorts any word count. Story snapshots (whole draft notes copied to `Archive/`) are being replaced by these revisions.

## Decision drivers

- Plain notes: every revision readable without Inkwell, and uninstalling loses nothing.
- One note per piece of writing (the writer ruled out extra files in ADR 0006, and chose it again here).
- Safe by default: a damaged or hand-edited revision must never take the others with it.
- Mobile from day one, and sync between devices: small, local edits to the note.
- What the block shows should be the same after a reload and on another device, as the mode was.

## Considered options

For where revisions live:
1. **One comment per kept revision, below the block, oldest first**, each opening with `%% writing-block revision <N>[ <date>][ <name>]`.
2. **One comment holding every revision**, with separators inside it. One fold, but one damaged separator loses every revision after it, and a hand edit is harder to read.
3. **A note per revision** in a history folder (as story snapshots did). Small notes, but the writer ruled out extra files, and pairs drift apart on rename or copy.

For where "what the block shows" lives:
1. **A one-line comment in the note**, `%% writing-block shows <current|N>[ changes] %%`, above the kept revisions.
2. **The callout's metadata** (`[!writing|revision show-2]`). Visible in every view, but the header holds the block's lasting type and options, and Obsidian redraws the callout on every switch.
3. **Device-local storage.** No write on a switch, but devices disagree, reading view can't show it the same, and a key made of path and line breaks when the note changes.

## Decision

We chose **one comment per kept revision**, and **a shows line in the note**:

```
> [!writing|revision] Opening
> I have come back, and the door is open.

%% writing-block shows current changes %%
%% writing-block revision 1 2026-11-12
I have been here before.
%%
%% writing-block revision 2 2026-11-20 Tighter ending
I have come back before.
%%
```

- The callout always holds the current revision, so everything that reads a block's text (word counts, moving work up, the word log) is unchanged.
- Each revision is read on its own. Reading stops at the first one that's damaged, and the ones before it survive.
- Keeping a new revision adds one comment at the end, and a switch changes one line, so sync sees small edits.
- Revisions are numbered as written and never renumbered, so "revision 2" means the same thing after a delete. Inkwell finds a revision by its place in the run, so a duplicate number left by a sync conflict can't make it act on the wrong one.
- An older `%% writing-block first-draft <mode>` comment is read as revision 1 and is rewritten in this format only by the writer's next change to that block.

Carried over from ADR 0006 unchanged: the block is a callout whose metadata holds its type and options; a Shift+Enter line break is a `\` at the end of the line; lines without `>` that Markdown joins to the callout are part of the block; the writing can't contain `%%`.

## Consequences

- Good: every pass of the writing is in the note, readable in source view or without Inkwell, and a damaged one loses nothing else.
- Good: story revisions and block revisions are one feature, and it works for scenes and exercises too.
- Bad: notes grow with each kept revision. A long story kept ten times holds ten copies, hidden and folded.
- Bad: what the block shows is a change to the note, so switching revisions on one device shows on the other, and makes a sync edit.
- Follow-up: if notes with many revisions get slow to open or sync, consider an option to move old revisions to `Archive/`, written as a new ADR.
