/**
 * A short story's revisions: the kept revisions of its draft's revision block (ADR 0009). They replace whole-draft
 * snapshots in `Archive/`; snapshot notes already there are left as they are.
 */
import { Notice, type App, type TFile } from "obsidian";
import type InkwellPlugin from "./main";
import type { Story } from "./stories";
import { blockHost } from "./blockhost";
import { findBlocks, revisionLabel, type RevisionAction, type WritingBlock } from "./writingblocks";
import { countWords } from "./wordcount";
import { reviseInFile } from "./writingblocktoolbar";

export interface DraftRevision {
  /** The kept revision's index in its block, or "current". */
  index: number | "current";
  number: number;
  /** "Revision 2 · 2026-11-20 · Tighter ending", or "Revision 3 · current". */
  label: string;
  words: number;
  /** The draft's block shows this revision. */
  shown: boolean;
}

/** A block's revisions as the story panel lists them: oldest first, the current one last. */
export function revisionRows(block: WritingBlock): DraftRevision[] {
  const rows: DraftRevision[] = block.revisions.map((r, index) => ({
    index,
    number: r.number,
    label: revisionLabel(r),
    words: countWords(r.text),
    shown: block.shows === index,
  }));
  rows.push({
    index: "current",
    number: block.current,
    label: `Revision ${block.current} · current`,
    words: countWords(block.text),
    shown: block.shows === "current",
  });
  return rows;
}

/** The draft's first revision block, which holds the story's revisions, or null when it has none. */
export async function draftBlock(app: App, draft: TFile): Promise<WritingBlock | null> {
  return findBlocks(await app.vault.cachedRead(draft)).find((b) => b.type === "revision") ?? null;
}

/** The story's revisions, or an empty list when its draft has no revision block. */
export async function draftRevisions(app: App, draft: TFile): Promise<DraftRevision[]> {
  const block = await draftBlock(app, draft);
  return block ? revisionRows(block) : [];
}

/** Act on the draft's revision block, as its toolbar would. Returns whether the draft changed. */
async function reviseDraft(plugin: InkwellPlugin, story: Story, action: RevisionAction): Promise<boolean> {
  const { app } = plugin;
  const draft = story.draft;
  if (!draft) {
    new Notice("This story has no draft yet.");
    return false;
  }
  // Read fresh, not cached: the block is checked against the note again as it's changed.
  const block = findBlocks(await app.vault.read(draft)).find((b) => b.type === "revision");
  if (!block) {
    new Notice("This draft has no revision block to keep revisions in.");
    return false;
  }
  return (await reviseInFile(app, draft, block.start, block, action, blockHost(plugin))) !== null;
}

/** "New revision" from the story panel: keep the draft's current text as a revision. */
export async function keepDraftRevision(plugin: InkwellPlugin, story: Story): Promise<boolean> {
  const kept = await reviseDraft(plugin, story, { kind: "new" });
  if (kept) new Notice("Kept a new revision of the draft.");
  return kept;
}

/** Show one of the draft's revisions in its block (a row in the story panel). */
export async function showDraftRevision(plugin: InkwellPlugin, story: Story, index: number | "current"): Promise<boolean> {
  return reviseDraft(plugin, story, { kind: "show", index });
}
