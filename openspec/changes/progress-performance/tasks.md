# Tasks

## 1. Measure first

- [ ] 1.1 Add `scripts/make-big-vault.mjs` and `npm run big-vault` (design decision 7): it writes the large project, practice notes and other notes into `test-vault/`, and refuses any other folder. Run it, deploy with `npm run deploy:test`, and write down in this task how long typing in a scene feels and what the developer tools' Performance panel shows per autosave, with Home and the story panel open. Verify that the script refuses a path outside `test-vault/`.
- [ ] 1.2 Add a read counter to the fake vault in `tests/helpers/fake-app.ts` (and `getFolderByPath`/`recurseChildren` if missing). Verify the existing tests still pass with `npm test`.

## 2. The word-count cache

- [ ] 2.1 Add `WordCounts` in `src/wordcache.ts` (design decision 1) with the reader passed in, and create `plugin.wordCounts` in `onload` with its delete, rename and modify handlers. Test in a new `tests/wordcache.test.ts`: "a second count of an unchanged note doesn't read it", "a changed note is read again", "a renamed note keeps its count", "a deleted note is dropped", "the cached count equals countWords". Verify `npm test` passes.
- [ ] 2.2 Count through the cache in `storyProgress`, `projectWords`, `revisions.ts` and `hasWritingBlock`. Test in `tests/home.test.ts` against the fake vault: "editing one scene re-reads only that scene", and that story and project progress equal the uncached numbers. Verify `npm test` passes.

## 3. Fewer refreshes

- [ ] 3.1 Move the story panel's `mine` check to a shared `inActivePiece` and use it for the status bar's `modify` and `changed` handlers in `src/main.ts`, skipping the word log folder (design decision 2). Test: "a change outside the active piece doesn't refresh the status bar", "a word-log flush doesn't refresh the status bar". Verify `npm test` passes.
- [ ] 3.2 In `src/storyview.ts`, count each scene once per redraw through the cache and list Characters, Locations, Notes and Research from their folders (design decision 3). Test: "the story panel counts each scene once", and that its lists match what the vault walk gave. Verify `npm test` passes.
- [ ] 3.3 Share one `allNotes` snapshot, cleared by vault and metadata events, and let `LiveBlock` take whether it redraws for word-log changes, with `inkwell-inbox` and `inkwell-prompt` opting out (design decision 4). Test in `tests/contribution.test.ts`: "blocks that redraw together walk the notes once", "a word-log flush doesn't redraw the inbox block", "a word-log flush redraws the words block". Verify `npm test` passes.
- [ ] 3.4 List the word log's notes from its folder in `WordLogStore.logFiles` (design decision 5). Test in `tests/wordlogstore.test.ts`: "the word log finds its notes without walking the vault", and that rows from every device are still read. Verify `npm test` passes.

## 4. Check by hand

- [ ] 4.1 With the big test vault from 1.1, deploy and repeat the measurement on desktop and on a phone. Write the before and after in this task. Check that the status bar, story panel and Home show the same numbers as before the change, including after renaming a scene and after a sync from the other device.

## 5. Docs and checks

- [ ] 5.1 No README change for writers: nothing they see changes. Add `npm run big-vault` to the README's Development section. Add a CLAUDE.md rule: count a note's words through `plugin.wordCounts`, never with `cachedRead` and `countWords` directly, and don't walk `getMarkdownFiles()` in code that runs on vault changes. Verify both read correctly.
- [ ] 5.2 Run `npm run check` and verify it passes with zero lint errors.

## Workflow follow-up

- Archive once built: `npx openspec archive progress-performance`.
