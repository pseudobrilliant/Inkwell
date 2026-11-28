# Design

## Context

See proposal.md for why. Quick capture today is `CaptureModal` (`src/capture.ts`). It saves an idea kind with `saveCapture(plugin, kind, text)`, which names the note from `slugWords`, makes the path unique with `uniquePath`, writes frontmatter through `createNote` (`processFrontMatter`, so values are always valid YAML), and calls `logCaptureInJournal`. A resource kind goes to `createResource(plugin, kind, values)` (`src/resources.ts`), which runs the values through `resourceValues` (a pasted "Title by Author", a link pasted as the title) and writes only the kind's own `RESOURCE_FIELDS`. `createResource` sets `from:` from the active file. Obsidian calls a plugin's handler for `obsidian://<action>?…` with the decoded query parameters (`registerObsidianProtocolHandler`, available since well before 1.13.0, on desktop and mobile).

## Goals / Non-Goals

**Goals:**
- A link saves exactly what quick capture would save, through the same two functions, so the notes can't drift apart.
- Reading a link is a pure function, tested without a vault.
- A link can't do anything quick capture can't: one new note, in one of two folders.

**Non-Goals:**
- No new frontmatter field to mark a capture as having come from a link. `source` keeps meaning the device.
- No setting to turn the link off. It only adds notes to the Inbox, like ⌘N.

## Decisions

### 1. One action, `inkwell-capture`, with quick capture's own names
The action is `inkwell-capture`, prefixed like every Inkwell id so it can't collide with another plugin's action. Parameter names are the field names quick capture and the resource template already use (`kind`, `text`, `url`, `title`, `author`, `teacher`, `where`, `start`, `end`), so the README can document them once. The names are a contract with the writer's shortcuts (ADR 0010): later versions may add parameters but never rename one, and Obsidian's own `vault` parameter is left to Obsidian.

*Alternatives:* one action per kind (`inkwell-idea`, `inkwell-article`…), which multiplies the contract; a JSON `data` parameter, which is hard to build in Shortcuts.

### 2. A pure reader decides what the link means
`readCaptureLink(params)` returns one of:
- `{ save: "capture", kind, text }`: `text`, plus `url` on its own line when one is given, trimmed;
- `{ save: "resource", kind, values }`: only the kind's own `RESOURCE_FIELDS` keys, trimmed;
- `{ open: "popup", kind, text?, values? }`: nothing to save;

plus `unknownKind` when `kind` wasn't recognised (the result is then an idea). Every other parameter is dropped here, so a `path`, `file` or `folder` never reaches the saving code. This is where the scenarios for kinds, fields and bare links are tested.

### 3. Saving goes through the existing functions
The handler in `src/main.ts` calls `saveCapture` or `createResource` with the reader's result, then shows the same notices the popup shows. `createResource` gets an option to skip `from:`. The active file when a link arrives is whatever happened to be open, not the note the writer captured from. Saving the last kind to local storage (`LAST_KIND_KEY`) stays a popup-only behaviour: a shortcut's kind shouldn't change what ⌘N opens on.

### 4. The popup can open filled in
`CaptureModal` gets an optional `{ kind, text, values }` to start from. The bare-link case uses it with just a kind, and a failed save uses it with everything the link carried, so the writer can save again. On a failed save, the error is logged with `console.error` and the "Capture failed" notice shows, as the popup does today.

### 5. Mobile and sync
`obsidian://` links open Obsidian on iOS and Android, and the handler is the same code on both, with no desktop-only API. When Obsidian is closed, it opens the vault first and then calls the handler, so the handler waits for `onLayoutReady` before saving (the Inbox folder and templates must be readable). The notes are ordinary vault notes, so sync carries them like any capture. Nothing is stored per device.

### 6. Tests
Pure: `readCaptureLink` for every kind, the default kind, an unknown kind, ignored parameters, `url` joining, and empty values. Against the fake vault: a link saves the same note `saveCapture` saves (name, body, frontmatter), a resource link writes only its kind's fields and no `from:`, the journal line when "Append to today" is on, a unique name for a repeat, and a failed save opening the popup filled in (a `CaptureModal` stand-in records what it was opened with).

## Risks / Trade-offs

- [Any web page or app can open an `obsidian://` link, so something other than the writer could add a capture] → A link can only add a note to the Inbox or Resources, never change one, and every link shows a notice. Browsers ask before opening an app link. The worst case is a stray capture, which triage deletes.
- [A shortcut built today breaks if a parameter is renamed] → The names are fixed by ADR 0010. Only additions are allowed.
- [Long text in a URL] → URL length limits apply before Obsidian sees the link. The README recommends the share sheet's text for long passages and quick capture for very long ones.
- [The link brings Obsidian to the front, and the writer has to switch back] → Accepted, and out of scope until Obsidian supports x-callback.

## Migration Plan

None. Nothing changes for existing notes or settings. Removing the feature later would only make the links do nothing.
