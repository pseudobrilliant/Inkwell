# Tasks

## 1. Reading a link

- [ ] 1.1 Add the pure `readCaptureLink(params)` to `src/capture.ts` (design decision 2): the default `idea` kind, an unknown kind saved as an idea with `unknownKind`, `url` joined after `text` on its own line, only the resource kind's own `RESOURCE_FIELDS`, trimmed values, and `open: "popup"` when there's nothing to save. Test in a new `tests/capture.test.ts`: "a link with text saves an idea", "a link's url goes on its own line", "a resource link keeps only its kind's fields", "a link with nothing to save opens the popup", "an unknown kind is saved as an idea", "a path in a link is ignored". Verify `npm test` passes.

## 2. Saving from a link

- [ ] 2.1 Give `createResource` an option to write no `from:` (design decision 3), and test it in `tests/resources.test.ts` ("a resource from a link has no from"). Verify `npm test` passes.
- [ ] 2.2 Let `CaptureModal` open on a given kind with text or resource values filled in (design decision 4), without changing what ⌘N opens on. Test in `tests/capture.test.ts` ("the popup opens filled in from a link"). Verify `npm test` passes.
- [ ] 2.3 Add `registerObsidianProtocolHandler` to the `Plugin` stand-in in `tests/helpers/obsidian.ts`, then register the `inkwell-capture` action in `src/main.ts`. It waits for `onLayoutReady`, reads the link, saves through `saveCapture` or `createResource` (or opens the popup), shows the notices from the spec, and opens the filled-in popup if saving fails. Test against the fake vault in `tests/capture.test.ts`: "a capture link saves the note quick capture saves", "a capture link names and files the note like quick capture", "a capture link logs in today's journal", "a resource link adds a to-do resource", "the same link twice makes two notes", "a failed save opens the popup with the link's text". Set every scenario's `Test:` line in `specs/capture/spec.md`. Verify `npm test` and `npm run spec` pass.

## 3. Check by hand

- [ ] 3.1 Run `npm run deploy:test` and check on desktop and on a phone: a bare link opens the popup, a text link saves to the Inbox with a notice and opens no note, an article link from the share sheet (an iOS Shortcut that takes the shared URL and title) adds a resource, and a link opened while Obsidian is closed still saves once the vault loads.

## 4. Docs and checks

- [ ] 4.1 Update the README: a "Capture from other apps" section with the link, its parameters, URL-encoding, the iOS Shortcut and share-sheet recipe, and the note that the link brings Obsidian to the front. Update CLAUDE.md: the Capture section's Tools line and the link's rules (only adds notes, never a path from the link). Verify both read correctly.
- [ ] 4.2 Mark ADR 0010 accepted and add it to `openspec/decisions/README.md`. If another change has taken 0010 by then, move this ADR to the next free number and update its links in this change. Verify `npm run spec` passes.
- [ ] 4.3 Check that every scenario in the change's spec names a test (no `Test: none yet` left). Run `npm run check` and verify it passes with zero lint errors.

## Workflow follow-up

- Archive once built: `npx openspec archive capture-uri`.
