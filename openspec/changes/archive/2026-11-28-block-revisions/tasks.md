# Tasks

## 0. Before starting

- [x] 0.1 Archive the `block-types` change (`npx openspec archive block-types`), after its hand check (its task 6.3), so its deltas are in the main specs this change's deltas are written against. Verify `npm run spec` passes and `openspec/specs/writing-blocks/spec.md` has "Block types and options".

## 1. The revision model (pure)

- [x] 1.1 In `src/writingblocks.ts`, replace `firstDraft` and `mode` with `revisions`, `shows`, `changes`, `current`, `run` and `legacy`, reading the shows line, the kept revisions (number, optional date, optional name), older first-draft comments, and damaged runs (design decisions 1–2). Update `drafting`, `stillWriting`, `blockAtLine`, `writingAt`, and add `shownText` and `previousText`. Tests in `tests/writingblocks.test.ts`: "reads a block's kept revisions and what it shows", "a revision block with nothing kept is revision 1", "an older first draft reads as revision 1", "a plain block with a kept first draft is a revision block", "missing comments mean nothing is kept", "a damaged closing %% keeps only the revisions before it", "a shows line naming no kept revision shows the current one", "a free-write block keeps no revisions". Rewrite the existing first-draft tests to the new format. Verify `npm test` passes.
- [x] 1.2 Add `reviseBlock(text, block, action, today)` with the actions `new`, `show`, `step`, `changes`, `restore`, `rename` and `delete`, its refusals, and the smallest-change output (design decision 3). Remove `setMode`, `firstDraftComment` and `BLOCK_MODES`. Tests: "the first new revision keeps the text as revision 1", "a new revision is kept after the others, and changes start again", "a new revision keeps the current text, whatever is shown", "showing a revision changes only the shows line", "previous and next step through the revisions", "each block keeps what it shows", "toggling changes changes only the shows line", "restoring keeps the current text first, then puts the revision back", "restoring doesn't keep the same text twice", "renaming changes only the revision's opening line", "deleting a revision keeps the others' numbers", "deleting the only revision leaves nothing kept", "refuses a new revision when the writing contains %%", "revision tools change nothing in a free-write block", "an older first draft is rewritten only by the writer's first change". Verify `npm test` passes.
- [x] 1.3 Extend the guards and locks to runs: `guardedDrafts` → `guardedRuns`, `lockedRanges` for blocks showing a kept revision, `damagesFirstDraft` over runs, `keepApart`'s "no kept revisions" rule (design decision 6). Tests: "kept revisions can't be edited by accident", "the folded revisions are passed over, never opened by moving", "typing at the edges of the kept revisions is refused", "typing into a block showing a kept revision is refused", "the end of a locked block is locked too", "knows when the cursor is in a block's writing, and not in a locked one", "typing straight below a block keeps a blank line between". Verify `npm test` passes.
- [x] 1.4 In `src/writingblockwords.ts`, make `wordCountLabel` count `shownText` and show the change from `previousText`. Tests: "counts the words in a block with nothing kept", "a block shows its words and the change since the revision before". Check "counts only a block's current text" in `tests/wordcount.test.ts` with kept revisions and a shows line. Verify `npm test` passes.
- [x] 1.5 Add `revisionMenu(block)` (the selector's entries, newest first, the shown one marked, then "New revision") and `toolbarControls(block)` (which of Changes, Restore, Rename and Delete show). Tests: "the selector lists revisions newest first", "the toolbar's controls follow what the block shows", "a free-write block has no revisions". Verify `npm test` passes.

## 2. The block in the editor and reading view

- [x] 2.1 In `src/writingblocktoolbar.ts`, replace the modes with the selector (an Obsidian `Menu`), the Changes toggle, and the Restore, Rename and Delete icon buttons (`setIcon`, `aria-label`), with the rename and delete-confirm modals (design decision 5). Replace `switchInView`, `switchInEditor` and `switchInFile` with `reviseInView`, `reviseInEditor` and `reviseInFile`, and `onFirstDraftSaved` with `onFirstRevisionKept` (design decision 4). Add the styles to `styles.css` with Obsidian CSS variables. Test `reviseInFile` against the fake vault in `tests/writingblocks.test.ts`: "a revision in a file is applied only if the block is unchanged". Verify `npm test` and `npm run lint` pass.
- [x] 2.2 In `src/writingblockeditor.ts` and `src/writingblockview.ts`, draw the shown revision: Changes marks against `previousText`, a kept revision locked and drawn through `drawBlockBody`, the run folded to "N revisions kept" with the click to open it, and the toolbar's place key (design decision 6). Test: "a kept revision's changes are against the one before it", and the existing "diff marks replaced words as removed then added", "no changes gives no marks", "paragraph breaks change the layout without a mark". Verify `npm test` passes. The drawing is checked by hand in 6.3.
- [x] 2.3 Keep Restore and its undo out of the word log: the block editor treats an undo or redo matching its last revision change as an Inkwell edit (design decision 4). Test: "restoring is not the writer's typing". Verify `npm test` passes.
- [x] 2.4 In `src/blockhost.ts`, replace the mode commands and menu items with "New revision", "Toggle changes", "Show previous revision" and "Show next revision", offered only in a revision block, and "New revision" in the editor menu (design decision 7). Wire `onFirstRevisionKept` to the timer. Verify `npm run build` and `npm run lint` pass. The commands and menu are checked by hand in 6.3.

## 3. The timer

- [x] 3.1 In `src/timerstate.ts` and `src/timer.ts`, rename `afterFirstReview` and `blockReviewed` for the first kept revision, and update comments and tests from Draft and Review to "nothing kept" and "kept". Tests in `tests/timer.test.ts`: "the first revision stops the timer and logs its minutes", "the first revision re-arms when another block is still being drafted", "later revisions leave the timer alone", "a revision in another note leaves the timer alone", "the first revision re-arms with no goal when only free-write is left". Update `tests/timerstate.test.ts`'s blocks to the new format. Verify `npm test` passes.

## 4. Stories and Home

- [x] 4.1 Rewrite `src/revisions.ts` as `draftRevisions` and `keepDraftRevision` (design decision 8). In `src/storyview.ts`, list block revisions, open the draft showing a revision from a row, and replace "Snapshot" with "New revision". Remove the `snapshot-draft` command from `src/main.ts`, and `version: 1` from `createStory` in `src/stories.ts`. Test against the fake vault in a new `tests/revisions.test.ts`: "a story's revisions are its draft block's revisions", "new revision keeps the draft's text as a revision", "a draft with no revision block has no revisions". Verify `npm test` passes.
- [x] 4.2 In `src/contribution.ts`, count kept revisions dated in the period in story drafts outside `Archive` folders (design decision 9). Test in `tests/contribution.test.ts`: "counts the revisions kept in story drafts in the period", replacing the snapshot test. Verify `npm test` passes.
- [x] 4.3 Check that "This became a story" and Promote carry only current text and that Promote's archived draft keeps the whole run. Update `tests/became.test.ts` › "a story starts from the block's current text" and `tests/promote.test.ts` › "scenes hold only current text, and the original draft is archived first" to blocks with kept revisions. Verify `npm test` passes.

## 5. Docs

- [x] 5.1 Update the README: Writing blocks (revisions, the selector, Changes, the three icons, the commands, older first drafts) and Stories (revisions replace snapshots). Update CLAUDE.md: the writing blocks section (revisions, the toolbar, `onFirstRevisionKept`), Short form's tools and progress signal (block revisions, not snapshots), the writing timer ("nothing kept"), Movement, the data model (`draft` loses `version` and `snapshot`), and the contribution table (revisions). Verify both read correctly.
- [x] 5.2 Mark ADR 0009 accepted, set ADR 0006's status to "superseded by 0009", and add 0009 to `openspec/decisions/README.md`. Link ADR 0009 from the writing-blocks spec's Purpose and update the Purpose to describe revisions. Verify `npm run spec` passes.

## 6. Checks

- [x] 6.1 Run `npm run check` and verify it passes with zero lint errors.
- [x] 6.2 Run `npm run deploy:test` and check by hand on desktop and a phone:
  - a new story draft: Revision 1, New revision, typing with edits shown and hidden (the eye icon and its label flip), Revision 2's changes against Revision 1, and the fold "1 revision kept";
  - showing a kept revision: locked, the Restore, Rename and Delete icons, each one's notice or modal, and undo after each in Live Preview;
  - reading view: the selector, Show edits and the icons act on the note;
  - the story panel's Revisions list and its "New revision" button;
  - an exercise: the timer stops and logs on the first New revision and re-arms for Reflection;
  - a note with an older `first-draft` comment reads as revision 1 and is rewritten only on the first action.
- [x] 6.3 Check the word log after typing, a New revision, a Restore and its undo: only the typing is logged.

## Workflow follow-up

- Archive this change with `npx openspec archive block-revisions --skip-specs` once 6.2 and 6.3 pass. Its deltas are already merged into the main specs (during 5.2, so `npm run spec` could check the renamed tests), so archive must not apply them again.
