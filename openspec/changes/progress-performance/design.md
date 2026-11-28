# Design

## Context

See proposal.md for why. Today:
- `storyProgress` (`src/stories.ts`) counts the draft with `countWords(await vault.cachedRead(draft))` on every call. `projectWords` (`src/projects.ts`) does the same for every scene. `cachedRead` saves the disk read but still copies the text, and `countWords` walks all of it.
- `main.ts` calls `refreshStatusBar` (debounced 1 s) on every `vault.on("modify")` and `metadataCache.on("changed")` in the vault, and undebounced on `active-leaf-change`.
- `StoryView.render` (`src/storyview.ts`, debounced 500 ms on changes inside the open piece) calls `projectProgress` and then `cachedRead`, `countWords` and `findBlocks` again for each scene. `filesUnder` filters `vault.getMarkdownFiles()` for each of four folders.
- `LiveBlock` (`src/homeblocks.ts`) redraws each Home block (debounced 800 ms) on create, delete, rename and metadata changes in any Inkwell folder, including `folders.wordLog`. `inkwell-in-progress` calls `storyProgress`/`projectProgress` for every listed piece. `allNotes` (`src/contribution.ts`) walks `getMarkdownFiles()` and the metadata cache, and is called by three blocks.
- `WordLogStore.logFiles` (`src/wordlogstore.ts`) filters `getMarkdownFiles()` on every `rows()` call. The rows themselves are already cached per log note by `mtime`.

## Goals / Non-Goals

**Goals:**
- After a change to one note, Inkwell reads and counts at most that note again.
- No full-vault walk in any path that runs on a change while the writer types.
- Every number is exactly what it is today. Each optimisation is tested against the uncached result.

**Non-Goals:**
- No change to when the word log flushes, or to what the blocks show.
- No persistence of anything new.

## Decisions

### 1. One word-count cache, keyed by path, `mtime` and `size`
`WordCounts` (`src/wordcache.ts`) holds `path → { mtime, size, words, hasBlock }` and nothing else: no text. `get(file)` returns the entry if `mtime` and `size` match `file.stat`, and otherwise reads with `cachedRead`, counts with the existing `countWords` and `findBlocks`, and stores the result. `vault.on("delete")` drops an entry and `vault.on("rename")` moves one. `modify` needs no handler, since `mtime` changes, but drops the entry anyway so a write in the same millisecond can't be missed. It's created in `onload` as `plugin.wordCounts`, and it replaces every direct `countWords(await cachedRead(…))` in `storyProgress`, `projectWords`, the story panel's scene list, `revisions.ts` and `hasWritingBlock`.

The cache logic is a class with the reader passed in, so `tests/wordcache.test.ts` can count reads with no vault at all.

*Alternatives:* caching whole progress results per piece, which is harder to invalidate (a scene's frontmatter, the hub's target, a renamed scene); keeping counts in frontmatter, which writes to notes and syncs on every edit; no cache and only fewer refreshes, which still recounts a whole novel each time.

### 2. The status bar refreshes only for its own piece
A shared `inActivePiece(plugin, path)` says whether a path is in the active story's or project's folder (what `StoryView`'s `mine` does today, moved out so both use it). `modify` and `changed` refresh the status bar only when it's true, and never for a path in the word log folder. `active-leaf-change` stays undebounced, but with the cache it's one lookup per piece.

### 3. The story panel counts once and lists from folders
`renderProject` gets each scene's `{ words, hasBlock }` from the cache once, and uses the sum for the progress bar instead of calling `projectProgress` separately. `filesUnder(path)` uses `vault.getFolderByPath(path)` and `Vault.recurseChildren`, sorted by `mtime` as now, instead of filtering `getMarkdownFiles()`.

### 4. Home shares one metadata snapshot, and words-only redraws
`allNotes` becomes a snapshot cached on the plugin and cleared by `create`, `delete`, `rename` and metadata `changed` events, so the blocks that redraw after one change share one walk. `LiveBlock` takes whether it redraws for word-log changes. The blocks that show no words (`inkwell-inbox`, `inkwell-prompt`) ignore the word log folder, and the rest redraw for it as now. `inkwell-in-progress` gets its counts from the cache (decision 1), so its redraw costs one count for the note that changed.

### 5. The word log lists its own folder
`logFiles` walks `vault.getFolderByPath(wordLog)` with `recurseChildren` (each device's subfolder holds its month notes) instead of filtering every Markdown file.

### 6. Mobile and sync
A change that arrives by sync fires the same vault events and changes `mtime`, so its counts are read again, and the numbers on every device stay what they are today. Nothing is stored. The cache fills as notes are first counted, so the first Home draw after startup costs what it costs now, and later ones cost only what changed. Phones gain the most, since that's where reads and counts are slowest.

### 7. Checking it
- **Tests that count reads** against the fake vault (it gets a read counter): "editing one scene re-reads only that scene", "a change outside the active piece doesn't refresh the status bar", "a word-log flush doesn't redraw the inbox block", "the story panel counts each scene once", "the word log finds its notes without walking the vault".
- **Equality tests:** for each changed function, the cached result equals the uncached one on the same fake vault, including after a rename and a delete.
- **A big test vault:** `npm run big-vault` runs `scripts/make-big-vault.mjs`, which writes a 150-scene project (about 1,500 words a scene, each in a writing block), 300 exercises and journals, and 3,000 other notes into `test-vault/`. It refuses any folder other than `test-vault/` and never touches a real vault. Typing in a scene with Home and the story panel open is checked by hand before and after, on desktop and on a phone, with the Performance panel in developer tools on desktop.

## Risks / Trade-offs

- [A stale count if a note changes without `mtime` or `size` changing] → The `modify` handler also drops the entry, so the only way to go stale is a change Obsidian doesn't report, which today's code would miss too.
- [Memory] → Four small numbers per counted note, a few hundred KB for a very large vault. No text is kept.
- [The shared metadata snapshot goes stale if an event is missed] → It's cleared on every event `LiveBlock` already listens to, so it's never staler than the blocks themselves.
- [A block that shows words is wrongly set to ignore the word log] → Redrawing for the word log is the default, so only a block that opts out can miss it, and the tests cover both opted-out blocks and one that shows words.

## Migration Plan

None. Nothing is stored, so rolling back is reverting the commit.
