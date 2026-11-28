/**
 * Counting the words in writing blocks, and telling the writer's own edits from everything else (spec word-log).
 * Pure, and part of the block code: it imports only the block model, so the block can count without Inkwell.
 */
import { findBlocks, isHeader, previousRevision, shownNumber, shownText, showsKept, type WritingBlock } from "./writingblocks";

/** Count prose words: ignores frontmatter, code blocks, comments (so a writing block's kept revisions), writing block headers, link targets. */
export function countWords(text: string): number {
  const prose = text
    .replace(/^---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/%%[\s\S]*?%%/g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .split("\n")
    .filter((line) => !isHeader(line))
    .join("\n")
    .replace(/!?\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1");
  return prose.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0;
}

/** The words in a note's writing blocks: each block's current text, never its kept revisions or anything outside it. */
export function blockWords(text: string): number {
  let n = 0;
  for (const b of findBlocks(text)) n += countWords(b.text);
  return n;
}

const plural = (n: number) => `${n.toLocaleString()} ${n === 1 ? "word" : "words"}`;

/**
 * What the word count tool shows for a block: the words in the revision it shows, and, when there's a revision
 * before that one, how far the writing has moved since it (spec writing-blocks, "The block's word count").
 */
export function wordCountLabel(block: WritingBlock): { text: string; label: string } {
  const now = countWords(shownText(block));
  const shown = showsKept(block) || block.revisions.length ? `revision ${shownNumber(block)}` : "this block";
  const before = previousRevision(block);
  if (!before) return { text: plural(now), label: `${plural(now)} in ${shown}` };
  const then = countWords(before.text);
  const change = now - then;
  const sign = change > 0 ? "+" : change < 0 ? "−" : "±";
  return {
    text: `${plural(now)} (${sign}${Math.abs(change).toLocaleString()})`,
    label: `${plural(now)} in ${shown}, ${plural(then)} in revision ${before.number}`,
  };
}

/** The user event on edits Inkwell's block keys make for the writer (Enter, Shift+Enter, Backspace, Delete in a block). */
export const INKWELL_EDIT = "inkwell.block-key";

/** The user event on Inkwell's revision changes (keeping, showing, restoring): never the writer's typing. */
export const REVISION_EDIT = "inkwell.block-revision";

/**
 * Inkwell's last revision change in an editor, so undoing or redoing it isn't counted as writing: a Restore puts
 * back words the writer didn't type, and undo takes them away again (spec writing-blocks, "Restore a revision").
 * Changes are compared as their JSON (CodeMirror's `ChangeSet.toJSON`).
 */
export class RevisionHistory {
  private last: string[] = [];

  /** A revision change landed: its changes, and their inverse. */
  kept(changes: string, inverse: string): void {
    this.last = [changes, inverse];
  }

  /** Whether an edit is the undo or redo of the last revision change. */
  undoes(userEvent: string | undefined, changes: string): boolean {
    return (userEvent === "undo" || userEvent === "redo") && this.last.includes(changes);
  }
}

/**
 * Whether an edit is the writer's own writing: typing, deleting, moving text, undo and redo, and Inkwell's block keys.
 * An edit with no user event (a note reloaded after sync or another app, Inkwell's own rewrites) isn't, and neither
 * is a revision change (`REVISION_EDIT`).
 */
export function countsAsWriting(userEvent: string | undefined): boolean {
  if (!userEvent) return false;
  if (userEvent === "undo" || userEvent === "redo" || userEvent === INKWELL_EDIT) return true;
  return ["input", "delete", "move"].some((e) => userEvent === e || userEvent.startsWith(e + "."));
}

/** Words written in a note's blocks, ready to log. */
export interface BlockWordsReport {
  sourcePath: string;
  words: number;
}

/**
 * The words the writer adds to an editor's blocks, without counting on every keystroke. The first counted edit records
 * the block words before it (the baseline). `settle` (after a pause, on blur, on close) reports the change since, and so
 * does an edit that isn't the writer's, up to the text before it, so a change from sync never lands in what's reported.
 */
export class BlockWordTally {
  private open: { sourcePath: string; words: number } | null = null;

  get counting(): boolean {
    return this.open !== null;
  }

  /** An edit changed the note. `before` is the note's text before it, read only when needed. */
  edit(counted: boolean, sourcePath: string | null, before: () => string): BlockWordsReport | null {
    if (!counted) return this.close(before);
    if (this.open && this.open.sourcePath === sourcePath) return null;
    const report = this.close(before);
    if (sourcePath !== null) this.open = { sourcePath, words: blockWords(before()) };
    return report;
  }

  /** The writer paused, left, or closed the note: report what changed, measured on the text now. */
  settle(now: () => string): BlockWordsReport | null {
    return this.close(now);
  }

  private close(text: () => string): BlockWordsReport | null {
    const open = this.open;
    if (!open) return null;
    this.open = null;
    const words = blockWords(text()) - open.words;
    return words ? { sourcePath: open.sourcePath, words } : null;
  }
}
