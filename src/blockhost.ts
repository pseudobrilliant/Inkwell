/**
 * Inkwell's side of writing blocks: what it does around them, kept out of the block code itself
 * (openspec/changes/archive/2026-11-26-writing-blocks/design.md, decision 10). The blocks call this through `WritingBlockHost`.
 */
import type { App, TFile } from "obsidian";
import type InkwellPlugin from "./main";
import { blockAtLine, findBlocks, previousRevision, REVISION, wrapBody, type RevisionAction, type WritingBlock } from "./writingblocks";
import { reviseInEditor, wordCountTool, type WritingBlockHost } from "./writingblocktoolbar";
import { newWritingBlock, writingBlockEditor } from "./writingblockeditor";
import { registerWritingBlockView } from "./writingblockview";
import { TypewriterMode } from "./integrations/typewriter-mode";

/**
 * Typewriter Mode, if installed, is on only while the writer is writing in a block.
 * The toolbar's tools are the word count, then the writing timer; each revision a block keeps stops and logs the timer (spec writing-timer).
 * Words the writer types in blocks go to Inkwell's word log (spec word-log).
 */
export function blockHost(plugin: InkwellPlugin): WritingBlockHost {
  const typewriter = new TypewriterMode(plugin.app);
  return {
    app: plugin.app,
    tools: [wordCountTool, plugin.timer.tool],
    onWritingInBlock: (writing) => typewriter.writingInBlock(writing),
    onRevisionKept: ({ sourcePath, text }) => void plugin.timer.revisionKept(sourcePath, text),
    onBlockWords: (sourcePath, words) => plugin.words.add(sourcePath, words),
  };
}

/** Whether a note has a writing block, so its writing counts. */
export async function hasWritingBlock(app: App, file: TFile): Promise<boolean> {
  return findBlocks(await app.vault.cachedRead(file)).length > 0;
}

/**
 * "Put in a writing block": wrap a note's body, below its frontmatter, in one block, so its writing counts from now
 * on (spec writing-blocks, "Writing that won't count"). Written with `vault.process`, which the word log never counts.
 * Returns whether the note changed.
 */
export async function putInWritingBlock(app: App, file: TFile): Promise<boolean> {
  let changed = false;
  await app.vault.process(file, (text) => {
    const next = wrapBody(text, REVISION);
    if (next === null) return text;
    changed = true;
    return next;
  });
  return changed;
}

/** The revision commands, each offered only with the cursor in a revision block it can act on (spec writing-blocks). */
const REVISION_COMMANDS: { id: string; name: string; action: (b: WritingBlock) => RevisionAction | null }[] = [
  { id: "block-new-revision", name: "New revision", action: () => ({ kind: "new" }) },
  { id: "block-toggle-edits", name: "Show or hide edits", action: (b) => (previousRevision(b) ? { kind: "changes", on: !b.changes } : null) },
  { id: "block-previous-revision", name: "Show previous revision", action: (b) => (b.shows === 0 || !b.revisions.length ? null : { kind: "step", by: -1 }) },
  { id: "block-next-revision", name: "Show next revision", action: (b) => (b.shows === "current" ? null : { kind: "step", by: 1 }) },
];

export function registerWritingBlocks(plugin: InkwellPlugin): void {
  const host = blockHost(plugin);
  plugin.registerEditorExtension(writingBlockEditor(host));
  registerWritingBlockView(plugin, host);

  plugin.addCommand({ id: "new-writing-block", name: "New writing block", editorCallback: (editor) => newWritingBlock(editor) });
  plugin.addCommand({ id: "new-revision-block", name: "New revision block", editorCallback: (editor) => newWritingBlock(editor, REVISION) });
  for (const { id, name, action } of REVISION_COMMANDS) {
    plugin.addCommand({
      id,
      name,
      editorCheckCallback: (checking, editor, info) => {
        const block = blockAtLine(findBlocks(editor.getValue()), editor.getCursor().line);
        const act = block?.type === "revision" ? action(block) : null;
        if (!block || !act) return false;
        if (!checking) reviseInEditor(editor, info.file?.path ?? null, block.start, act, host);
        return true;
      },
    });
  }
  plugin.registerEvent(
    plugin.app.workspace.on("editor-menu", (menu, editor, info) => {
      menu.addItem((i) => i.setTitle("New writing block").setIcon("pencil-line").onClick(() => newWritingBlock(editor)));
      menu.addItem((i) => i.setTitle("New revision block").setIcon("file-diff").onClick(() => newWritingBlock(editor, REVISION)));
      const block = blockAtLine(findBlocks(editor.getValue()), editor.getCursor().line);
      if (block?.type !== "revision") return;
      menu.addItem((i) =>
        i.setTitle("New revision").setIcon("copy-plus").onClick(() => reviseInEditor(editor, info.file?.path ?? null, block.start, { kind: "new" }, host))
      );
    })
  );
}
