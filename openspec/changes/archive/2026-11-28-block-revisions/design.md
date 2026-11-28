# Design

## Context

See proposal.md for why. Today (`src/writingblocks.ts`) a `WritingBlock` has one `firstDraft` (lines and text of a `%% writing-block first-draft <mode>` comment) and a `mode`. `setMode` returns a `TextChange` that saves the first draft or swaps the mode word; the toolbar applies it in three places: in the editor view (`switchInView`, one transaction), through Obsidian's `Editor` (commands, `switchInEditor`), and in a file (`switchInFile`, reading view, `vault.process` guarded by the expected text). The editor locks a reviewed block in Draft mode (`lockedRanges`), guards and folds the first draft (`guardedDrafts`, `FirstDraftWidget`), and draws review marks from `diffSegments`. The rendered callout is redrawn by `drawBlockBody` when it shows something other than its own text. The timer treats a block as "still being written" through `drafting`/`stillWriting`, and the host's `onFirstDraftSaved` ends its timing. Story snapshots are `src/revisions.ts`, listed in `src/storyview.ts` and counted in `src/contribution.ts` from `snapshot:` frontmatter.

The `writingblock*.ts` files import only Obsidian, CodeMirror and each other (lint enforces it).

## Goals / Non-Goals

**Goals:**
- One pure model of a block's revisions and one pure function per action, each returning the smallest text change, applied the same way in all three places.
- Keep every revision as readable Markdown in the note, with the format in [ADR 0009](../../decisions/0009-block-revisions-are-numbered-comments.md).
- Keep the typing experience untouched: nothing changes while the writer types in the current revision except the edit marks (Show edits).

**Non-Goals:**
- A diff between any two revisions, blank rewrites, names on the current revision (proposal, out of scope).
- Changing how the word log counts typing, except to keep a Restore and its undo out of it.

## Decisions

### 1. Format: numbered comments and a shows line in the note
See [ADR 0009](../../decisions/0009-block-revisions-are-numbered-comments.md), which supersedes ADR 0006 and records the options (one comment for all revisions, a note per revision; callout metadata or device-local storage for what's shown). The run below a block is: one blank line, the shows line (optional when reading), then kept revisions oldest first, with no blank lines between them. Revisions are matched with `^%%\s*writing-block\s+revision\s+(\d+)(?:\s+(\d{4}-\d{2}-\d{2}))?(?:\s+(.*?))?\s*$`, and the shows line with `^%%\s*writing-block\s+shows\s+(current|\d+)(\s+changes)?\s*%%\s*$`.

### 2. The model
`WritingBlock` loses `firstDraft` and `mode`, and gains:
- `revisions: KeptRevision[]` (`number`, `date`, `name`, `text`, `start`, `end` lines), oldest first;
- `shows: number | "current"` (an index into `revisions`, or the current one; a shows line naming no kept revision reads as current), and `changes: boolean`;
- `current: number`, one more than the highest number kept (1 with nothing kept);
- `run: { start: number; end: number } | null`, the lines from the shows line (or the first revision) to the last revision read;
- `legacy: boolean`, true when the run is an older first-draft comment.

`drafting(block)` becomes "a revision block with nothing kept, or a free-write block", and only decides the exercise's goal. `stillWriting` (what the timer counts) becomes "timed, and open for writing": a free-write block, or a revision block showing its current revision, whatever it has kept. So every revision pass is timed, and a block showing a kept revision (read-only) isn't. (The first build timed only the first draft; the writer chose to time every pass after trying it.) `blockAtLine` counts the run as part of the block. Helpers: `shownText(block)` and `previousText(block)` (the text Changes compares with, or null), used by the editor, reading view and word count tool alike.

**Why a revision is found by index, not number:** numbers are kept as written and never renumbered (the spec's Delete), and a sync conflict could leave two with the same number. Actions name a revision by its index and are refused if the text at that index isn't what was shown.

### 3. One action function, smallest change out
`reviseBlock(text, block, action, today)` with `action` one of `new`, `show(index | "current")`, `step(-1 | 1)`, `changes(on)`, `restore(index)`, `rename(index, name)`, `delete(index)`. It builds the block's new body and run as lines, then returns `{ change: TextChange } | { refused: string } | { unchanged: true }`, where the change is the old and new text trimmed to their common prefix and suffix. So "changes only the shows line" holds by construction, a New revision is one insertion at the end of the run, and an older first-draft run is rewritten whole by the first action (spec "Older first drafts"). `today` is passed in, so the function stays pure and testable. Refusals: `%%` in the current text (New revision, Restore), `%%` in a name (Rename), a free-write block (all).

**Alternative considered:** one function per action editing lines in place, as `setMode` does. More code paths to keep minimal and consistent, and the legacy rewrite would be a special case in each.

### 4. Applying an action
`writingblocktoolbar.ts` keeps its three appliers, renamed and generalized: `reviseInView` (one transaction, userEvent `inkwell.block-revision`), `reviseInEditor` (commands, through `editor.replaceRange`), and `reviseInFile` (reading view and the story panel, `vault.process`, applied only if the block at that line still has the expected text and run). Restore changes the block's text, so it's offered only on the toolbar, which always has a view or a file: never through `Editor.replaceRange`, whose user event Inkwell doesn't control. The host callback `onFirstDraftSaved` becomes `onRevisionKept`, called on every New revision: the timer logs the pass and arms a timer for the next one.

**Keeping Restore out of the word log.** `countsAsWriting` ignores Inkwell's own user events, but counts `undo` and `redo`, so undoing a Restore would log the words it brings back. The block editor remembers the changes of its last revision transaction, and its inverse. An undo or redo whose changes equal one of them is treated like an Inkwell edit (re-based, not counted). This lives in the block editor's word tally, and its matching is pure and tested.

### 5. The toolbar
- **Selector:** a button labelled "Revision <N>" with a chevron. A tap opens an Obsidian `Menu` (`showAtMouseEvent`, which works by tap on a phone) built from a pure `revisionMenu(block)` list: revisions newest first, the shown one checked, a separator, "New revision".
- **Show edits / Hide edits:** a toggle button, `aria-pressed`, named for what a tap does next, with an `eye` icon on clean text and `eye-off` while edits show, shown only when `previousText(block)` isn't null. (Named "Changes" in the first build; renamed after the writer tried it, to make its state clearer.)
- **Restore, Rename, Delete:** `clickable-icon` buttons drawn with `setIcon` (`rotate-ccw`, `pencil`, `trash-2`) and `aria-label`s, shown only while a kept revision is shown. Rename opens a small `Modal` with a text field (Enter saves); Delete opens a confirm `Modal` naming the revision. Both modals live in `writingblocktoolbar.ts` with Obsidian's own classes, so the block files stay self-contained.
- **Host tools** come after, unchanged. The word count tool shows `shownText` and the change from `previousText` (`wordCountLabel`).
- The toolbar's place key (when it's redrawn rather than updated) becomes start, end, `shows`, `changes` and the number of revisions.

### 6. Drawing a revision
- **Current revision:** edited as today. With edits shown, the editor's `reviewDecorations` compare with `previousText` in place of the first draft.
- **A kept revision:** the block is locked (`lockedRanges` covers blocks whose `shows` isn't current, header to end of run), so Obsidian always renders the callout, and `drawBlockBody` draws the revision's paragraphs: `plainParagraphs(text)`, or with Changes `reviewParagraphs(diffSegments(previous, text))`. Reading view does the same. This is today's Draft-after-review path with a different text.
- **The run** is guarded (`guardedDrafts` becomes `guardedRuns`, same offsets over the whole run) and folded to one line, "N revisions kept", that opens on click, as the first draft is today.

### 7. Commands and editor menu
`MODE_COMMANDS` is replaced by "New revision", "Toggle changes", "Show previous revision" and "Show next revision", each an `editorCheckCallback` offered only with the cursor in a revision block (and "Show next revision" only when it isn't on the current revision). The editor menu gets "New revision" in a revision block. No default hotkeys.

### 8. Stories: block revisions replace snapshots
`src/revisions.ts` is rewritten: `draftRevisions(app, draft)` reads the draft and returns the first revision block's kept revisions and current revision with word counts (`countWords` of each text), and `keepDraftRevision(plugin, story)` applies `new` to that block through `reviseInFile`. A draft with no revision block offers "Put in a writing block", as today. The story panel's Revisions section lists those rows ("Revision 2 · 2026-11-20 · Tighter ending — 380 words (+40)", then "Revision 3 · current"), and a row opens the draft and applies `show(index)`. The "Snapshot" button becomes "New revision" (`copy-plus` icon). `snapshotDraft`, `listRevisions` and the `snapshot-draft` command are removed, and `createStory` stops writing `version: 1`. Existing snapshot notes aren't touched. `stories.ts` still reads `version` to pick between drafts in older folders.

### 9. Home's revision count
`contribution()` counts kept revisions whose date is in the period, across `type: draft` notes outside any `Archive` folder (so archived drafts and old snapshots aren't counted twice), by reading each draft with `cachedRead` and `findBlocks`. A story has one draft, so this is one read per story.

### 10. Mobile and sync
Everything is the Obsidian `Menu`, `Modal` and buttons, which work by tap. Nothing is device-local: what a block shows is in the note, so it's the same on every device, and each action is a small, local edit (one line, or one appended comment), which sync merges like any edit. Two devices keeping a revision of the same block at once can leave two revisions with the same number. Both are still read and listed, and actions find them by index (decision 2).

### Tests
Pure, in `tests/writingblocks.test.ts`: reading runs (dates, names, legacy, damage, a shows line naming nothing), every `reviseBlock` action and refusal, the smallest change, `revisionMenu`, `shownText`/`previousText`, locks and guards over runs, the word count label. In `tests/writingblockwords.test.ts` or the block tests: matching an undo to the last revision change. In `tests/timerstate.test.ts` and `tests/timer.test.ts`: drafting means nothing kept, and the first revision logs. Against the fake vault: `reviseInFile` (applied, and refused when the block moved), `draftRevisions` and `keepDraftRevision` (new `tests/revisions.test.ts`), the contribution count (`tests/contribution.test.ts`), and promote and became carrying only current text while the archived draft keeps the run (`tests/promote.test.ts`, `tests/became.test.ts`).

## Risks / Trade-offs

- [Notes grow with every kept revision] → They're folded to one line and hidden in reading view. ADR 0009's follow-up names when to revisit.
- [Undoing a Restore could log words] → Decision 4 matches undo and redo against the last revision change. If the writer types in between and then undoes past it, CodeMirror's history merges nothing across that, so the match still holds per transaction.
- [Hand edits inside the run] → Reading stops at the first damaged revision and never rewrites past it (spec "Missing or damaged revisions"). An action on a block with a damaged run edits only the part it read.
- [The writer's own vault has first-draft comments] → Read as revision 1, rewritten only by the writer's next change to that block (spec "Older first drafts"). Unreleased, so there's no bulk migration.
- [Diffing long revisions] → `diffSegments` is already bounded in time (coarser diff, never a hang), and a kept revision's changes are computed only when it's shown with Changes on.
- [Two block toolbars, rendered and editing, drift apart] → Both are drawn by one `renderToolbar` from the same model, as today.
