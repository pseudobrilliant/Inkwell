# Spec Delta

## Purpose

Capture catches ideas and the work a writer wants to learn from the moment they turn up, on desktop or phone, without opening a note, and leaves sorting for later. This spec covers capturing from outside Obsidian with the `obsidian://inkwell-capture` link. Decisions behind this spec: [ADR 0010](../../decisions/0010-capture-from-outside-obsidian-with-a-link.md).

## ADDED Requirements

### Requirement: Capture an idea by link
WHEN Obsidian opens `obsidian://inkwell-capture` with a non-empty `text` or `url` and a `kind` of `idea`, `line`, `link`, `prompt` or `research` (no `kind` means `idea`), Inkwell SHALL save a capture note in the Inbox folder, show the notice "Captured to inbox", and SHALL NOT open the note. The body SHALL be `text`, followed by `url` on its own line when one is given.

#### Scenario: Text only
- **WHEN** Obsidian opens `obsidian://inkwell-capture?text=The%20lighthouse%20keeper%20counts%20ships`
- **THEN** the Inbox has a new capture whose body is "The lighthouse keeper counts ships"
- **AND** the notice "Captured to inbox" shows and no note opens

Test: none yet

#### Scenario: A shared page keeps its link
- **WHEN** Obsidian opens `obsidian://inkwell-capture?kind=link&text=Salt%20roads&url=https%3A%2F%2Fexample.com%2Fsalt`
- **THEN** the capture's body is "Salt roads" with `https://example.com/salt` on the next line

Test: none yet

### Requirement: A link's capture is quick capture's note
WHEN a capture link saves an idea kind, Inkwell SHALL write the same note quick capture writes: named `YYYY-MM-DD HHmm <first words>`, with frontmatter `type: capture`, `kind`, `created` (`YYYY-MM-DDTHH:mm`), `captured` (`YYYY-MM-DD`) and `source` (`mobile` or `desktop`). WHERE "Append to today" is on, Inkwell SHALL log the capture in today's journal under Captures.

#### Scenario: Named and filed like quick capture
- **WHEN** a capture link with text "The lighthouse keeper counts ships" and `kind=line` is opened at 08:30 on 2026-12-01 on a phone
- **THEN** the note is `2026-12-01 0830 The lighthouse keeper counts ships` with `type: capture`, `kind: line`, `created: 2026-12-01T08:30`, `captured: 2026-12-01` and `source: mobile`

Test: none yet

#### Scenario: Logged in today's journal
- **GIVEN** "Append to today" is on
- **WHEN** a capture link saves an idea
- **THEN** today's journal lists the capture under Captures, as it does for quick capture

Test: none yet

### Requirement: Feed the well by link
WHEN Obsidian opens `obsidian://inkwell-capture` with a resource `kind` (`poem`, `story`, `essay`, `article`, `book`, `class` or `other`) and at least one non-empty field of that kind, Inkwell SHALL create a resource note in the Resources folder as the popup's "Feed the well" row does, with `type: resource`, `kind` and `status: to-do`, and show the notice "Added to resources". Inkwell SHALL NOT write `from:`, since the link didn't come from a note.

#### Scenario: An article from the share sheet
- **WHEN** Obsidian opens `obsidian://inkwell-capture?kind=article&title=On%20Revision&author=Jo%20Ann%20Beard&url=https%3A%2F%2Fexample.com%2Frevision`
- **THEN** Resources has a note `On Revision` with `type: resource`, `kind: article`, `status: to-do`, `author: Jo Ann Beard` and that `url`
- **AND** it has no `from:`

Test: none yet

### Requirement: Only the kind's own fields
WHEN a capture link makes a resource, Inkwell SHALL read only that kind's own fields from the link, out of `title`, `author`, `teacher`, `where`, `start`, `end`, `url` and `text`, and SHALL ignore every other field.

#### Scenario: Another kind's field is ignored
- **WHEN** Obsidian opens `obsidian://inkwell-capture?kind=book&title=Steering%20the%20Craft&teacher=Someone`
- **THEN** the resource note has no `teacher` field

Test: none yet

### Requirement: Nothing to save opens the popup
WHEN Obsidian opens `obsidian://inkwell-capture` with nothing to save (no `text` or `url` for an idea kind, or no field of a resource kind), Inkwell SHALL open the quick capture popup on that kind, or on `idea` when there is no `kind`, and SHALL NOT create a note.

#### Scenario: A bare link
- **WHEN** Obsidian opens `obsidian://inkwell-capture`
- **THEN** the quick capture popup opens on Idea
- **AND** no note is created

Test: none yet

#### Scenario: A bare resource link
- **WHEN** Obsidian opens `obsidian://inkwell-capture?kind=book`
- **THEN** the quick capture popup opens on Book

Test: none yet

### Requirement: A link never loses what it carries
IF a capture link's `kind` is not a capture kind or a resource kind, THEN Inkwell SHALL save its `text` and `url` as an `idea` capture and show the notice "Unknown kind "<kind>": saved as an idea". IF saving fails, THEN Inkwell SHALL show "Capture failed: <reason>" and open the quick capture popup with the link's kind and values filled in.

#### Scenario: An unknown kind
- **WHEN** Obsidian opens `obsidian://inkwell-capture?kind=thought&text=Two%20lies`
- **THEN** the Inbox has an `idea` capture "Two lies"
- **AND** the notice says the kind was unknown and it was saved as an idea

Test: none yet

#### Scenario: A failed save
- **GIVEN** the Inbox folder can't be written
- **WHEN** a capture link with text "Two lies" is opened
- **THEN** a "Capture failed" notice shows
- **AND** the popup opens on Idea with "Two lies" in it

Test: none yet

### Requirement: A link only ever adds a note
Inkwell SHALL create at most one new note for each capture link, only in the Inbox folder or the Resources folder from settings. Inkwell SHALL NOT read a path, folder or file name from a link, and SHALL NOT change, move, rename or overwrite an existing note because of one. WHEN a capture's name is already taken, Inkwell SHALL give the new note a unique name, as quick capture does.

#### Scenario: A path is ignored
- **WHEN** Obsidian opens `obsidian://inkwell-capture?text=Hello&path=02%20-%20Stories%2FSample%20Story%2FSample%20Story%20-%20Draft.md`
- **THEN** a new capture "Hello" is in the Inbox
- **AND** the story draft is unchanged

Test: none yet

#### Scenario: The same capture twice in a minute
- **WHEN** the same capture link is opened twice within one minute
- **THEN** the Inbox has two notes, the second with a unique name
- **AND** the first is unchanged

Test: none yet
