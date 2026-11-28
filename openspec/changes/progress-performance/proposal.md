# Proposal

## Why

Inkwell's progress numbers are worked out again from scratch far more often than anything changes. Each autosave while the writer types (about every 2 seconds) sets off work across the vault:

- **The status bar** refreshes after any `modify` or metadata change anywhere in the vault, including the word log's own flushes. In a project, each refresh reads and counts every scene (`projectWords`).
- **The story panel** redraws on every change inside the open story or project. For a project it counts every scene twice (once for the progress bar, once for the scene list), and walks every Markdown file in the vault four times to list characters, locations, notes and research.
- **Home's eight live blocks** each redraw after a change in any Inkwell folder, and the word log folder is one of them, so every flush redraws them too. "Pick up where you left off" reads and counts every scene of every project in progress. Three blocks each walk every note's metadata (`allNotes`), and every word-log read walks every Markdown file to find the log notes.

With today's vault none of this shows. With a 150-scene novel, a few hundred practice notes and Home open in a tab, the same autosave means hundreds of reads and full word counts every few seconds, while the writer is typing. On a phone that's slower typing and a warmer battery. Design principle 1 puts the plain experience of writing ahead of any feature, and this should be fixed before long projects are big, not after.

## What Changes

- **Word counts are cached per note**, in memory, until the note changes. A change to one scene means one read and one count, not one per scene.
- **The status bar refreshes only for changes that can move its number:** a note in the active story or project. It never refreshes for the word log.
- **The story panel counts each scene once per redraw** and lists a project's folders from those folders, not by walking the vault.
- **Home's blocks share one snapshot of note metadata** per burst of changes, and the blocks that show no words (the inbox and the prompt) no longer redraw when the word log is written.
- **The word log finds its notes from its own folder**, not by walking the vault.
- **A way to check it:** a dev script that fills `test-vault/` with a large project and a few thousand notes, and tests that count reads against the fake vault.

Nothing the writer sees changes: the same numbers, in the same places, as fast or faster.

Out of scope:
- **Keeping the cache between sessions** (in settings, local storage or a note). An in-memory cache rebuilds in one pass at startup, and a stored cache would be one more thing to keep in step with sync.
- **Changing what is counted or how.** `countWords` and the word log stay as they are.
- **Background workers or splitting work across frames.** Not needed once the repeated work is gone. Revisit only if a measured case still stalls typing.
- **Timing targets in CI.** Read counts are tested, since they're exact. Timings are checked by hand on the big test vault.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None. No requirement changes. Every number stays the same, so the change sets `skip_specs: true`.

## Impact

- **Constitution:** serves design principle 1 (the plain experience of writing, on desktop and phone, comes before any feature) and principle 6 (Home stays live without costing the writer anything). Tenets: mobile from day one (phones gain the most), plain notes (the cache lives only in memory and nothing is written to notes or settings), each mode as light as its purpose (long form's structure no longer slows practice down).
- **ADRs:** none touched, and no new one. The cache is internal and can be removed without changing any note, setting or number.
- **Code:** a new `src/wordcache.ts`; its users in `src/stories.ts`, `src/projects.ts`, `src/storyview.ts`, `src/revisions.ts`, `src/blockhost.ts` and `src/homeblocks.ts`; the status bar's refresh in `src/main.ts`; the shared notes snapshot in `src/contribution.ts`; `logFiles` in `src/wordlogstore.ts`.
- **Tests:** a new `tests/wordcache.test.ts`, plus read-count tests in `tests/home.test.ts`, `tests/wordlogstore.test.ts` and `tests/contribution.test.ts`. The fake vault (`tests/helpers/fake-app.ts`) gets read counters and `getFolderByPath`/`recurseChildren` if they're missing.
- **Dev tooling:** `scripts/make-big-vault.mjs` and `npm run big-vault`, writing only into the gitignored `test-vault/`.
- **Docs:** CLAUDE.md (a rule: count a note's words through the cache, never `cachedRead` and `countWords` directly), README's Development section (the big-vault script).
