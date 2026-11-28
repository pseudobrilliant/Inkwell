/**
 * Writing blocks (spec: openspec/specs/writing-blocks; ADR 0009).
 *
 * A writing block is a `> [!writing]` callout holding the writing as it is now: its current revision. A revision
 * block keeps its earlier revisions in the same note, one blank line below it: a shows line saying what the block
 * shows, then each kept revision in an Obsidian comment of its own, oldest first:
 *
 *     > [!writing|revision] Opening
 *     > I have come back, and the door is open.
 *
 *     %% writing-block shows current changes %%
 *     %% writing-block revision 1 2026-11-12
 *     I have been here before.
 *     %%
 *     %% writing-block revision 2 2026-11-20 Tighter ending
 *     I have come back before.
 *     %%
 *
 * A block's type and options are the words of the callout's metadata (spec writing-blocks, "Block types and options"):
 * `> [!writing]` is a free-write block (no revisions), `> [!writing|revision]` a revision block, and `timer` makes
 * either one timed. A plain block with kept revisions below it is a revision block.
 *
 * Everything here is pure: it reads and builds text by line. The editor, reading view and commands apply the results.
 */
import { presentableDiff } from "@codemirror/merge";

/** A block's type: free-write (the default) or revision. */
export type BlockTypeId = "freewrite" | "revision";

/** What a block is made as: its type, and whether it's timed. */
export interface BlockKind {
  type: BlockTypeId;
  timer: boolean;
}

export const FREEWRITE: BlockKind = { type: "freewrite", timer: false };
export const REVISION: BlockKind = { type: "revision", timer: false };

/** A revision kept below its block, in a comment of its own. */
export interface KeptRevision {
  /** As written on its opening line. Numbers are never renumbered, so they can repeat after a sync conflict. */
  number: number;
  /** `YYYY-MM-DD`, or "" (an older first draft). */
  date: string;
  name: string;
  text: string;
  /** Line of `%% writing-block revision …`. */
  start: number;
  /** Line of its closing `%%`. */
  end: number;
}

export interface WritingBlock {
  /** Line of the `> [!writing]` header (0-based). */
  start: number;
  /** Last line of the callout. */
  end: number;
  title: string;
  /** The writing, one entry per line, without the `> ` prefix. */
  lines: string[];
  /** The writing as it is now (the current revision): `lines` joined with newlines. */
  text: string;
  /** From the header's metadata: `revision`, or free-write; a plain block with kept revisions is revision. */
  type: BlockTypeId;
  /** `timer` in the header's metadata. */
  timer: boolean;
  /** Kept revisions, oldest first. Always empty for a free-write block. */
  revisions: KeptRevision[];
  /** What the block shows: the current revision, or a kept one (an index into `revisions`). */
  shows: number | "current";
  /** Whether edits are shown (Show edits): `changes` on the shows line. */
  changes: boolean;
  /** The current revision's number: one more than the highest kept (1 with nothing kept). */
  current: number;
  /** The lines below the block that hold the shows line and kept revisions, or null when there are none. */
  run: { start: number; end: number } | null;
  /** The run is an older `%% writing-block first-draft <mode>` comment, read as revision 1. */
  legacy: boolean;
}

const HEADER = /^>\s*\[!writing(?:\|([^\]]*))?\][+-]?(?:\s+(.*?))?\s*$/i;
const LEGACY_OPEN = /^%%\s*writing-block\s+first-draft\s+(writing|review|edited)\s*$/;
const SHOWS = /^%%\s*writing-block\s+shows\s+(current|\d+)(\s+changes)?\s*%%\s*$/;
const REVISION_OPEN = /^%%\s*writing-block\s+revision\s+(\d+)(?:\s+(\d{4}-\d{2}-\d{2}))?(?:\s+(.*?))?\s*$/;
const FENCE = /^\s*(```|~~~)/;

const clean = (line: string) => line.replace(/\r$/, "");

/** The writing on a callout line, without its `>` and one following space. */
function unquote(line: string): string {
  return clean(line).replace(/^>\s?/, "");
}

/**
 * A line without `>` that Markdown still counts as part of the callout: text straight after a line of writing
 * (CommonMark's "lazy continuation"). Obsidian shows it inside the box, so the block includes it too. Lines that
 * start something else (a heading, list, fence, rule, table or comment) end the block instead.
 */
function isLazyLine(line: string): boolean {
  const l = clean(line);
  if (l.trim() === "") return false;
  return !/^\s{0,3}(#{1,6}(\s|$)|```|~~~|([-*_])(\s*\3){2,}\s*$|[-*+]\s|\d{1,9}[.)]\s|<|%%|\|)/.test(l);
}

/** Whether a line is a writing block's header. */
export function isHeader(line: string): boolean {
  return HEADER.test(clean(line));
}

/**
 * The line closing a comment that opens on line `open`: Obsidian ends the comment at the first `%%`. Null if that
 * line isn't a bare `%%` (damaged by hand) or there's none: then nothing past it is read.
 */
function commentClose(lines: string[], open: number): number | null {
  for (let i = open + 1; i < lines.length; i++) {
    const line = clean(lines[i] ?? "");
    if (!line.includes("%%")) continue;
    return line.trim() === "%%" ? i : null;
  }
  return null;
}

interface Run {
  revisions: KeptRevision[];
  shows: number | "current";
  changes: boolean;
  run: { start: number; end: number };
  legacy: boolean;
}

/** The shows line and kept revisions one blank line below a block that ends on line `blockEnd`, or null. */
function readRun(lines: string[], blockEnd: number): Run | null {
  const blank = lines[blockEnd + 1];
  const first = blockEnd + 2;
  if (blank === undefined || lines[first] === undefined || clean(blank).trim() !== "") return null;
  const legacy = clean(lines[first] ?? "").match(LEGACY_OPEN);
  if (legacy) {
    const end = commentClose(lines, first);
    if (end === null) return null;
    const text = lines.slice(first + 1, end).map(clean).join("\n");
    const mode = legacy[1];
    return {
      revisions: [{ number: 1, date: "", name: "", text, start: first, end }],
      shows: mode === "writing" ? 0 : "current",
      changes: mode === "review",
      run: { start: first, end },
      legacy: true,
    };
  }
  let i = first;
  let showsWord: string | null = null;
  let changes = false;
  const shows = clean(lines[i] ?? "").match(SHOWS);
  if (shows) {
    showsWord = shows[1] ?? null;
    changes = !!shows[2];
    i++;
  }
  const revisions: KeptRevision[] = [];
  for (;;) {
    const m = clean(lines[i] ?? "").match(REVISION_OPEN);
    if (!m) break;
    const end = commentClose(lines, i);
    if (end === null) break;
    revisions.push({
      number: Number(m[1]),
      date: m[2] ?? "",
      name: m[3]?.trim() ?? "",
      text: lines.slice(i + 1, end).map(clean).join("\n"),
      start: i,
      end,
    });
    i = end + 1;
  }
  if (!shows && !revisions.length) return null;
  const at = showsWord === null || showsWord === "current" ? -1 : revisions.findIndex((r) => r.number === Number(showsWord));
  return { revisions, shows: at < 0 ? "current" : at, changes, run: { start: first, end: i - 1 }, legacy: false };
}

/** Every writing block in a note, in order. Headers inside fenced code or frontmatter are not blocks. */
export function findBlocks(text: string): WritingBlock[] {
  const lines = text.split("\n");
  const blocks: WritingBlock[] = [];
  let i = 0;
  if (clean(lines[0] ?? "") === "---") {
    const close = lines.findIndex((l, n) => n > 0 && clean(l) === "---");
    if (close > 0) i = close + 1;
  }
  let inFence = false;
  for (; i < lines.length; i++) {
    const line = clean(lines[i] ?? "");
    if (FENCE.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(HEADER);
    if (!m) continue;
    let end = i;
    for (;;) {
      const next = lines[end + 1];
      if (next === undefined) break;
      if (/^>/.test(next)) end++;
      else if (isLazyLine(next) && clean(unquote(lines[end] ?? "")).trim() !== "") end++;
      else break;
    }
    const body = lines.slice(i + 1, end + 1).map(unquote);
    const words = (m[1] ?? "").toLowerCase().split(/\s+/);
    const found = readRun(lines, end);
    // A header that names no type is free-write, unless it has revisions kept from before block types existed.
    const type: BlockTypeId = words.includes("revision") || !!found?.revisions.length ? "revision" : "freewrite";
    const run = type === "revision" ? found : null;
    const revisions = run?.revisions ?? [];
    blocks.push({
      start: i,
      end,
      title: m[2]?.trim() ?? "",
      lines: body,
      text: body.join("\n"),
      type,
      timer: words.includes("timer"),
      revisions,
      shows: run?.shows ?? "current",
      changes: run?.changes ?? false,
      current: revisions.reduce((n, r) => Math.max(n, r.number), 0) + 1,
      run: run?.run ?? null,
      legacy: run?.legacy ?? false,
    });
    i = run ? run.run.end : end;
  }
  return blocks;
}

/** The kept revision a block shows, or null when it shows the current one. */
export function shownRevision(block: WritingBlock): KeptRevision | null {
  return block.shows === "current" ? null : (block.revisions[block.shows] ?? null);
}

/** Whether a block shows a kept revision, so it's read-only. */
export function showsKept(block: WritingBlock): boolean {
  return shownRevision(block) !== null;
}

/** The text of the revision a block shows. */
export function shownText(block: WritingBlock): string {
  return shownRevision(block)?.text ?? block.text;
}

/** The number of the revision a block shows. */
export function shownNumber(block: WritingBlock): number {
  return shownRevision(block)?.number ?? block.current;
}

/**
 * The revision before the one a block shows, which Show edits compares with: the newest kept one for the current
 * revision, the highest numbered below it for a kept one. Null when there's none.
 */
export function previousRevision(block: WritingBlock): KeptRevision | null {
  const shown = shownRevision(block);
  if (!shown) return block.revisions[block.revisions.length - 1] ?? null;
  let best: KeptRevision | null = null;
  for (const r of block.revisions) if (r !== shown && r.number < shown.number && (!best || r.number >= best.number)) best = r;
  return best;
}

/** The text Show edits compares the shown revision with, or null when there's no revision before it. */
export function previousText(block: WritingBlock): string | null {
  return previousRevision(block)?.text ?? null;
}

/** Everything a block shows and keeps, as one string: two blocks with the same signature draw the same. */
export function blockSignature(block: WritingBlock): string {
  const kept = block.revisions.map((r) => `${r.number}\u0002${r.date}\u0002${r.name}\u0002${r.text}`).join("\u0003");
  return [block.type, block.text, String(block.shows), String(block.changes), kept].join("\u0001");
}

/** The last line a block takes up in the note: its kept revisions' last line, or its own. */
export function blockLastLine(block: WritingBlock): number {
  return block.run?.end ?? block.end;
}

/** The block a line belongs to, counting its kept revisions as part of it. */
export function blockAtLine(blocks: WritingBlock[], line: number): WritingBlock | null {
  return blocks.find((b) => line >= b.start && line <= blockLastLine(b)) ?? null;
}

/** A block's header line: `> [!writing]`, with the type and `timer` in its metadata when there are any. */
export function blockHeader(kind: BlockKind = FREEWRITE, title = ""): string {
  const meta = [kind.type === "revision" ? "revision" : "", kind.timer ? "timer" : ""].filter(Boolean).join(" ");
  return `> [!writing${meta ? `|${meta}` : ""}]${title ? " " + title : ""}`;
}

/** Callout lines for some writing: a header, then each line quoted. Blank lines stay as bare `>`. */
export function blockLines(writing: string[], title = "", kind: BlockKind = FREEWRITE): string[] {
  return [blockHeader(kind, title), ...writing.map((l) => (l.trim() === "" ? ">" : `> ${l}`))];
}

/** A new, empty block: the header and one empty line to write on, with the cursor after its `> `. */
export function emptyBlock(kind: BlockKind = FREEWRITE): string[] {
  return [blockHeader(kind), "> "];
}

/** Wrap selected lines in a block, dropping blank lines at either end and keeping the rest as they are. */
export function wrapLines(selected: string[], kind: BlockKind = FREEWRITE): string[] {
  const lines = selected.map(clean);
  let a = 0;
  let b = lines.length;
  while (a < b && lines[a]?.trim() === "") a++;
  while (b > a && lines[b - 1]?.trim() === "") b--;
  return blockLines(lines.slice(a, b), "", kind);
}

/** The run of tab-indented lines around a line, or null if that line doesn't start with a tab. */
export function tabbedRunAt(lines: string[], line: number): { start: number; end: number } | null {
  const tabbed = (n: number) => /^\t/.test(lines[n] ?? "");
  if (!tabbed(line)) return null;
  let start = line;
  let end = line;
  while (start > 0 && tabbed(start - 1)) start--;
  while (end + 1 < lines.length && tabbed(end + 1)) end++;
  return { start, end };
}

/** Turn tab-indented lines into a block: leading tabs go, each line stays its own paragraph. */
export function convertTabbed(lines: string[], kind: BlockKind = FREEWRITE): string[] {
  return blockLines(lines.map((l) => clean(l).replace(/^\t+/, "")), "", kind);
}

/** The note with every block as plain paragraphs: the callout's lines unquoted, its kept revisions removed. */
export function unwrapBlocks(text: string): string {
  const blocks = findBlocks(text);
  if (!blocks.length) return text;
  const lines = text.split("\n");
  for (const b of [...blocks].reverse()) {
    const to = blockLastLine(b);
    lines.splice(b.start, to - b.start + 1, ...b.lines);
  }
  return lines.join("\n");
}

/**
 * A note's text with `writing` in a writing block: the first empty block with nothing kept (as a template's
 * is), or else a new block at the end. Empty writing leaves the text as it is.
 */
export function putInBlock(text: string, writing: string, kind: BlockKind = FREEWRITE): string {
  if (!writing.trim()) return text;
  const wrapped = wrapLines(writing.split("\n"), kind);
  const empty = findBlocks(text).find((b) => !b.run && b.text.trim() === "");
  if (!empty) return text.replace(/\s*$/, "\n\n") + wrapped.join("\n") + "\n";
  const lines = text.split("\n");
  lines.splice(empty.start + 1, empty.end - empty.start, ...wrapped.slice(1));
  return lines.join("\n");
}

/**
 * A note whose writing isn't in a block, with its body (everything below the frontmatter) put in one. Null when the
 * note already has a block.
 */
export function wrapBody(text: string, kind: BlockKind = FREEWRITE): string | null {
  if (findBlocks(text).length) return null;
  const fm = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)?.[0] ?? "";
  const head = fm && !fm.endsWith("\n") ? fm + "\n" : fm;
  const body = text.slice(fm.length);
  return head + (body.trim() ? wrapLines(body.split("\n"), kind) : emptyBlock(kind)).join("\n") + "\n";
}

// ---------- Keys inside a block (Live Preview) ----------
// Each function takes the note's text and the cursor offset, and returns the edit to make, or null to let the editor
// handle the key as usual. Offsets are plain string offsets, so they map one-to-one onto CodeMirror positions.

export interface TextChange {
  from: number;
  to: number;
  insert: string;
}

export interface KeyEdit {
  changes: TextChange[];
  cursor: number;
}

interface LineAt {
  index: number;
  from: number;
  to: number;
  text: string;
}

function lineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
  return starts;
}

function lineInfo(text: string, starts: number[], index: number): LineAt {
  const from = starts[index] ?? text.length;
  const next = starts[index + 1];
  const to = next === undefined ? text.length : next - 1;
  return { index, from, to, text: text.slice(from, to) };
}

/**
 * Whether a line ends with a Markdown hard line break (`\`): the next line continues the same paragraph, without a
 * first-line indent (Shift+Enter). An even run of backslashes is literal text, not a break.
 */
export function endsWithBreak(line: string): boolean {
  const m = line.replace(/\r$/, "").match(/\\+$/);
  return !!m && m[0].length % 2 === 1;
}

/** Length of a callout line's `>` and the one space after it. */
export function prefixLength(line: string): number {
  return line.match(/^>\s?/)?.[0].length ?? 0;
}

/** The block whose writing (not header, not comment) holds the cursor, with the cursor's line. */
function bodyLineAt(text: string, pos: number): { block: WritingBlock; line: LineAt; starts: number[] } | null {
  const starts = lineStarts(text);
  let index = starts.length - 1;
  while (index > 0 && (starts[index] ?? 0) > pos) index--;
  const block = findBlocks(text).find((b) => index > b.start && index <= b.end);
  if (!block) return null;
  return { block, line: lineInfo(text, starts, index), starts };
}

/**
 * Enter: always a new paragraph in the block, even on an empty last line, so a habit of pressing Enter twice never
 * throws the writer out mid-draft. The block is left with the down arrow (`leaveAtEnd` at the end of a note).
 */
export function enterAt(text: string, pos: number): KeyEdit | null {
  const at = bodyLineAt(text, pos);
  if (!at) return null;
  const { line } = at;
  const p = prefixLength(line.text);
  const cut = splitPoint(line, p, pos);
  return { changes: [{ from: cut, to: cut, insert: "\n> " }], cursor: cut + 3 };
}

/** Where to split a line at the cursor: after its hidden `> `, and before its hidden line-break `\`. */
function splitPoint(line: LineAt, p: number, pos: number): number {
  const end = endsWithBreak(line.text) ? line.to - 1 : line.to;
  return Math.min(Math.max(pos, line.from + p), end);
}

/** Shift+Enter: a new line in the same paragraph, saved as a Markdown hard line break (`\` at the end of the line). */
export function shiftEnterAt(text: string, pos: number): KeyEdit | null {
  const at = bodyLineAt(text, pos);
  if (!at) return null;
  const { line } = at;
  const cut = splitPoint(line, prefixLength(line.text), pos);
  return { changes: [{ from: cut, to: cut, insert: "\\\n> " }], cursor: cut + 4 };
}

/**
 * Backspace at the start of a paragraph: join it to the one before. On the block's only line, if it's empty and
 * nothing is kept below it, remove the block. Otherwise at the first paragraph's start, do nothing: the header
 * is not something to delete into. Anywhere else, null.
 */
export function backspaceAt(text: string, pos: number): KeyEdit | null {
  const at = bodyLineAt(text, pos);
  if (!at) return null;
  const { block, line, starts } = at;
  const p = prefixLength(line.text);
  if (pos > line.from + p) return null;
  if (line.index === block.start + 1) {
    const onlyLine = block.end === block.start + 1;
    if (onlyLine && line.text.slice(p).trim() === "" && !block.run) {
      // An empty line stays where the block was, so the next keys never land on the line above (often a heading).
      const header = lineInfo(text, starts, block.start);
      return { changes: [{ from: header.from, to: line.to, insert: "" }], cursor: header.from };
    }
    return { changes: [], cursor: pos };
  }
  const prev = lineInfo(text, starts, line.index - 1);
  const from = endsWithBreak(prev.text) ? prev.to - 1 : prev.to;
  return { changes: [{ from, to: line.from + p, insert: "" }], cursor: from };
}

/** Delete at the end of a paragraph: join the next paragraph of the block onto it. */
export function deleteAt(text: string, pos: number): KeyEdit | null {
  const at = bodyLineAt(text, pos);
  if (!at) return null;
  const { block, line, starts } = at;
  const end = endsWithBreak(line.text) ? line.to - 1 : line.to;
  if (pos < end) return null;
  if (line.index === block.end) return { changes: [], cursor: pos };
  const next = lineInfo(text, starts, line.index + 1);
  return { changes: [{ from: end, to: next.from + prefixLength(next.text), insert: "" }], cursor: end };
}

/**
 * Down arrow on a block's last line when nothing follows it in the note (nor its kept revisions): add a blank line and
 * a line to write on below, so the writer can always leave the block. Null when there's a line below to move to.
 */
export function leaveAtEnd(text: string, pos: number): KeyEdit | null {
  const at = bodyLineAt(text, pos);
  if (!at || at.line.index !== at.block.end) return null;
  const last = lineInfo(text, at.starts, blockLastLine(at.block));
  if (last.to !== text.length) return null;
  const insert = at.block.run ? "\n" : "\n\n";
  return { changes: [{ from: text.length, to: text.length, insert }], cursor: text.length + insert.length };
}

/** Text pasted into a block, with every new line quoted so it stays inside. */
export function quotePasted(pasted: string): string {
  return pasted.replace(/\r\n?/g, "\n").replace(/\n/g, "\n> ");
}

/** Whether an offset is in the writing of a block (not its header or comment). */
export function inBlockWriting(text: string, pos: number): boolean {
  return bodyLineAt(text, pos) !== null;
}

/**
 * Whether the writer is writing in a block at this offset: in its writing and free to edit it (not a block showing a
 * kept revision, which is read-only). The host is told when this changes, such as to turn a focus plugin on and off.
 */
export function writingAt(text: string, pos: number): boolean {
  const at = bodyLineAt(text, pos);
  return at !== null && !showsKept(at.block);
}

/** Whether a block is still being drafted: a free-write block, or a revision block with nothing kept (revision 1). */
export function drafting(block: WritingBlock): boolean {
  return block.type === "freewrite" || block.revisions.length === 0;
}

/**
 * Whether a block's writing counts for the timer: it's timed, and open for writing, so a free-write block or a
 * revision block showing its current revision, whatever it has kept (spec writing-timer, "Block timing"). A block
 * showing a kept revision is read-only, so it isn't.
 */
export function stillWriting(block: WritingBlock): boolean {
  return block.timer && (block.type === "freewrite" || !showsKept(block));
}

/** Whether an offset is in the writing of a timed block that is open for writing (see `stillWriting`). */
export function stillWritingAt(text: string, pos: number): boolean {
  const at = bodyLineAt(text, pos);
  return at !== null && stillWriting(at.block);
}

/** Whether an offset is in the writing of a block that is still being drafted (see `drafting`). */
export function draftingAt(text: string, pos: number): boolean {
  const at = bodyLineAt(text, pos);
  return at !== null && drafting(at.block);
}

// ---------- "New writing block" ----------

export interface BlockInsert {
  /** First and last line (0-based, inclusive) replaced. `to` is `from - 1` for a pure insert before line `from`. */
  from: number;
  to: number;
  lines: string[];
  /** Where the cursor goes: a line within `lines`, and a column. */
  cursorLine: number;
  cursorCh: number;
}

/**
 * What "New writing block" does: wrap the selected lines, or convert the tab-indented run the cursor is in, or add
 * an empty block (on the cursor's line if it's blank, otherwise below it). A blank line keeps the next paragraph out
 * of the block (Markdown would otherwise join it to the callout).
 */
export function newBlockAt(
  lines: string[],
  selection: { fromLine: number; toLine: number; empty: boolean },
  kind: BlockKind = FREEWRITE
): BlockInsert {
  const { fromLine, toLine, empty } = selection;
  const fence = (out: string[], after: number) => {
    const next = lines[after + 1];
    return next !== undefined && next.trim() !== "" ? [...out, ""] : out;
  };
  if (!empty) {
    const block = wrapLines(lines.slice(fromLine, toLine + 1), kind);
    const last = block.length - 1;
    return { from: fromLine, to: toLine, lines: fence(block, toLine), cursorLine: last, cursorCh: (block[last] ?? "").length };
  }
  const run = tabbedRunAt(lines, fromLine);
  if (run) {
    const block = convertTabbed(lines.slice(run.start, run.end + 1), kind);
    const last = block.length - 1;
    return { from: run.start, to: run.end, lines: fence(block, run.end), cursorLine: last, cursorCh: (block[last] ?? "").length };
  }
  const block = emptyBlock(kind);
  if ((lines[fromLine] ?? "").trim() === "") {
    return { from: fromLine, to: fromLine, lines: fence(block, fromLine), cursorLine: 1, cursorCh: 2 };
  }
  return { from: fromLine + 1, to: fromLine, lines: fence(["", ...block], fromLine), cursorLine: 2, cursorCh: 2 };
}

// ---------- Revisions: keeping, showing, restoring, renaming, deleting ----------

/** What the writer asks a revision block to do. Kept revisions are named by their index in `revisions`. */
export type RevisionAction =
  | { kind: "new" }
  | { kind: "show"; index: number | "current" }
  | { kind: "step"; by: -1 | 1 }
  | { kind: "changes"; on: boolean }
  | { kind: "restore"; index: number }
  | { kind: "rename"; index: number; name: string }
  | { kind: "delete"; index: number };

export type RevisionChange = { change: TextChange; message?: string } | { refused: string } | { unchanged: true };

/** Today as `YYYY-MM-DD`, in local time: the date a revision is kept on. */
export function localDay(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Why the current text can't be kept as a revision, or null if it can. */
export function cannotKeep(block: WritingBlock): string | null {
  if (block.text.includes("%%")) {
    return "This writing contains %%, which would end its hidden revision early. Remove it to keep a revision.";
  }
  return null;
}

/** The comment that keeps a revision. */
export function revisionComment(r: Pick<KeptRevision, "number" | "date" | "name" | "text">): string[] {
  const head = [`%% writing-block revision ${r.number}`, r.date, r.name].filter(Boolean).join(" ");
  return [head, ...r.text.split("\n"), "%%"];
}

/** The shows line for what a block shows. */
export function showsLine(number: number | "current", changes: boolean): string {
  return `%% writing-block shows ${number}${changes ? " changes" : ""} %%`;
}

/** The lines kept below a block, without the blank line above them: none when nothing is kept. */
function runLines(revisions: Omit<KeptRevision, "start" | "end">[], shows: number | "current", changes: boolean): string[] {
  if (!revisions.length) return [];
  const shown = shows === "current" ? "current" : (revisions[shows]?.number ?? "current");
  return [showsLine(shown, changes), ...revisions.flatMap(revisionComment)];
}

/** The smallest change that turns `before` into `after`, both starting at `offset` in the note. */
function smallestChange(before: string, after: string, offset: number): TextChange {
  let a = 0;
  while (a < before.length && a < after.length && before[a] === after[a]) a++;
  let b = 0;
  while (b < before.length - a && b < after.length - a && before[before.length - 1 - b] === after[after.length - 1 - b]) b++;
  return { from: offset + a, to: offset + before.length - b, insert: after.slice(a, after.length - b) };
}

/**
 * What an action does to a revision block, as the smallest change to the note (spec writing-blocks, "New revision"
 * to "Delete a revision"). The block's text changes only for Restore. An older first-draft comment is rewritten in
 * the new format by the first action that changes anything. `today` is the date a revision is kept on.
 */
export function reviseBlock(text: string, block: WritingBlock, action: RevisionAction, today: string): RevisionChange {
  if (block.type !== "revision") return { unchanged: true };
  const revisions = block.revisions.map(({ number, date, name, text }) => ({ number, date, name, text }));
  let shows = block.shows;
  let changes = block.changes;
  let body: string | null = null;
  let message: string | undefined;
  const at = (i: number) => revisions[i];
  switch (action.kind) {
    case "new": {
      const refused = cannotKeep(block);
      if (refused) return { refused };
      revisions.push({ number: block.current, date: today, name: "", text: block.text });
      shows = "current";
      break;
    }
    case "show":
      if (action.index !== "current" && !at(action.index)) return { unchanged: true };
      shows = action.index;
      break;
    case "step": {
      const order: (number | "current")[] = [...revisions.map((_, i) => i), "current"];
      const next = order[order.indexOf(shows) + action.by];
      if (next === undefined) return { unchanged: true };
      shows = next;
      break;
    }
    case "changes":
      if (!revisions.length) return { unchanged: true };
      changes = action.on;
      break;
    case "restore": {
      const from = at(action.index);
      if (!from) return { unchanged: true };
      const refused = cannotKeep(block);
      if (refused) return { refused };
      const newest = revisions[revisions.length - 1];
      if (newest?.text !== block.text) {
        revisions.push({ number: block.current, date: today, name: "", text: block.text });
        message = `Kept revision ${block.current} and restored revision ${from.number}.`;
      } else message = `Restored revision ${from.number}.`;
      body = from.text;
      shows = "current";
      break;
    }
    case "rename": {
      const r = at(action.index);
      if (!r) return { unchanged: true };
      const name = action.name.replace(/\s*[\r\n]+\s*/g, " ").trim();
      if (name.includes("%%")) return { refused: "A revision's name can't contain %%." };
      r.name = name;
      break;
    }
    case "delete":
      if (!at(action.index)) return { unchanged: true };
      revisions.splice(action.index, 1);
      shows = "current";
      break;
  }
  const starts = lineStarts(text);
  const header = lineInfo(text, starts, block.start);
  const regionEnd = lineInfo(text, starts, blockLastLine(block)).to;
  const before = text.slice(header.to, regionEnd);
  const oldBody = text.slice(header.to, lineInfo(text, starts, block.end).to);
  const newBody = body === null ? oldBody : blockLines(body.split("\n")).slice(1).map((l) => "\n" + l).join("");
  const kept = runLines(revisions, shows, changes);
  const after = newBody + (kept.length ? "\n\n" + kept.join("\n") : "");
  if (after === before) return { unchanged: true };
  const change = smallestChange(before, after, header.to);
  return message ? { change, message } : { change };
}

// ---------- The toolbar's controls ----------

export interface RevisionMenuItem {
  label: string;
  index: number | "current";
  shown: boolean;
}

/** A revision's label: "Revision 2", then its date and name when it has them. */
export function revisionLabel(r: Pick<KeptRevision, "number" | "date" | "name">): string {
  return [`Revision ${r.number}`, r.date, r.name].filter(Boolean).join(" · ");
}

/** The revisions in a block's selector menu, newest first, with the one shown marked ("New revision" follows them). */
export function revisionMenu(block: WritingBlock): RevisionMenuItem[] {
  const items: RevisionMenuItem[] = [{ label: `Revision ${block.current} · current`, index: "current", shown: block.shows === "current" }];
  for (let i = block.revisions.length - 1; i >= 0; i--) {
    const r = block.revisions[i];
    if (r) items.push({ label: revisionLabel(r), index: i, shown: block.shows === i });
  }
  return items;
}

/** Which revision controls a block's toolbar shows (spec writing-blocks, "The block's toolbar"). */
export interface ToolbarControls {
  /** The selector's label, or null for a free-write block. */
  selector: string | null;
  /** Whether Show edits is offered: the shown revision has one before it. */
  changes: boolean;
  /** Restore, Rename and Delete: only while a kept revision is shown. */
  icons: boolean;
}

export function toolbarControls(block: WritingBlock): ToolbarControls {
  if (block.type !== "revision") return { selector: null, changes: false, icons: false };
  return { selector: `Revision ${shownNumber(block)}`, changes: previousRevision(block) !== null, icons: showsKept(block) };
}

// ---------- Guards while editing ----------

/**
 * Keep every line of writing quoted, however an edit removes text (a selection, a key Inkwell doesn't handle):
 * - an edit that removes the line break before a line of writing takes that line's `> ` too (and the previous
 *   line's `\\` break mark), so the `> ` never ends up mid-line;
 * - an edit that starts at a line's very start, taking its `> ` (a triple-clicked paragraph, Cmd+Backspace to the
 *   line's start), puts the `> ` back in front of what's left, unless it removes whole lines only.
 */
export function widenJoin(text: string, from: number, to: number, insert = ""): TextChange {
  if (to <= from) return { from, to, insert };
  const starts = lineStarts(text);
  const atLineStart = (pos: number) => pos === 0 || text[pos - 1] === "\n";
  for (const b of findBlocks(text)) {
    for (let n = b.start + 1; n <= b.end; n++) {
      const line = lineInfo(text, starts, n);
      const p = prefixLength(line.text);
      if (from === line.from && p > 0) {
        if (!insert && atLineStart(to)) return { from, to, insert };
        // Whatever is left of the line `to` lands in gets this line's `> `, in place of its own.
        let wideTo = to;
        for (let m = n; m <= b.end; m++) {
          const other = lineInfo(text, starts, m);
          if (to >= other.from && to < other.from + prefixLength(other.text)) wideTo = other.from + prefixLength(other.text);
        }
        return { from, to: wideTo, insert: line.text.slice(0, p) + insert };
      }
      if (from >= line.from || to < line.from) continue;
      // The line break before this line is being removed: take its `> `, and the previous line's `\\` break mark.
      const prev = lineInfo(text, starts, n - 1);
      const wideFrom = n > b.start + 1 && from === prev.to && endsWithBreak(prev.text) ? prev.to - 1 : from;
      const wideTo = p > 0 && to < line.from + p ? line.from + p : to;
      if (wideFrom !== from || wideTo !== to) return { from: wideFrom, to: wideTo, insert };
    }
  }
  return { from, to, insert };
}

/**
 * Whether an edit would break a block's hidden header (`> [!writing]`), which Live Preview never shows: typing
 * before or in it, joining it onto the line above, or joining the first paragraph onto it. Deleting the whole
 * block, or whole lines above it, is fine.
 */
export function breaksHeader(text: string, from: number, to: number, insert: string): boolean {
  const starts = lineStarts(text);
  const atLineStart = (pos: number) => pos === 0 || text[pos - 1] === "\n";
  return findBlocks(text).some((b) => {
    const header = lineInfo(text, starts, b.start);
    const last = lineInfo(text, starts, b.end);
    // The header line and the line breaks on either side of it.
    const bodyFrom = b.end > b.start ? lineInfo(text, starts, b.start + 1).from : header.to + 1;
    if (to === from) return from >= header.from && from <= header.to && !(from === header.from && insert.endsWith("\n"));
    if (from <= header.from && to >= last.to) return false;
    if (to === header.from && atLineStart(from)) return false;
    return from < bodyFrom && to > header.from - 1 && to >= header.from;
  });
}

/**
 * Where the cursor goes if it would rest somewhere the writer can't see: on a block's hidden header, or by its
 * folded kept revisions (their edges and the blank line above them). Null to leave it. `previous` is where it came from;
 * `pointer` is true for a click or tap.
 * - Header: into the writing (from above, or a click); out to the line above (Left or Up from the first paragraph);
 *   into the last paragraph (Up from below the block).
 * - Kept revisions: past them in the direction of travel, below them or back into the writing. With the cursor
 *   strictly inside them (opened by a click), it's left alone, so they can still be edited by hand.
 * Locked blocks (showing a kept revision) have their own rule, `outsideLocked`.
 */
export function cursorStop(text: string, head: number, previous: number, pointer: boolean): number | null {
  const starts = lineStarts(text);
  for (const b of findBlocks(text)) {
    if (showsKept(b)) continue;
    const header = lineInfo(text, starts, b.start);
    const last = lineInfo(text, starts, b.end);
    if (head >= header.from && head <= header.to && b.end > b.start) {
      const first = lineInfo(text, starts, b.start + 1);
      const writing = first.from + prefixLength(first.text);
      if (pointer || previous <= header.from) return writing;
      if (previous > last.to) return last.to;
      return header.from > 0 ? header.from - 1 : writing;
    }
    if (!b.run) continue;
    const open = lineInfo(text, starts, b.run.start);
    const close = lineInfo(text, starts, b.run.end);
    const inGap = (head > last.to && head <= open.from) || head === close.to;
    if (!inGap) continue;
    const forward = !pointer && previous < head;
    if (forward) return close.to < text.length ? close.to + 1 : null;
    return last.to;
  }
  return null;
}

/**
 * Text typed on the blank line straight below a block would join the block (Markdown's lazy continuation): keep a
 * blank line between them by starting the typed text on the next line.
 */
export function keepApart(text: string, from: number, to: number, insert: string): TextChange {
  if (to !== from || !insert || insert.startsWith("\n")) return { from, to, insert };
  const starts = lineStarts(text);
  for (const b of findBlocks(text)) {
    if (b.run) continue;
    const below = lineInfo(text, starts, b.end + 1);
    if (b.end + 1 < starts.length && below.text.trim() === "" && from === below.from && below.to === below.from) {
      return { from, to, insert: "\n" + insert };
    }
  }
  return { from, to, insert };
}

/** A block's kept revisions (with its shows line), the blank line above them and the line break after, as offsets. */
export interface GuardedRun {
  /** The whole block, header to the last closing `%%`: deleting all of it at once is allowed. */
  blockFrom: number;
  /** The blank line above the comments, through the line break after the last closing `%%`. */
  from: number;
  to: number;
  /** The comments themselves, first `%%` to last: with the cursor in here, the writer is editing them by hand. */
  commentFrom: number;
  commentTo: number;
}

export function guardedRuns(text: string): GuardedRun[] {
  const starts = lineStarts(text);
  const out: GuardedRun[] = [];
  for (const b of findBlocks(text)) {
    if (!b.run) continue;
    const open = lineInfo(text, starts, b.run.start);
    const close = lineInfo(text, starts, b.run.end);
    out.push({
      blockFrom: lineInfo(text, starts, b.start).from,
      from: lineInfo(text, starts, b.end).to + 1,
      to: Math.min(close.to + 1, text.length),
      commentFrom: open.from,
      commentTo: close.to,
    });
  }
  return out;
}

/**
 * Whether an edit (`from`–`to` replaced) would damage kept revisions by accident: it touches the comments or the
 * blank line above them, while the cursor wasn't in them and the edit isn't deleting the whole block.
 */
export function damagesRevisions(
  drafts: GuardedRun[],
  from: number,
  to: number,
  cursorFrom: number,
  cursorTo: number,
  insert = ""
): boolean {
  return drafts.some((d) => {
    // Strictly inside: at the comment's edges, the writer has only arrived next to it.
    if (cursorFrom > d.commentFrom && cursorTo < d.commentTo) return false;
    if (from <= d.blockFrom && to >= d.commentTo) return false;
    if (to > from) return from < d.to && to > d.from;
    // A line break typed at the very end of the draft adds a line below it.
    if (from === d.commentTo && insert.startsWith("\n")) return false;
    return from >= d.from && from < d.to;
  });
}

// ---------- Edits: what changed since the revision before ----------

export interface DiffSegment {
  kind: "same" | "added" | "removed";
  text: string;
  /** Where the segment sits in the current text: its start, or for removed text, the point it was removed from. */
  at: number;
}

/**
 * The changes from one revision to the next, in order. Paragraph breaks are text too, so adding or
 * removing one is a change. Bounded in time: a very long, heavily rewritten block gets a coarser diff, never a hang.
 */
export function diffSegments(before: string, after: string): DiffSegment[] {
  const out: DiffSegment[] = [];
  let b = 0;
  for (const c of presentableDiff(before, after, { scanLimit: 2000, timeout: 50 })) {
    if (c.fromB > b) out.push({ kind: "same", text: after.slice(b, c.fromB), at: b });
    if (c.toA > c.fromA) out.push({ kind: "removed", text: before.slice(c.fromA, c.toA), at: c.fromB });
    if (c.toB > c.fromB) out.push({ kind: "added", text: after.slice(c.fromB, c.toB), at: c.fromB });
    b = c.toB;
  }
  if (b < after.length) out.push({ kind: "same", text: after.slice(b), at: b });
  return out;
}

export interface ReviewSpan {
  kind: "same" | "added" | "removed";
  text: string;
}

/**
 * The review as paragraphs of spans, for drawing a rendered block: the current text's paragraphs, with removed
 * text in place. Paragraph breaks aren't marked: an added one simply starts a paragraph, and a removed one leaves
 * the joined text together.
 */
export function reviewParagraphs(segments: DiffSegment[]): ReviewSpan[][] {
  const paras: ReviewSpan[][] = [[]];
  const push = (kind: ReviewSpan["kind"], text: string) => {
    if (text) paras[paras.length - 1]?.push({ kind, text });
  };
  for (const seg of segments) {
    const parts = seg.text.split("\n");
    parts.forEach((part, i) => {
      // A removed Shift+Enter break: its `\` isn't shown either.
      if (seg.kind === "removed" && i < parts.length - 1 && endsWithBreak(part)) part = part.slice(0, -1);
      if (i > 0) {
        // A removed break joins its text with a space; a kept or added one starts a paragraph.
        if (seg.kind === "removed") {
          if (part || parts[i - 1]) push("removed", " ");
        }
        else paras.push([]);
      }
      push(seg.kind, part);
    });
  }
  return paras;
}

/** The current text's paragraphs, clean (Edited), as spans. */
export function plainParagraphs(text: string): ReviewSpan[][] {
  return text.split("\n").map((line) => (line ? [{ kind: "same" as const, text: line }] : []));
}

// ---------- Showing a kept revision: the block is locked ----------

/** A block showing a kept revision, from its header to the end of its kept revisions: read-only while editing. */
export interface LockedRange {
  from: number;
  to: number;
}

export function lockedRanges(text: string): LockedRange[] {
  const starts = lineStarts(text);
  return findBlocks(text)
    .filter(showsKept)
    .map((b) => ({ from: lineInfo(text, starts, b.start).from, to: lineInfo(text, starts, blockLastLine(b)).to }));
}

/**
 * Where the cursor goes if it would land inside a locked block: past it, in the direction it was moving
 * (below the block when coming from above or from a click inside, above it when coming from below).
 * Null if it's not inside one.
 */
export function outsideLocked(ranges: LockedRange[], head: number, previous: number, docLength: number): number | null {
  const r =
    ranges.find((x) => head > x.from && head < x.to) ??
    ranges.find((x) => head === x.from && previous > x.to) ??
    // Its very end is locked too, unless the note ends there and there is nowhere else to go.
    ranges.find((x) => head === x.to && x.to < docLength);
  if (!r) return null;
  if (previous >= r.to && r.from > 0) return r.from - 1;
  return Math.min(r.to + 1, docLength);
}

/**
 * Whether an edit touches a locked block, its first and last character included. Deleting the whole block at once
 * is allowed, and so is a line break typed at its very end (a new line below it).
 */
export function touchesLocked(ranges: LockedRange[], from: number, to: number, insert = ""): boolean {
  return ranges.some((r) => {
    if (from <= r.from && to >= r.to) return false;
    if (to > from) return from < r.to && to > r.from;
    if (from === r.to && insert.startsWith("\n")) return false;
    if (from === r.from && insert.endsWith("\n")) return false;
    return from >= r.from && from <= r.to;
  });
}

// ---------- Paragraphs and line breaks, for drawing ----------

/**
 * Paragraphs as lines of spans: a line whose text ends with a line-break `\` continues into the next line of the
 * same paragraph (drawn without a first-line indent). The `\` itself is never shown.
 */
export function withLineBreaks(paras: ReviewSpan[][]): ReviewSpan[][][] {
  const out: ReviewSpan[][][] = [];
  let continuing = false;
  for (const spans of paras) {
    const line = spans.map((sp) => ({ ...sp }));
    const k = line.length - 1;
    const last = line[k];
    const breaks = !!last && last.kind !== "removed" && endsWithBreak(last.text);
    if (breaks && last) {
      last.text = last.text.slice(0, -1);
      if (!last.text) line.splice(k, 1);
    }
    const para = continuing ? out[out.length - 1] : undefined;
    if (para) para.push(line);
    else out.push([line]);
    continuing = breaks;
  }
  return out;
}

/**
 * For each paragraph Obsidian renders in a block (lines separated by blank lines), whether each of its line breaks
 * is a Shift+Enter line break (true) or the start of a new paragraph of writing (false).
 */
export function breakKinds(block: WritingBlock): boolean[][] {
  const groups: boolean[][] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length) groups.push(current.slice(0, -1).map((l) => endsWithBreak(l)));
    current = [];
  };
  for (const line of block.lines) {
    if (line.trim() === "") flush();
    else current.push(line);
  }
  flush();
  return groups;
}
