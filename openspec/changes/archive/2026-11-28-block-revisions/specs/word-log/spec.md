## REMOVED Requirements

### Requirement: What counts as words written
**Reason**: There is no review any more: keeping a revision is what adds hidden text below a block. Restated with kept revisions, and Restore, which changes a block's text without the writer typing.
**Migration**: See "Words written in blocks".

## ADDED Requirements

### Requirement: Words written in blocks
WHEN the writer edits a note in the editor, Inkwell SHALL log the net change in the words of the note's writing blocks, counted as in the writing-blocks "Counting a block's words" requirement, for that note on that day. Words outside writing blocks, and a block's kept revisions, SHALL NOT count. Keeping, showing, restoring, renaming or deleting a revision, and undoing or redoing one, SHALL NOT count.

#### Scenario: Typing in a block
- **GIVEN** a note whose writing blocks hold 100 words
- **WHEN** the writer types 25 words in a block
- **THEN** today's log for that note goes up by 25

Test: tests/writingblocks.test.ts › "typing in a block reports the words added"

#### Scenario: Deleting in a block
- **GIVEN** a note whose writing blocks hold 100 words
- **WHEN** the writer deletes 40 words from a block and types 10
- **THEN** today's log for that note goes down by 30

Test: tests/writingblocks.test.ts › "deleting in a block reports the net change"

#### Scenario: Typing outside a block
- **GIVEN** a note with a writing block
- **WHEN** the writer types 50 words in the note's Reflection section, below the block
- **THEN** the log doesn't change

Test: tests/writingblocks.test.ts › "typing outside a block reports nothing"

#### Scenario: Keeping a revision
- **GIVEN** a block with 200 words and nothing kept
- **WHEN** the writer picks "New revision", which keeps its text below the block
- **THEN** the log doesn't change

Test: tests/writingblocks.test.ts › "keeping a revision isn't counted"

#### Scenario: Restoring a revision
- **GIVEN** a block showing a kept revision 30 words shorter than its current text
- **WHEN** the writer taps Restore, then undoes it
- **THEN** the log doesn't change

Test: tests/writingblocks.test.ts › "restoring is not the writer's typing" [the editor's word report is checked by hand]
