## REMOVED Requirements

### Requirement: Draft mode before review
**Reason**: Draft, Review and Edited are replaced by revisions. A block with nothing kept is revision 1.
**Migration**: See "Kept revisions".

### Requirement: Entering review keeps the first draft
**Reason**: The first draft is now kept revision 1, kept by "New revision" rather than by leaving Draft mode.
**Migration**: See "New revision" and "Older first drafts", which reads blocks reviewed before this change.

### Requirement: Review mode
**Reason**: Review is now the "Show edits" button, and it compares with the revision before, not always the first draft.
**Migration**: See "Showing edits".

### Requirement: Edited mode
**Reason**: Edited is now the current revision with edits hidden.
**Migration**: See "Showing edits".

### Requirement: Draft mode after review
**Reason**: Looking back at the first draft is now showing kept revision 1, and any kept revision can be shown.
**Migration**: See "A kept revision is read-only".

### Requirement: Switching modes
**Reason**: There are no modes. What the block shows is kept in the note's shows line.
**Migration**: See "Showing a revision" and "Show edits and Hide edits".

### Requirement: The first draft is protected
**Reason**: Every kept revision is protected, not only the first draft.
**Migration**: See "Kept revisions are protected" and "Kept revisions are folded".

### Requirement: Missing or damaged first draft
**Reason**: Restated for several kept revisions.
**Migration**: See "Missing or damaged revisions".

### Requirement: Block toolbar
**Reason**: The modes are replaced by the revision selector, the edits button and the revision icons.
**Migration**: See "The block's toolbar" and "Revision icons on the toolbar".

### Requirement: Word counts
**Reason**: Restated to leave out the shows line and every kept revision.
**Migration**: See "Counting a block's words".

### Requirement: Word count on the block
**Reason**: The count follows the revision shown, and the change is against the revision before it.
**Migration**: See "The block's word count".

### Requirement: No review for a free-write block
**Reason**: There is no review: the revision tools are what a free-write block doesn't have.
**Migration**: See "No revisions in a free-write block".

## MODIFIED Requirements

### Requirement: Block format
Inkwell SHALL treat a callout of type `writing` (`> [!writing]`, with an optional title after it) as a writing block, in any note. The block's lines hold the writing as it is now, including lines without `>` that Markdown joins to the callout. The block SHALL be plain Markdown that reads as a callout without Inkwell.

#### Scenario: A writing callout is a writing block
- **GIVEN** a note containing `> [!writing] Opening` followed by `> The chapel door had never had a lock.`
- **WHEN** Inkwell reads the note
- **THEN** it finds one writing block titled "Opening" whose text is "The chapel door had never had a lock."

Test: tests/writingblocks.test.ts › "finds a writing callout and its text"

#### Scenario: A line without > straight after the writing
- **GIVEN** a writing block whose last line is followed directly by a line of text with no `>`
- **WHEN** Inkwell reads the note
- **THEN** that line is part of the block, as Obsidian shows it

Test: tests/writingblocks.test.ts › "includes text straight after a line of writing, as Obsidian shows it"

#### Scenario: Two blocks in one note
- **GIVEN** a note with two writing callouts separated by other text
- **WHEN** Inkwell reads the note
- **THEN** it finds two blocks, each with its own text and what it shows

Test: tests/writingblocks.test.ts › "finds two blocks, each with what it shows"

### Requirement: Comment marks in the writing
IF the current text contains `%%`, THEN Inkwell SHALL refuse "New revision" and Restore and show a notice, leaving the note unchanged.

#### Scenario: Writing that would end the comment early
- **GIVEN** a block whose text contains `%%`
- **WHEN** the writer picks "New revision"
- **THEN** a notice explains why, and the note is unchanged

Test: tests/writingblocks.test.ts › "refuses a new revision when the writing contains %%" [the notice is checked by hand]

### Requirement: Typewriter Mode while writing
WHERE the Typewriter Mode plugin is installed and enabled, WHEN the cursor moves into a block's writing in the focused editor in Live Preview, Inkwell SHALL turn Typewriter Mode on, and WHEN the writer stops writing in a block (the cursor leaves it, another editor takes focus, or the note closes), Inkwell SHALL turn it off. Inkwell SHALL use Typewriter Mode's own enable and disable commands, so its other settings still apply. A block showing a kept revision is not written in.

#### Scenario: Into and out of a block
- **GIVEN** Typewriter Mode installed and enabled
- **WHEN** the writer clicks into a writing block, then clicks below it
- **THEN** Typewriter Mode turns on, then off

Test: tests/writingblocks.test.ts › "knows when the cursor is in a block's writing, and not in a locked one" [the editor and Typewriter Mode are checked by hand]

#### Scenario: Moving between blocks in two editors
- **GIVEN** a block being written in one pane
- **WHEN** the writer clicks into a block in another pane
- **THEN** Typewriter Mode stays on

Test: tests/typewriter-mode.test.ts › "turns Typewriter Mode on entering a block and off leaving it, in either order across editors"

#### Scenario: Typewriter Mode absent
- **GIVEN** Typewriter Mode not installed, or disabled
- **WHEN** the writer enters and leaves a block
- **THEN** nothing happens

Test: tests/typewriter-mode.test.ts › "does nothing when Typewriter Mode isn't installed or enabled"

### Requirement: Moving work up
WHEN the writer runs "This became a story" on an exercise, or "Promote story to long form" on a story, Inkwell SHALL carry each writing block forward as an untimed revision block (`> [!writing|revision]`) holding its current text, with no kept revisions, so the writing keeps counting in its new note. Breaks and headings inside kept revisions SHALL NOT split scenes.

#### Scenario: A story starts from the revised text
- **GIVEN** an exercise whose Work section has a block with kept revisions
- **WHEN** the writer runs "This became a story"
- **THEN** the new draft holds one revision block with the block's current text, and no kept revisions
- **AND** the exercise is unchanged except for `became`

Test: tests/became.test.ts › "a story starts from the block's current text"

#### Scenario: Promoting keeps the first draft out of scenes
- **GIVEN** a story draft with a block whose kept revision 1 contains `***`
- **WHEN** the writer promotes the story
- **THEN** each scene holds one writing block with only current text, split at breaks in the current text only
- **AND** the original draft, with the block and all its kept revisions, is kept in the project's `Archive/`

Test: tests/promote.test.ts › "scenes hold only current text, and the original draft is archived first"

#### Scenario: A promoted story's scenes
- **GIVEN** a short story whose draft holds a revision block
- **WHEN** the writer promotes it to long form
- **THEN** each scene's writing is in a `> [!writing|revision]` block

Test: tests/promote.test.ts › "each scene's text goes in a revision block"

### Requirement: Typing below a block
WHEN the writer types on the blank line straight below a block that has no kept revisions, Inkwell SHALL start the text one line further down, so a blank line keeps it out of the block.

#### Scenario: Typing below a block
- **GIVEN** a block followed by a blank line and a heading
- **WHEN** the writer types on the blank line
- **THEN** the text is on its own line, with a blank line between it and the block, and is not part of the block

Test: tests/writingblocks.test.ts › "typing straight below a block keeps a blank line between"

### Requirement: Reviewed blocks keep revising
IF a block's header names no type and kept revisions, or an older first-draft comment, follow it, THEN Inkwell SHALL treat it as a revision block, so writing revised before block types existed keeps its revisions.

#### Scenario: An older reviewed block
- **GIVEN** a `> [!writing]` block with a `%% writing-block first-draft review` comment below it
- **WHEN** Inkwell reads the note
- **THEN** it's a revision block with kept revision 1, showing the current revision with edits shown

Test: tests/writingblocks.test.ts › "a plain block with a kept first draft is a revision block"

### Requirement: Free-write block
WHILE a block is a free-write block, Inkwell SHALL show its text and let the writer edit it normally, with no revisions: no selector, no edits button, and nothing kept below it. Every editing behaviour of a block (typing, paragraphs, line breaks, leaving the block, its word count) SHALL apply to it unchanged.

#### Scenario: Writing in a free-write block
- **GIVEN** a free-write block in Live Preview
- **WHEN** the writer types two paragraphs, pressing Enter between them
- **THEN** both are paragraphs inside the block, and the note holds only the callout

Test: tests/writingblocks.test.ts › "a free-write block keeps no revisions"

## ADDED Requirements

### Requirement: Kept revisions
Inkwell SHALL keep a revision block's earlier revisions in the same note, below the block, each as an Obsidian comment of its own, oldest first, opening with `%% writing-block revision <N>[ <YYYY-MM-DD>][ <name>]` and closing with a bare `%%`, holding that revision's text. The block's own text SHALL always be the current revision, numbered one more than the highest kept revision. A revision block with nothing kept SHALL be revision 1, and the note SHALL hold only the callout.

#### Scenario: A block with two kept revisions
- **GIVEN** a revision block whose text is "I have come back, and the door is open.", followed by a blank line, `%% writing-block shows current %%`, revision 1 dated 2026-11-12 holding "I have been here before.", and revision 2 dated 2026-11-20 named "Tighter ending" holding "I have come back before."
- **WHEN** Inkwell reads the note
- **THEN** the block has kept revisions 1 and 2, revision 2 is named "Tighter ending", and it shows the current revision, revision 3, "I have come back, and the door is open."

Test: tests/writingblocks.test.ts › "reads a block's kept revisions and what it shows"

#### Scenario: A new revision block
- **WHEN** the writer creates a revision block and types in it
- **THEN** it's revision 1 with nothing kept, and the note holds only the callout

Test: tests/writingblocks.test.ts › "a revision block with nothing kept is revision 1"

### Requirement: The shows line
WHILE a revision block has kept revisions, Inkwell SHALL say what it shows in a shows line one blank line below the block, above the kept revisions: `%% writing-block shows <which>[ changes] %%`, where `<which>` is `current` or a kept revision's number, and `changes` means edits are shown. It SHALL be kept in the note, so the block shows the same after a reload or on another device.

#### Scenario: Reading what's shown
- **GIVEN** a block with kept revisions whose shows line is `%% writing-block shows 1 changes %%`
- **WHEN** Inkwell reads the note
- **THEN** the block shows revision 1, with edits shown

Test: tests/writingblocks.test.ts › "reads a block's kept revisions and what it shows"

### Requirement: New revision
WHEN the writer picks "New revision" in a revision block's selector menu, or runs "New revision" with the cursor in a revision block, Inkwell SHALL keep the current text as the next kept revision, numbered one more than the highest kept, dated today, with no name, and show the current revision. The block's text SHALL be unchanged. The first New revision SHALL also write the shows line, with edits hidden. Undo SHALL reverse it.

#### Scenario: The first draft is kept
- **GIVEN** a revision block with nothing kept, holding "I have been here before.", on 2026-11-12
- **WHEN** the writer picks "New revision"
- **THEN** one blank line below the block are `%% writing-block shows current %%` and revision 1, dated 2026-11-12, holding "I have been here before."
- **AND** the block's text is unchanged, and the selector shows "Revision 2"

Test: tests/writingblocks.test.ts › "the first new revision keeps the text as revision 1"

#### Scenario: Another pass
- **GIVEN** a block with kept revisions 1 and 2, whose current text has since been revised
- **WHEN** the writer picks "New revision"
- **THEN** revision 3 is kept below revision 2 with the current text, the selector shows "Revision 4", and the edits, if shown, show no marks

Test: tests/writingblocks.test.ts › "a new revision is kept after the others, and changes start again"

#### Scenario: From an older revision
- **GIVEN** a block with kept revisions 1 and 2, showing revision 1
- **WHEN** the writer picks "New revision"
- **THEN** revision 3 holds the current text, not revision 1's, and the block shows the current revision

Test: tests/writingblocks.test.ts › "a new revision keeps the current text, whatever is shown"

### Requirement: The revision selector
Inkwell SHALL label a revision block's selector with the revision it shows ("Revision 3"). A tap on it SHALL open a menu listing every revision, newest first: the current one as "Revision <N> · current", and each kept one as "Revision <N>" followed by its date and its name when it has them, with the shown one marked. "New revision" SHALL follow the list.

#### Scenario: The menu
- **GIVEN** a block with kept revision 1 (2026-11-12) and revision 2 (2026-11-20, "Tighter ending"), showing the current revision
- **WHEN** the writer taps the selector
- **THEN** the menu lists "Revision 3 · current" (marked), "Revision 2 · 2026-11-20 · Tighter ending", "Revision 1 · 2026-11-12", then "New revision"

Test: tests/writingblocks.test.ts › "the selector lists revisions newest first" [the menu itself is checked by hand]

### Requirement: Showing a revision
WHEN the writer picks a revision in the selector's menu, or runs "Show previous revision" or "Show next revision" with the cursor in a revision block, Inkwell SHALL show that revision, changing only the shows line. The writing SHALL be unchanged, and undo SHALL reverse the switch. "Show next revision" SHALL NOT be offered while the current revision is shown, nor "Show previous revision" while revision 1 is.

#### Scenario: Picking an older revision
- **GIVEN** a block with kept revisions 1 and 2, showing the current revision
- **WHEN** the writer picks "Revision 1"
- **THEN** the shows line reads `%% writing-block shows 1 %%`, nothing else in the note changes, and the block shows revision 1's text

Test: tests/writingblocks.test.ts › "showing a revision changes only the shows line"

#### Scenario: Previous and next
- **GIVEN** a block with kept revisions 1, 2 and 3, showing the current revision
- **WHEN** the writer runs "Show previous revision" twice, then "Show next revision"
- **THEN** it shows revision 3, then 2, then 3

Test: tests/writingblocks.test.ts › "previous and next step through the revisions"

#### Scenario: Each block keeps its own
- **GIVEN** two revision blocks with kept revisions in one note
- **WHEN** the writer shows revision 1 in the first
- **THEN** the second shows what it showed before

Test: tests/writingblocks.test.ts › "each block keeps what it shows"

### Requirement: A kept revision is read-only
WHILE a block shows a kept revision, Inkwell SHALL show that revision's text in place of the current text, read-only, in Live Preview and in reading view. IF the writer tries to type in it, THEN Inkwell SHALL leave the note unchanged and show a notice to pick the current revision to revise.

#### Scenario: Looking back
- **GIVEN** a block with kept revisions, showing revision 1
- **WHEN** the writer clicks into it and types
- **THEN** revision 1's text shows, typing changes nothing, and the notice shows

Test: tests/writingblocks.test.ts › "typing into a block showing a kept revision is refused" [the notice is checked by hand]

#### Scenario: The end of a locked block
- **GIVEN** a block showing a kept revision
- **WHEN** the cursor arrives at the very end of the block and the writer types
- **THEN** the cursor moves past the block, and typing there is refused, except a line break when the note ends there

Test: tests/writingblocks.test.ts › "the end of a locked block is locked too"

### Requirement: Showing edits
WHILE edits are shown, Inkwell SHALL mark, in the revision the block shows, words added since the revision before it highlighted and words removed struck through, with paragraph breaks unmarked. Before the current revision is the newest kept revision, and the marks SHALL update as the writer types. Before kept revision N is the highest kept revision below N. WHILE they are hidden, the text SHALL show clean. The current revision SHALL be editable either way.

#### Scenario: Edits while revising
- **GIVEN** a block whose newest kept revision is "I have been here before.", showing the current revision with edits shown
- **WHEN** the writer changes "been here" to "come back"
- **THEN** "been here" shows struck through and "come back" shows highlighted

Test: tests/writingblocks.test.ts › "diff marks replaced words as removed then added" [the drawing is checked by hand]

#### Scenario: No changes yet
- **GIVEN** a block that has just had "New revision", with edits shown
- **WHEN** the writer views it
- **THEN** the text shows with no marks

Test: tests/writingblocks.test.ts › "no changes gives no marks"

#### Scenario: Paragraph breaks aren't marked
- **WHEN** with edits shown the writer splits one paragraph into two, or joins two
- **THEN** the block shows the new paragraphs with no mark for the break, and words added or removed around it are still marked

Test: tests/writingblocks.test.ts › "paragraph breaks change the layout without a mark"

#### Scenario: Edits in an older revision
- **GIVEN** kept revision 1 "I have been here before." and revision 2 "I have come back before.", with edits shown
- **WHEN** the writer shows revision 2
- **THEN** "been here" shows struck through and "come back" highlighted, and the text can't be edited

Test: tests/writingblocks.test.ts › "a kept revision's changes are against the one before it"

### Requirement: Show edits and Hide edits
WHEN the writer taps the edits button, or runs "Show or hide edits" with the cursor in a revision block, Inkwell SHALL show or hide the edits, changing only the `changes` word on the shows line, and undo SHALL reverse it. The button SHALL name what a tap does: "Show edits" with an eye icon on clean text, "Hide edits" with a crossed-out eye, marked, while edits show. IF the shown revision has no revision before it, THEN Inkwell SHALL NOT offer it.

#### Scenario: Hiding edits
- **GIVEN** a block showing the current revision with edits shown, and its button reading "Hide edits"
- **WHEN** the writer taps it
- **THEN** the button reads "Show edits", the shows line reads `%% writing-block shows current %%`, nothing else in the note changes, and the text shows with no marks

Test: tests/writingblocks.test.ts › "toggling changes changes only the shows line" [the drawing is checked by hand]

### Requirement: The block's toolbar
Inkwell SHALL show a toolbar across the top of every writing block, in reading view and in Live Preview whether or not the cursor is inside the block. For a revision block it SHALL show the revision selector, then the edits button ("Show edits" or "Hide edits"), then the revision icons; for a free-write block, the label "Free-write", which does nothing when tapped. The host's tools SHALL come after them. Every control SHALL work by tap, on desktop and on a phone.

#### Scenario: The toolbar is always there
- **GIVEN** a revision block in Live Preview
- **WHEN** the writer looks at it with the cursor elsewhere, then clicks into it and types
- **THEN** the toolbar shows above the writing both times, with the shown revision in the selector

Test: none yet [checked by hand in test-vault]

#### Scenario: A block with nothing kept
- **GIVEN** a revision block with no kept revision
- **WHEN** the writer looks at its toolbar
- **THEN** it shows "Revision 1" and the word count, and no edits button and no revision icons

Test: tests/writingblocks.test.ts › "the toolbar's controls follow what the block shows" [the drawing is checked by hand]

#### Scenario: Showing the current revision
- **GIVEN** a block with kept revisions 1 and 2, showing the current revision
- **WHEN** the writer looks at its toolbar
- **THEN** it shows "Revision 3" and the "Show edits" button, and no revision icons

Test: tests/writingblocks.test.ts › "the toolbar's controls follow what the block shows" [the drawing is checked by hand]

#### Scenario: A free-write block's toolbar
- **GIVEN** a free-write block
- **WHEN** the writer looks at its toolbar
- **THEN** it shows "Free-write" and the word count, and no revision selector or edits button

Test: tests/writingblocks.test.ts › "a free-write block has no revisions" [the toolbar's drawing is checked by hand]

### Requirement: Revision icons on the toolbar
WHILE a revision block shows a kept revision, its toolbar SHALL show three icon buttons, Restore, Rename and Delete, labelled "Restore this revision", "Rename this revision" and "Delete this revision" for screen readers and as tooltips. WHILE it shows the current revision, it SHALL show none of them.

#### Scenario: Showing a kept revision
- **GIVEN** a block with kept revisions 1 and 2, showing revision 2
- **WHEN** the writer looks at its toolbar
- **THEN** it shows "Revision 2", the "Show edits" button, and the Restore, Rename and Delete icons

Test: tests/writingblocks.test.ts › "the toolbar's controls follow what the block shows" [the drawing is checked by hand]

### Requirement: Restore a revision
WHEN the writer taps Restore while a block shows a kept revision, Inkwell SHALL keep the current text as the next kept revision, unless it's the same as the highest kept revision, then replace the block's text with the shown revision's text and show the current revision, in one change that undo reverses, and show a notice naming what was kept and what was restored. Restoring, and undoing it, SHALL NOT count as writing in the word log.

#### Scenario: Going back to the first draft
- **GIVEN** a block with kept revisions 1 and 2 and current text "The door is open.", showing revision 1
- **WHEN** the writer taps Restore
- **THEN** revision 3 is kept holding "The door is open.", the block's text is revision 1's, and it shows the current revision, revision 4
- **AND** a notice says revision 3 was kept and revision 1 restored

Test: tests/writingblocks.test.ts › "restoring keeps the current text first, then puts the revision back"

#### Scenario: Nothing new to keep
- **GIVEN** a block whose current text is the same as its highest kept revision, 2, showing revision 1
- **WHEN** the writer taps Restore
- **THEN** no revision is added, and the block's text is revision 1's

Test: tests/writingblocks.test.ts › "restoring doesn't keep the same text twice"

#### Scenario: Restoring isn't writing
- **GIVEN** a block showing a kept revision 30 words shorter than the current text
- **WHEN** the writer taps Restore, then undoes it
- **THEN** the word log doesn't change

Test: tests/writingblocks.test.ts › "restoring is not the writer's typing" [the editor's word report is checked by hand]

### Requirement: Rename a revision
WHEN the writer taps Rename while a block shows a kept revision, Inkwell SHALL ask for a name, filled in with the revision's current name, and write it after the revision's number and date on its opening line, changing nothing else. An empty name SHALL clear it, and line breaks in a name SHALL become spaces. IF the name contains `%%`, THEN Inkwell SHALL refuse it with a notice.

#### Scenario: Naming a revision
- **GIVEN** kept revision 2, dated 2026-11-20, with no name
- **WHEN** the writer taps Rename and enters "Tighter ending"
- **THEN** its opening line reads `%% writing-block revision 2 2026-11-20 Tighter ending`, and the selector's menu shows the name

Test: tests/writingblocks.test.ts › "renaming changes only the revision's opening line" [the prompt is checked by hand]

#### Scenario: Clearing a name
- **GIVEN** kept revision 2 named "Tighter ending"
- **WHEN** the writer taps Rename and clears the name
- **THEN** its opening line reads `%% writing-block revision 2 2026-11-20`

Test: tests/writingblocks.test.ts › "renaming changes only the revision's opening line"

### Requirement: Delete a revision
WHEN the writer taps Delete while a block shows a kept revision, Inkwell SHALL ask the writer to confirm, naming the revision, and IF they confirm, THEN remove that revision's comment and show the current revision. Other kept revisions SHALL keep their numbers. IF it was the only one kept, THEN Inkwell SHALL remove the shows line too. In the editor, undo SHALL reverse the delete.

#### Scenario: Deleting the first of two
- **GIVEN** a block with kept revisions 1 and 2, showing revision 1
- **WHEN** the writer taps Delete and confirms
- **THEN** revision 1's comment is gone, revision 2 is still "Revision 2", and the block shows the current revision, "Revision 3"

Test: tests/writingblocks.test.ts › "deleting a revision keeps the others' numbers"

#### Scenario: Changing your mind
- **GIVEN** a block showing a kept revision
- **WHEN** the writer taps Delete and cancels
- **THEN** the note is unchanged

Test: none yet [checked by hand in test-vault]

#### Scenario: Deleting the only one
- **GIVEN** a block with only kept revision 1, showing it
- **WHEN** the writer taps Delete and confirms
- **THEN** nothing is kept below the block, and it is revision 1

Test: tests/writingblocks.test.ts › "deleting the only revision leaves nothing kept"

### Requirement: Kept revisions are protected
IF an edit in Live Preview would change a block's shows line or kept revisions, or the blank line above them, while the cursor is not inside them, THEN Inkwell SHALL refuse the edit and show a notice. Deleting the whole block with its kept revisions SHALL be allowed, and so SHALL editing them by hand once opened.

#### Scenario: Backspace below the kept revisions
- **GIVEN** a block with kept revisions, and the cursor at the start of the line below them
- **WHEN** the writer presses Backspace
- **THEN** the note is unchanged and a notice explains why

Test: tests/writingblocks.test.ts › "kept revisions can't be edited by accident" [the refusal and notice are checked by hand]

#### Scenario: Typing at their edge
- **GIVEN** the cursor at the very end of the folded revisions (the note ends there)
- **WHEN** the writer types a letter
- **THEN** the note is unchanged and a notice explains why, but Enter adds a line below

Test: tests/writingblocks.test.ts › "typing at the edges of the kept revisions is refused"

### Requirement: Kept revisions are folded
WHILE the cursor isn't inside them, Inkwell SHALL fold a block's shows line and kept revisions in Live Preview to one quiet line, "<N> revisions kept" ("1 revision kept"), which opens only when the writer clicks it. Moving the cursor SHALL pass over it and the blank line above it, never resting at its edges.

#### Scenario: Moving past the kept revisions
- **GIVEN** a block with kept revisions, and the cursor on its last line
- **WHEN** the writer presses the down arrow, then types
- **THEN** the cursor is on the line below the folded revisions, they stay folded, and the typing goes there

Test: tests/writingblocks.test.ts › "the folded revisions are passed over, never opened by moving" [the fold is checked by hand]

### Requirement: Missing or damaged revisions
IF a block's shows line is missing, can't be read, or names a revision that isn't kept, THEN Inkwell SHALL show the current revision with edits hidden. IF a kept revision's opening line can't be read, or the first line holding `%%` after it isn't a bare `%%`, THEN Inkwell SHALL keep only the revisions before it, SHALL NOT read past that line, and SHALL NOT change or remove it.

#### Scenario: Comments deleted by hand
- **GIVEN** a block whose shows line and kept revisions the writer deleted
- **WHEN** the writer views the block
- **THEN** it's revision 1 with nothing kept, showing its current text, editable

Test: tests/writingblocks.test.ts › "missing comments mean nothing is kept"

#### Scenario: Closing line damaged by hand
- **GIVEN** two revision blocks with kept revisions, the first with "x" typed after its revision 2's closing `%%`
- **WHEN** Inkwell reads the note
- **THEN** the first block keeps only revision 1, and the second keeps its own text and revisions

Test: tests/writingblocks.test.ts › "a damaged closing %% keeps only the revisions before it"

#### Scenario: Showing a revision that's gone
- **GIVEN** a shows line reading `%% writing-block shows 4 %%` in a block with kept revisions 1 and 2
- **WHEN** Inkwell reads the note
- **THEN** the block shows the current revision

Test: tests/writingblocks.test.ts › "a shows line naming no kept revision shows the current one"

### Requirement: Older first drafts
IF a block is followed, after one blank line, by a `%% writing-block first-draft <mode>` comment, THEN Inkwell SHALL read it as kept revision 1, with no date, shown as follows: `writing` shows revision 1, `review` the current revision with edits shown, and `edited` the current revision with edits hidden. Inkwell SHALL rewrite it as a shows line and revision 1, keeping its text, only in the writer's first change to that block's revisions or what it shows.

#### Scenario: An older reviewed block
- **GIVEN** a revision block with a `%% writing-block first-draft edited` comment holding "I have been here before."
- **WHEN** Inkwell reads the note
- **THEN** the block has kept revision 1, "I have been here before.", with no date, and shows the current revision with edits hidden

Test: tests/writingblocks.test.ts › "an older first draft reads as revision 1"

#### Scenario: Its first change writes the new format
- **GIVEN** that block, on 2026-11-28
- **WHEN** the writer picks "New revision"
- **THEN** below the block are `%% writing-block shows current %%`, `%% writing-block revision 1` holding "I have been here before.", and revision 2 dated 2026-11-28 holding the current text, and no first-draft comment

Test: tests/writingblocks.test.ts › "an older first draft is rewritten only by the writer's first change"

### Requirement: Counting a block's words
Inkwell's word counts SHALL count a writing block's current text only: not the `[!writing]` header line, the shows line, or any kept revision.

#### Scenario: Counting a block with kept revisions
- **GIVEN** a block with a 5-word title, 10 words of current text, and kept revisions of 12 and 8 words
- **WHEN** Inkwell counts the note's words
- **THEN** the block adds 10

Test: tests/wordcount.test.ts › "counts only a block's current text"

### Requirement: The block's word count
Every writing block's toolbar SHALL show a word count tool with the words in the revision the block shows, counted as in "Counting a block's words", kept up to date while the writer types. WHILE the shown revision has a revision before it, the tool SHALL also show the change in words since that revision.

#### Scenario: Writing a block
- **GIVEN** a revision block with nothing kept, holding "I have come back before." and "Again."
- **WHEN** the toolbar shows
- **THEN** the word count shows 6 words, and it goes up as the writer types

Test: tests/writingblocks.test.ts › "counts the words in a block with nothing kept" [updating while typing is checked by hand]

#### Scenario: Revising the current revision
- **GIVEN** a block whose newest kept revision has 4 words and whose current text has 6
- **WHEN** it shows the current revision
- **THEN** the word count shows 6 words (+2)

Test: tests/writingblocks.test.ts › "a block shows its words and the change since the revision before"

#### Scenario: Showing the first revision
- **GIVEN** a block with kept revisions of 4 and 9 words
- **WHEN** it shows revision 1
- **THEN** the word count shows 4 words, with no change

Test: tests/writingblocks.test.ts › "a block shows its words and the change since the revision before"

### Requirement: No revisions in a free-write block
IF the writer tries to keep a revision, show another revision or show edits in a free-write block, THEN Inkwell SHALL leave the note unchanged. The "New revision", "Show or hide edits", "Show previous revision" and "Show next revision" commands, and "New revision" in the editor menu, SHALL NOT be offered with the cursor in a free-write block.

#### Scenario: Revisions aren't offered
- **GIVEN** the cursor in a free-write block
- **WHEN** the writer opens the command palette or the editor menu
- **THEN** "New revision" isn't there

Test: tests/writingblocks.test.ts › "revision tools change nothing in a free-write block" [the commands and menu are checked by hand]
