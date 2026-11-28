# Proposal

## Why

Quick capture only works from inside Obsidian: open the app, then press ⌘N or tap the ribbon. On a phone, the idea or the article usually turns up somewhere else first, in Safari, a podcast app, or a message. Catching it means switching apps, waiting for the vault to load, finding the command and retyping or pasting. Belief 2 says ideas are cheap to lose and expensive to recover, and belief 3 says the article a friend sends is raw material too. A link that saves a capture or a resource in one step lets an iOS Shortcut, the share sheet, Raycast or a bookmarklet feed the Inbox and Resources directly, with Inkwell still writing the note the same way quick capture does.

## What Changes

- **A capture link:** `obsidian://inkwell-capture?text=…` saves a capture to the Inbox exactly as quick capture does (same name, same frontmatter, same "Append to today"), shows "Captured to inbox", and opens no note. `kind` picks `idea` (the default), `line`, `link`, `prompt` or `research`. A `url` is added to the capture on its own line, so a shared web page keeps its link.
- **Feed the well by link:** with a resource kind (`poem`, `story`, `essay`, `article`, `book`, `class`, `other`), the link's fields (`title`, `author`, `teacher`, `where`, `start`, `end`, `url`, `text`) make a resource in Resources as `to-do`, the same as the popup's "Feed the well" row. Only the kind's own fields are used.
- **A bare link opens the popup:** `obsidian://inkwell-capture`, or a link with nothing to save, opens the quick capture popup on that kind. A home-screen shortcut is then one tap to the popup.
- **Nothing is lost:** a kind Inkwell doesn't know saves as an idea, with a notice that says so. If a save fails, the popup opens with what the link carried, ready to save again.
- **Safe by construction:** a link only ever creates a new note in the Inbox or Resources folder from settings. It takes no path, folder or file name, and never changes, moves or overwrites a note.
- **Docs:** the README gets the link's parameters and a ready-made iOS Shortcut and share-sheet recipe.

Out of scope:
- **Returning to the calling app** (`x-success` / x-callback-url). Obsidian's link handler doesn't offer it. The writer swipes back.
- **Capturing without Obsidian opening.** An `obsidian://` link always brings Obsidian to the front. Writing files into the vault from outside Obsidian is a different design, and ADR 0010 turns it down.
- **A JavaScript API for other plugins or Templater scripts.** Nothing needs one yet. ADR 0010 records why the link comes first.
- **Opening the new note, or triage by link.** The link captures. Sorting stays in the Inbox panel.
- **A "Copy capture link" command or a link builder in settings.** The README recipe covers setup. It can follow if setup turns out to be fiddly.
- **No new weight on a lighter mode.** No new frontmatter fields, settings or steps in quick capture.

## Capabilities

### New Capabilities
- `capture`: capturing ideas and resources. This change writes only the capture link's requirements. The rest of capture (the popup, the Inbox panel, triage) is still described in CLAUDE.md, and moves into this spec when it's next changed.

### Modified Capabilities
None.

## Impact

- **Constitution:** serves beliefs 2 (ideas are cheap to lose) and 3 (feed the well), and Capture's "one keystroke, works on mobile". Tenets: plain notes (the link writes the same notes quick capture does), write first, organize later (nothing to file at capture time), mobile from day one (Obsidian's link handler works on iOS and Android), safe by default (only new notes, never a path from the link).
- **ADRs:** new [ADR 0010](../../decisions/0010-capture-from-outside-obsidian-with-a-link.md), because the link's name and parameters become a public contract once a writer's shortcuts depend on them, and the choice was between real options (a link, the Advanced URI plugin, a JavaScript API, files dropped into the Inbox). It's numbered 0010 because the unmerged `block-revisions` and `lessons` branches each propose a 0009. No accepted ADR is touched.
- **Code:** `src/capture.ts` (reading a link into a capture or a resource, kept pure, and saving it through the existing `saveCapture` and `createResource`), `src/main.ts` (registering the `inkwell-capture` action), `src/resources.ts` (`createResource` without a `from:` link for link captures), and the popup's support for opening with values filled in.
- **Tests:** new `tests/capture.test.ts` (pure link reading, and saving against the fake vault). `tests/helpers/obsidian.ts` gets `registerObsidianProtocolHandler` on the `Plugin` stand-in.
- **Docs:** README (Capture & Inbox, plus a "Capture from other apps" section), CLAUDE.md (the Capture summary and its Tools line), `openspec/decisions/README.md`.
