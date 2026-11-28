# Proposal

## Why

A revision block keeps exactly two versions of its writing: the first draft and the text as it is now. Revising is rarely one pass. A writer revises, sets it down, comes back and revises again, and wants to see each pass and go back to an earlier one if a revision went wrong (belief 4: *write, reflect, write again*, "without losing what they first wrote"). Today the only way to keep a pass is a story's "Snapshot", which copies the whole draft note to `Archive/`: it works only for short stories, keeps the history in other notes, and can't be seen or compared from the block where the writing is. The writer wants the block itself to hold its revisions, with a selector to move between them and the tools to make and manage them.

## What Changes

- **A revision block keeps any number of revisions.** The block's text is always the **current revision**. Each earlier pass is a **kept revision**: numbered from 1, with the date it was kept and an optional name, in its own folded Obsidian comment below the block. The first draft is simply revision 1.
- **The toolbar's modes go.** Draft, Review and Edited are replaced by:
  - a **revision selector** ("Revision 3 ▾"), whose menu lists every revision, newest first, with the one shown marked, then **New revision**;
  - a **Show edits / Hide edits** button, with an eye icon that flips on each tap, that marks what changed since the revision before the one shown (words added highlighted, removed struck through, as Review does now);
  - while a kept revision is shown, three **icon buttons**: **Restore** (rotate icon), **Rename** (pencil) and **Delete** (trash).
- **New revision** keeps the current text as the next kept revision, dated today, and the writer carries on revising the same text as the new current revision. Each New revision ends a pass: the writing timer stops and logs, and a fresh timer is ready for the next pass. A timed revision block is timed in every pass, not only its first draft (decided after the writer tried the first build). The exercise's goal still applies only to the first draft.
- **A kept revision is read-only.** Picking one in the selector shows its text in the block, locked, as Draft mode after review is today. Picking the current revision makes the block editable again.
- **Restore** makes the shown kept revision the current text again. The current text is kept as a new revision first, so nothing is lost.
- **Rename** gives a kept revision a name ("tighter ending"), or clears it. **Delete** removes a kept revision from the note after the writer confirms. The current revision can't be deleted, and other revisions keep their numbers.
- **What the block shows (which revision, and whether edits are shown) is kept in the note,** as the mode is today, so it shows the same after a reload or on another device, and undo reverses a switch.
- **Commands:** "Draft mode", "Review mode" and "Edited mode" are replaced by "New revision", "Toggle changes", "Show previous revision" and "Show next revision", offered with the cursor in a revision block. "New revision" is also in the editor menu.
- **Block revisions replace story snapshots.** The story panel's Revisions section lists the draft's block revisions (number, date, name, words and the change from the one before), and a row opens the draft showing that revision. Its "Snapshot" button becomes "New revision". The "Snapshot draft (new revision)" command is removed, and new drafts no longer get `version`. Snapshot notes already in a story's `Archive/` are left as they are.
- **Home's revision count** (`inkwell-contribution`, stories) counts block revisions kept in story drafts in the period, in place of snapshot notes.
- **Older first drafts still read.** A block with a `%% writing-block first-draft <mode>` comment reads as having one kept revision (revision 1, with no date). It's written in the new format the first time the writer changes the block's revisions or what it shows, never before.
- **Moving work up is unchanged:** "This became a story" and "Promote" carry only the current text, and Promote still archives the whole draft, revisions and all, first.

Out of scope:
- **Comparing any two revisions.** Show edits always compares a revision with the one before it.
- **A blank rewrite** (a new revision that starts empty).
- **Naming the current revision.** Only kept revisions have names. The writer names a pass when they keep it, through Rename.
- **Revisions in free-write blocks.** A free-write block stays the plain box, with no selector (constitution: each mode as light as its purpose).
- **Revisions of scenes in the project panel.** Scenes' revision blocks get the same toolbar, but the project panel doesn't list them.
- **A revision count for projects** in `inkwell-contribution`.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `writing-blocks`: kept revisions replace the first draft; the revision selector, Show edits, New revision, Restore, Rename and Delete replace Draft, Review and Edited; what the block shows is kept in the note; protection of kept revisions; reading older first drafts; word counts, Typewriter Mode and moving work up stated for revisions.
- `writing-timer`: a timed block is timed while it shows its current revision, whatever it has kept; each New revision, not the first review, ends a pass and logs the timer; the goal is only for the first draft.
- `word-log`: what counts is restated for kept revisions: keeping, showing and restoring a revision (and undoing a Restore) never count.

The story panel and Home's revision count belong to `short-form` and `contribution`, which have no spec yet. Their changes are described in the design and in CLAUDE.md.

## Impact

- **Constitution:** serves belief 4 (every pass is kept, readable and restorable in the block) and design principles 1 (the box stays plain to write in: the tools sit on the toolbar, and nothing intercepts typing), 2 (revising is a set of tools on the block, each with one job: keep, show, compare, restore, rename, delete) and 3 (the revision block grows tools; the free-write block doesn't). Tenets: **plain notes** (revisions are ordinary comments, readable without Inkwell), **mobile from day one** (an Obsidian menu and icon buttons, no hover or keyboard needed), **each mode as light as its purpose** (practice's free-write blocks are untouched; the revision block's toolbar is no busier until there's something kept), **safe by default** (Restore keeps the current text first, Delete asks and is undoable in the editor, and Promote archives first).
- **ADRs:** supersedes [ADR 0006](../../decisions/0006-writing-block-first-draft-in-a-comment.md) with a new **ADR 0009** (block revisions are numbered comments below the block, with what the block shows kept in the note). The callout format, hard line breaks and lazy lines carry over unchanged. ADR 0007 (Inkwell's own word log) removes 0006's worry about Keep the Rhythm counting the comments.
- **Depends on:** the `block-types` change being archived first. Its code is merged, but its spec deltas aren't yet, and this change's deltas are written against the specs as they'll be after it.
- **Code:** `src/writingblocks.ts` (reading and writing kept revisions and what the block shows, guards, locks), `src/writingblocktoolbar.ts` (selector, Changes, icon buttons, the actions in the editor, through Obsidian's editor and in a file), `src/writingblockeditor.ts` and `src/writingblockview.ts` (drawing the shown revision and its changes, the fold), `src/writingblockwords.ts` (word count label), `src/blockhost.ts` (commands, editor menu, the rename and delete modals' host side), `src/timerstate.ts` and `src/timer.ts` (drafting means no kept revision; the first New revision logs), `src/storyview.ts`, `src/revisions.ts` (block revisions of a story's draft; snapshot code removed), `src/main.ts` (snapshot command removed), `src/stories.ts` (no `version`), `src/contribution.ts`, `styles.css`.
- **Tests:** `tests/writingblocks.test.ts`, `tests/timerstate.test.ts`, `tests/timer.test.ts`, `tests/contribution.test.ts`, `tests/blocks.test.ts`, `tests/promote.test.ts`, `tests/became.test.ts`, a new `tests/revisions.test.ts`.
- **Docs:** README (writing blocks, stories), CLAUDE.md (writing blocks, short form, data model: `draft` loses `version` and `snapshot`), the writing-blocks spec's Purpose, ADR index.
