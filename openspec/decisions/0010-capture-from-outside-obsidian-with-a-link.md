# 0010. Capture from outside Obsidian with an obsidian:// link

- **Status:** proposed
- **Date:** 2026-11-28
- **Specs:** capture

## Context

Quick capture works only from inside Obsidian. On a phone, ideas and things to read usually turn up in other apps first, and each capture means switching to Obsidian, waiting for the vault, and finding the command. Change `capture-uri` lets other apps (iOS Shortcuts, the share sheet, Raycast, a bookmarklet) capture into Inkwell. Whatever form that takes, the writer's shortcuts will depend on it, so it's hard to change once it ships.

## Decision drivers

- Capture is one step and works on mobile (CLAUDE.md, Capture: "Non-negotiable").
- Plain notes, always: a capture from another app must be the same note quick capture writes.
- Safe by default: nothing from outside may change, move or overwrite a note.
- Build what's core, integrate the rest: no new dependency for something this central.
- Works with the vault as it is synced today (Obsidian Sync, so the vault isn't in a folder other apps can write to on iOS).

## Considered options

1. **An Inkwell link, `obsidian://inkwell-capture`**, handled by Inkwell, which saves through quick capture's own functions.
2. **The Advanced URI plugin** (`obsidian://advanced-uri?…`), which can already create a file with content. Every shortcut would then have to build Inkwell's file name and frontmatter itself, journal logging would be skipped, and Inkwell's capture would depend on another plugin.
3. **A JavaScript API** on the plugin instance (`app.plugins.plugins.inkwell.api.capture(…)`). It's reachable from Templater, QuickAdd or another plugin, but not from Shortcuts, the share sheet or a browser, which is where the need is.
4. **Files dropped into the Inbox** by another app, adopted by Inkwell when it next starts. Captures would work with Obsidian closed, but only when the vault lives in a folder other apps can write to, which isn't the case with Obsidian Sync on iOS. Inkwell would also have to adopt files with any name and no frontmatter.

## Decision

We chose **an Inkwell link**, because it reaches every app that can open a URL on both desktop and phone, it writes exactly the notes quick capture writes, and it adds no dependency. The action name and parameter names are a contract: later versions may add parameters, but never rename or remove one.

## Consequences

- Good: Shortcuts, the share sheet and other apps can feed the Inbox and Resources in one step, and the notes match quick capture's.
- Bad: Obsidian has to come to the front for a link to work, and it can't send the writer back to the app they came from. Any app or page can open the link, which is limited to adding a note.
- Follow-up: if a plugin or script ever needs to capture, a JavaScript API can call the same functions, and that would be a separate decision. Revisit option 4 if the vault ever moves to storage other apps can write to.
