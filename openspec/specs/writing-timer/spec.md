# writing-timer Specification

## Purpose
The writing timer measures how long the writer actually spends writing: in exercises and journal entries, and in any block whose header asks for a timer (`timer`), in any note. The day and lifetime levels of progress can then show minutes written. Exercises have a time goal; the journal and free-writing don't. It is built to be forgotten: it starts when you type, pauses when you stop, and logs minutes to the note.

Decisions behind this spec: [ADR 0003](../../decisions/0003-timer-state-in-device-local-storage.md), [ADR 0009](../../decisions/0009-block-revisions-are-numbered-comments.md) (timing follows the revision a block shows).

## Requirements

### Requirement: One timer at a time
Inkwell SHALL keep at most one writing timer, tied to exactly one note.

#### Scenario: A new exercise replaces a timer in use
- **GIVEN** a timer with time on it for exercise A
- **WHEN** the writer creates exercise B, by any route (new exercise, random prompt, drill, resource)
- **THEN** the minutes for exercise A are logged to exercise A
- **AND** a new timer is armed for exercise B

Test: none yet

#### Scenario: Opening a note never replaces a timer in use
- **GIVEN** a timer with time on it for exercise A
- **WHEN** the writer opens an existing exercise B or today's journal
- **THEN** the timer for exercise A is unchanged

Test: none yet

#### Scenario: A timer with no time on it is replaced
- **GIVEN** a timer armed for exercise A that has not started
- **WHEN** the writer opens exercise B
- **THEN** the timer is armed for exercise B instead

Test: none yet

### Requirement: Manual start
WHEN the writer runs "Start or pause writing timer" in an exercise, a journal, or a note with a timed block, and no timer exists, Inkwell SHALL start a timer for that note right away, whether or not "Time practice writing" is on, with the goal "The goal is for revising" gives it.

#### Scenario: Starting by command
- **GIVEN** no timer, with an exercise open
- **WHEN** the writer runs "Start or pause writing timer"
- **THEN** a running timer is created for the exercise with its `minutes` as the goal

Test: none yet

### Requirement: Start on first keystroke
WHEN the writer types in the note an armed timer belongs to, Inkwell SHALL start the timer at that keystroke. Typing in any other note SHALL NOT affect the timer. WHILE the note is timed by block, only typing in the writing of a timed block open for writing (a timed free-write block, or a timed revision block showing its current revision) SHALL start it.

#### Scenario: First keystroke starts the clock
- **GIVEN** a timer armed for an exercise
- **WHEN** the writer types in it, and two minutes pass
- **THEN** the timer shows two minutes

Test: tests/timerstate.test.ts › "starts armed with no time, and the first keystroke starts it"

#### Scenario: First keystroke in the block starts the clock
- **GIVEN** a timer armed for an exercise with a timed revision block in Draft
- **WHEN** the writer reads the prompt, then types in the block, and two minutes pass
- **THEN** the timer shows two minutes, counted from the first keystroke in the block

Test: tests/timerstate.test.ts › "drafting in a block starts the timer"

### Requirement: Idle pause
WHILE the timer is running, IF no keystroke has landed for the idle setting's number of minutes, THEN Inkwell SHALL pause the timer and count time only up to the last keystroke. An idle setting of 0 SHALL turn idle pausing off.

#### Scenario: Silence pauses and the silence is not counted
- **GIVEN** a running timer with idle set to 5 minutes, and the last keystroke at 3 minutes
- **WHEN** 6 minutes pass with no typing
- **THEN** the timer is paused by idleness and shows 3 minutes, however long it then stays paused

Test: tests/timerstate.test.ts › "idle pause counts only up to the last keystroke"

#### Scenario: Idle pausing off
- **GIVEN** idle set to 0
- **WHEN** an hour passes with no typing
- **THEN** the timer keeps running

Test: tests/timerstate.test.ts › "does not pause by itself when idle pausing is off"

### Requirement: Resume on typing
WHEN the writer types in the timed note while the timer is paused by idleness, Inkwell SHALL resume it. IF the writer paused the timer themselves, THEN typing SHALL NOT resume it. WHILE the note is timed by block, only typing in the writing of a timed block open for writing (a timed free-write block, or a timed revision block showing its current revision) SHALL resume it.

#### Scenario: Idle pause resumes, a chosen pause does not
- **WHEN** the writer types after an idle pause
- **THEN** the timer runs again
- **WHEN** the writer types after pausing the timer from its menu or command
- **THEN** the timer stays paused

Test: tests/timerstate.test.ts › "typing resumes an idle pause but not a pause you chose"

#### Scenario: Time across pauses adds up
- **GIVEN** a timer that ran 2 minutes, was paused, then resumed
- **WHEN** it runs 3 more minutes
- **THEN** it shows 5 minutes

Test: tests/timerstate.test.ts › "adds up separate running stretches"

#### Scenario: Reflecting after an idle pause doesn't resume
- **GIVEN** a timer for an exercise with a timed block, paused by idleness, whose reflection is plain text outside any block (as in exercises made before block types)
- **WHEN** the writer types in the reflection
- **THEN** the timer stays paused

Test: tests/timerstate.test.ts › "typing outside a Draft block is not drafting" [the pure check; resuming itself is covered by "typing resumes an idle pause but not a pause you chose"]

### Requirement: Goal reached
WHEN the timer reaches its goal, Inkwell SHALL show a notice once for that timer and keep the timer running.

#### Scenario: Goal notice appears once
- **GIVEN** a running timer with a 10-minute goal
- **WHEN** it reaches 10 minutes, and keeps running
- **THEN** a "Time's up" notice appears once and does not repeat

Test: tests/timerstate.test.ts › "reports the goal once"

### Requirement: Reset and discard
WHEN the writer resets the timer, Inkwell SHALL set it back to zero, armed for the same note, with the goal unreported. WHEN the writer discards the timer, Inkwell SHALL remove it without logging.

#### Scenario: Reset
- **WHEN** the writer resets a running timer
- **THEN** it is armed with no time and starts again on the next keystroke

Test: tests/timerstate.test.ts › "reset goes back to armed with no time and the goal unreported"

### Requirement: Logging minutes
WHEN the writer stops the timer, Inkwell SHALL add the time, rounded to whole minutes, to the timed note's `writing_min` frontmatter field, adding to any value already there. For a note that isn't a journal or an exercise, Inkwell SHALL write `writing_min` only IF the note already has that field, and otherwise SHALL only say how long the writer wrote. IF the rounded time is under one minute, THEN Inkwell SHALL log nothing and say so.

#### Scenario: Rounded minutes are added
- **GIVEN** a note with `writing_min: 10` and a timer showing 2 minutes 36 seconds
- **WHEN** the writer stops the timer
- **THEN** the note has `writing_min: 13` and a notice says 3 minutes were logged

Test: tests/timerstate.test.ts › "logs whole minutes, rounded" (rounding only; adding to the note: none yet)

#### Scenario: Under a minute
- **GIVEN** a timer showing 20 seconds
- **WHEN** the writer stops it
- **THEN** the note is unchanged and a notice says nothing was logged

Test: tests/timerstate.test.ts › "logs whole minutes, rounded" (rounding only)

#### Scenario: A note without writing_min
- **GIVEN** a character note with a timed free-write block and no `writing_min` field, and its timer showing 6 minutes
- **WHEN** the writer stops the timer
- **THEN** the note's frontmatter is unchanged, and a notice says 6 minutes were written

Test: tests/timer.test.ts › "stopping in a note without writing_min leaves its frontmatter alone"

#### Scenario: A note with an empty writing_min
- **GIVEN** a note with a timed block and `writing_min:` with no value, and its timer showing 4 minutes
- **WHEN** the writer stops the timer
- **THEN** the note has `writing_min: 4`

Test: tests/timer.test.ts › "stopping in a note with an empty writing_min fills it in"

### Requirement: Survives backgrounding and reloads
Inkwell SHALL keep time as timestamps, so that a phone putting Obsidian in the background does not lose or add time. IF Obsidian closes while the timer is running, THEN on the next load Inkwell SHALL restore it paused by idleness, counting only up to the last keystroke.

#### Scenario: Reload with a running timer
- **GIVEN** a running timer whose last keystroke was at 4 minutes
- **WHEN** Obsidian is closed and opened an hour later
- **THEN** the timer is paused by idleness and shows 4 minutes

Test: tests/timerstate.test.ts › "restore after a reload counts a running timer only up to the last keystroke"

### Requirement: Each device times its own writing
Inkwell SHALL store the timer on the device only, never in synced settings or notes, so that each device has its own timer. IF the stored value is not a valid timer, THEN Inkwell SHALL ignore it. WHEN a timer from an older version is found in the synced settings file, Inkwell SHALL adopt it only if this device has no timer.

#### Scenario: Invalid stored value
- **WHEN** device storage holds a value that is not shaped like a timer
- **THEN** Inkwell starts with no timer

Test: tests/timerstate.test.ts › "only accepts stored values shaped like a timer"

### Requirement: Follows its note
WHEN the timed note is renamed or moved, Inkwell SHALL keep the timer on it. WHEN the timed note is deleted, Inkwell SHALL discard the timer and say so.

#### Scenario: Timed note deleted
- **WHEN** the writer deletes the timed note
- **THEN** the timer is gone and a notice says it was discarded

Test: none yet

### Requirement: Where the timer shows
Inkwell SHALL show the timer as a header button on the timed note, with the time and a menu (start, pause or resume, reset, stop and log minutes, open timed note, discard), unless the note is timed by block. WHERE a status bar exists (desktop), Inkwell SHALL also show it there. The time SHALL read `m:ss`, or `h:mm:ss` past an hour.

#### Scenario: Mobile
- **GIVEN** Obsidian on a phone, which has no status bar
- **WHEN** a timer exists for the open note, a journal or an exercise with no block
- **THEN** the header button is the timer's only UI, and it gives the full menu

Test: none yet

#### Scenario: Clock format
- **WHEN** the timer shows 65 seconds, or 1 hour 2 minutes 5 seconds
- **THEN** it reads `1:05`, or `1:02:05`

Test: tests/timerstate.test.ts › "formats the clock"

### Requirement: Block timing
WHILE a note has a timed block (`timer` in its header), Inkwell SHALL time it by block: only keystrokes in the writing of a timed block open for writing (a timed free-write block, or a timed revision block showing its current revision, whatever it has kept) SHALL count as typing for the timer. Journals and exercises with no timed block SHALL be timed as a whole note, and other notes SHALL NOT be timed.

#### Scenario: Typing outside the block doesn't start the timer
- **GIVEN** a timer armed for an exercise with a timed revision block with nothing kept
- **WHEN** the writer types in the exercise's prompt or notes, outside the block
- **THEN** the timer stays armed with no time

Test: tests/timerstate.test.ts › "typing outside a Draft block is not drafting"

#### Scenario: Typing in a block showing a kept revision doesn't count
- **GIVEN** a running timer for an exercise with two timed revision blocks, one showing a kept revision and one showing its current revision
- **WHEN** the writer types only in the block showing a kept revision until the idle time passes
- **THEN** the timer pauses by idleness, counting only up to the last keystroke in the other block

Test: tests/timerstate.test.ts › "typing in a block showing a kept revision doesn't count"

#### Scenario: Two Draft blocks share the note's timer
- **GIVEN** an exercise with two timed revision blocks with nothing kept, and a timer armed for it
- **WHEN** the writer types two minutes in the first block, then three in the second
- **THEN** the one timer shows five minutes, and both blocks' toolbars show it

Test: tests/timerstate.test.ts › "drafting in either of two blocks counts" [both toolbars showing it: checked by hand]

#### Scenario: A journal is still timed as a whole note
- **GIVEN** a timer armed for today's journal, which has no writing block
- **WHEN** the writer types anywhere in it
- **THEN** the timer starts

Test: tests/timerstate.test.ts › "a journal or an exercise without a block is timed as a whole note"

#### Scenario: A block in a draft gets no timer
- **GIVEN** a story draft (`type: draft`) whose block has no `timer` in its header
- **WHEN** the writer types in the block
- **THEN** no timer is armed or started, and the block's toolbar shows no timer

Test: tests/timerstate.test.ts › "an untimed block gets no timer"

#### Scenario: Work and reflection share the timer
- **GIVEN** an exercise with a timed revision block in Work and a timed free-write block in Reflection, and a timer armed for it
- **WHEN** the writer types five minutes in Work, then three in Reflection
- **THEN** the one timer shows eight minutes, and both blocks' toolbars show it

Test: tests/timerstate.test.ts › "drafting and free-writing in one note share its timer"

#### Scenario: Any note with a timed block
- **GIVEN** a character note with a `> [!writing|timer]` block
- **WHEN** Inkwell works out how to time it
- **THEN** it's timed by block

Test: tests/timerstate.test.ts › "a note with a timed block is timed by block"

### Requirement: Arming a timer
WHERE "Time practice writing" is on, WHEN the writer creates an exercise, opens an exercise, or opens today's journal, Inkwell SHALL arm the timer for that note: with the exercise's `minutes` as its goal, or no goal for a journal. A goal of 0 means no goal, and a negative goal SHALL be treated as 0. IF the exercise has timed blocks and none of them is open for writing (each shows a kept revision), THEN Inkwell SHALL NOT arm a timer for it on opening.

#### Scenario: Opening today's journal arms it with no goal
- **GIVEN** no timer
- **WHEN** the writer opens today's journal
- **THEN** a timer is armed for the journal with no goal, showing "Ready"

Test: tests/timer.test.ts › "opening today's journal arms a timer with no goal"

#### Scenario: Negative goal
- **WHEN** a timer is armed with a goal of -5 minutes
- **THEN** its goal is 0

Test: tests/timerstate.test.ts › "never takes a negative goal"

#### Scenario: Auto-start off
- **GIVEN** "Time practice writing" is off
- **WHEN** the writer creates an exercise
- **THEN** no timer is armed

Test: none yet

#### Scenario: An exercise showing only kept revisions
- **GIVEN** no timer, and an exercise whose only block is a timed revision block showing a kept revision
- **WHEN** the writer opens it
- **THEN** no timer is armed

Test: tests/timerstate.test.ts › "an exercise whose timed blocks all show kept revisions has nothing to write"

### Requirement: The goal is for revising
Inkwell SHALL give an exercise's timer its `minutes` goal only while a timed revision block in it has nothing kept. Otherwise the timer SHALL have no goal.

#### Scenario: An exercise with only its reflection left
- **GIVEN** no timer, and an exercise with a 10-minute goal whose Work block has a kept revision and whose Reflection is a timed free-write block
- **WHEN** the writer opens it
- **THEN** a timer is armed for it with no goal, showing "Ready"

Test: tests/timerstate.test.ts › "the goal applies only while a timed revision block is being drafted"

### Requirement: Starting in a timed block
WHERE "Time practice writing" is on, WHEN the writer types in a timed block open for writing (a timed free-write block, or a timed revision block showing its current revision) and no timer has time on it, Inkwell SHALL start a timer for that note at that keystroke, with the goal "The goal is for revising" gives it. A timer for another note that has time on it SHALL be left alone, and the keystroke SHALL NOT start one.

#### Scenario: Free-writing in any note
- **GIVEN** no timer, and a character note with a `> [!writing|timer]` block
- **WHEN** the writer types in the block
- **THEN** a running timer for the character note starts at that keystroke, and the block's toolbar shows it

Test: tests/timerstate.test.ts › "a keystroke in a timed block starts a timer when none is in use"

#### Scenario: Another note's timer in use
- **GIVEN** a running timer for exercise A
- **WHEN** the writer types in a timed block in another note
- **THEN** the timer for exercise A is unchanged, and no timer starts for the other note

Test: tests/timerstate.test.ts › "a keystroke in a timed block leaves another note's timer alone"

### Requirement: Keeping a revision ends a pass's timing
WHEN a block in the timed note keeps a revision ("New revision"), Inkwell SHALL stop the timer and log its minutes to `writing_min`, as stopping does. IF a timed block in the note is then open for writing, THEN Inkwell SHALL arm a new timer for the next pass, with the goal "The goal is for revising" gives it. Showing a revision, showing or hiding edits, Restore, Rename and Delete SHALL NOT touch the timer.

#### Scenario: The first revision logs the minutes
- **GIVEN** an exercise with `writing_min: 5`, one timed revision block with nothing kept, and its timer showing 12 minutes 10 seconds
- **WHEN** the writer picks "New revision" on the block's toolbar
- **THEN** the exercise has `writing_min: 17`, a notice says 12 minutes were logged, and a timer is armed for the next pass with no goal, showing "Ready"

Test: tests/timer.test.ts › "the first revision stops the timer and logs its minutes"

#### Scenario: Every revision logs its pass
- **GIVEN** an exercise with `writing_min: 5`, a timed revision block with revision 1 kept, showing its current revision, and its timer showing 6 minutes
- **WHEN** the writer picks "New revision" again
- **THEN** the exercise has `writing_min: 11`, and a timer is armed for the next pass with no goal

Test: tests/timer.test.ts › "every new revision logs its pass"

#### Scenario: Another block still being drafted
- **GIVEN** an exercise with two timed revision blocks with nothing kept, a 10-minute goal, and a running timer
- **WHEN** the writer keeps a revision of the first block
- **THEN** the minutes are logged, and a timer is armed for the exercise with a 10-minute goal, showing "Ready · 10 min"

Test: tests/timer.test.ts › "the first revision re-arms when another block is still being drafted"

#### Scenario: Looking back doesn't touch the timer
- **GIVEN** a block with a kept revision, and a timer armed for the exercise
- **WHEN** the writer shows revision 1, shows its edits, and goes back to the current revision
- **THEN** the timer is unchanged

Test: tests/timer.test.ts › "showing a revision or its edits leaves the timer alone"

#### Scenario: A revision in a note the timer isn't on
- **GIVEN** a running timer for exercise A
- **WHEN** the writer keeps a revision of a block in exercise B
- **THEN** the timer for exercise A is unchanged

Test: tests/timer.test.ts › "a revision in another note leaves the timer alone"

#### Scenario: The next pass has no goal
- **GIVEN** an exercise with a 10-minute goal, a timed revision block in Work, a timed free-write block in Reflection, and a running timer
- **WHEN** the writer keeps the first revision of the Work block
- **THEN** the minutes are logged, and a timer is armed for the exercise with no goal, showing "Ready"

Test: tests/timer.test.ts › "after the first revision, the next pass has no goal"

### Requirement: The timer on the block's toolbar
WHILE the timed note is timed by block, Inkwell SHALL show the timer in the toolbar of each of its timed blocks open for writing, as the elapsed time and, with a goal, a ring that fills toward it, full at the goal and after. A tap on it SHALL open the timer's menu. WHILE a note with a timed block open for writing has no timer, those blocks' toolbars SHALL offer to start one.

#### Scenario: The timer in the block's toolbar
- **GIVEN** a running timer with a 10-minute goal for an exercise with a block with nothing kept
- **WHEN** the timer shows 2 minutes 30 seconds
- **THEN** the block's toolbar shows `2:30` and a ring a quarter full, the note has no timer header button, and on desktop the status bar shows the timer too

Test: tests/timerstate.test.ts › "goal progress is the share of the goal written" [the ring's share; the toolbar and header button checked by hand]

#### Scenario: No goal, no ring
- **GIVEN** a running timer with no goal for an exercise with a block with nothing kept
- **WHEN** the writer looks at the block's toolbar
- **THEN** it shows the elapsed time with no ring

Test: tests/timerstate.test.ts › "goal progress is the share of the goal written" [no goal gives no progress]

#### Scenario: Past the goal
- **GIVEN** a running timer with a 10-minute goal
- **WHEN** it reaches 14 minutes
- **THEN** the ring stays full and the time keeps counting

Test: tests/timerstate.test.ts › "goal progress is the share of the goal written" [capped at full]

#### Scenario: A kept revision shows no timer
- **GIVEN** an exercise with two timed revision blocks, one showing a kept revision and one showing its current revision, and a timer for it
- **WHEN** the writer looks at both toolbars
- **THEN** only the toolbar of the block showing its current revision shows the timer

Test: none yet [checked by hand in test-vault]

#### Scenario: Starting from the toolbar
- **GIVEN** no timer, with "Time practice writing" off, and an exercise with a block with nothing kept
- **WHEN** the writer taps the timer in the block's toolbar and picks "Start now"
- **THEN** a running timer is created for the exercise with its `minutes` as the goal

Test: none yet [checked by hand in test-vault]

#### Scenario: Another note's timer
- **GIVEN** a running timer for exercise A
- **WHEN** the writer opens exercise B, which has a block with nothing kept
- **THEN** B's block toolbar shows no timer, and the status bar still shows A's

Test: none yet [checked by hand in test-vault]
