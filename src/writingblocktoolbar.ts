/**
 * The writing block's toolbar, and acting on a block's revisions from it (or from a command).
 * One toolbar is drawn in both places a block appears: the rendered callout's title, and the header line while
 * editing, so it looks the same in each. What it shows comes from the block type: a revision block's selector,
 * Show edits and revision icons, or the free-write block's label (spec writing-blocks, "The block's toolbar").
 *
 * Writing blocks don't depend on the rest of Inkwell (design decision 10). The host (Inkwell) passes in what it
 * wants done around an action, such as stopping the writing timer, through `WritingBlockHost`.
 */
import { Menu, Modal, Notice, setIcon, type App, type Editor, type TFile } from "obsidian";
import type { EditorView } from "@codemirror/view";
import {
  blockSignature,
  findBlocks,
  localDay,
  revisionLabel,
  revisionMenu,
  reviseBlock,
  shownRevision,
  toolbarControls,
  type RevisionAction,
  type TextChange,
  type WritingBlock,
} from "./writingblocks";
import { REVISION_EDIT, wordCountLabel } from "./writingblockwords";

/**
 * A control the host adds to a block's toolbar, drawn at the far right, after the revision controls. The tool decides
 * for itself whether to show anything for this block; the block code knows nothing about what it does.
 */
export interface BlockTool {
  id: string;
  /** Draw into `el` for this block, or leave it empty. Called on each toolbar draw. */
  render(el: HTMLElement, ctx: { sourcePath: string; block: WritingBlock }): void;
  /**
   * Called on `el`, already drawn, when the block's writing changed while the writer types in it, without a new
   * toolbar. Tools that show the writing (the word count) refresh here; others leave it out.
   */
  update?(el: HTMLElement, ctx: { sourcePath: string; block: WritingBlock }): void;
}

/** The word count: the words in the revision shown, and the change since the revision before it. */
export const wordCountTool: BlockTool = {
  id: "words",
  render(el, ctx) {
    el.createSpan({ cls: "inkwell-wordcount-tool" });
    this.update?.(el, ctx);
  },
  update(el, { block }) {
    const span = el.find(".inkwell-wordcount-tool");
    if (!span) return;
    const { text, label } = wordCountLabel(block);
    span.setText(text);
    span.setAttr("aria-label", label);
  },
};

/** Refresh the tools in a drawn toolbar that can update in place, for the block as it is now. */
export function updateTools(bar: HTMLElement, block: WritingBlock, ctx: ToolbarContext): void {
  const { sourcePath } = ctx;
  if (sourcePath === null) return;
  for (const tool of ctx.tools) {
    if (!tool.update) continue;
    const el = bar.querySelector<HTMLElement>(`.inkwell-wb-tool[data-tool="${tool.id}"]`);
    if (el) tool.update(el, { sourcePath, block });
  }
}

/** Where a toolbar is drawn: the note it's in (null for an embed with no file), and the tools to draw. */
export interface ToolbarContext {
  sourcePath: string | null;
  tools: readonly BlockTool[];
}

export interface WritingBlockHost {
  /** For the toolbar's prompts (renaming and deleting a revision). */
  app: App;
  /** Tools shown in every block's toolbar, at the far right after the revision controls. */
  tools: readonly BlockTool[];
  /** Called when a block keeps a revision ("New revision"), with the note's path and text after it. */
  onRevisionKept(note: { sourcePath: string; text: string }): void;
  /**
   * Called when the writer starts or stops writing in a block: the cursor moves into or out of one in the focused
   * editor (Live Preview), or that editor closes. Called only when the answer changes, for each editor.
   */
  onWritingInBlock(writing: boolean): void;
  /**
   * Called with the net words the writer added to a note's blocks (negative when they cut), after they pause, leave
   * the editor or close it. Only the writer's own edits count: never a revision action, Inkwell's rewrites or sync.
   */
  onBlockWords(sourcePath: string, words: number): void;
}

export interface BlockType {
  id: string;
  label: string;
}

/** The revision block: write, keep revisions, see what changed, go back. */
export const REVISION_BLOCK: BlockType = { id: "revision", label: "Revision" };

/** The free-write block, the default: just the box, with no revisions. */
export const FREEWRITE_BLOCK: BlockType = { id: "freewrite", label: "Free-write" };

/** The type of a block, from its header (spec writing-blocks, "Block types and options"). */
export function blockTypeOf(block: WritingBlock): BlockType {
  return block.type === "revision" ? REVISION_BLOCK : FREEWRITE_BLOCK;
}

/**
 * A toolbar control: a tap on it never moves the editor's cursor (it's not a click in the writing) and never opens
 * the Markdown of Obsidian's rendered callout.
 */
function control(el: HTMLElement, onTap: (e: MouseEvent) => void): void {
  el.addEventListener("mousedown", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  el.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    onTap(e);
  });
}

/** Asks for a kept revision's name. */
class RenameModal extends Modal {
  constructor(
    app: App,
    private label: string,
    private name: string,
    private onSave: (name: string) => void
  ) {
    super(app);
  }

  onOpen(): void {
    this.titleEl.setText(`Rename ${this.label.split(" · ")[0]?.toLowerCase() ?? "revision"}`);
    const input = this.contentEl.createEl("input", { type: "text", cls: "inkwell-wb-rename", value: this.name });
    input.setAttr("placeholder", "No name");
    const save = () => {
      this.onSave(input.value);
      this.close();
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        save();
      }
    });
    const buttons = this.contentEl.createDiv({ cls: "modal-button-container" });
    buttons.createEl("button", { text: "Save", cls: "mod-cta" }).addEventListener("click", save);
    buttons.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.close());
    window.setTimeout(() => input.select(), 0);
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

/** Asks the writer to confirm deleting a kept revision. */
class DeleteModal extends Modal {
  constructor(
    app: App,
    private label: string,
    private onDelete: () => void
  ) {
    super(app);
  }

  onOpen(): void {
    this.titleEl.setText(`Delete ${this.label.split(" · ")[0]?.toLowerCase() ?? "revision"}?`);
    this.contentEl.createEl("p", { text: `${this.label}: its text is removed from this note.` });
    const buttons = this.contentEl.createDiv({ cls: "modal-button-container" });
    buttons.createEl("button", { text: "Delete", cls: "mod-warning" }).addEventListener("click", () => {
      this.onDelete();
      this.close();
    });
    buttons.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.close());
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

/**
 * Draw a block's toolbar into `container`: for a revision block, the selector, Show edits and (on a kept revision) the
 * Restore, Rename and Delete icons; for a free-write block, its label. Then the host's tools at the far right.
 */
export function renderToolbar(
  container: HTMLElement,
  block: WritingBlock,
  onAct: (action: RevisionAction) => void,
  ctx: ToolbarContext & { app: App }
): HTMLElement {
  const bar = container.createDiv({ cls: "inkwell-wb-toolbar" });
  bar.setAttr("role", "toolbar");
  const controls = toolbarControls(block);
  if (controls.selector === null) bar.createSpan({ cls: "inkwell-wb-type", text: blockTypeOf(block).label });
  else {
    const group = bar.createDiv({ cls: "inkwell-wb-revisions" });
    const selector = group.createEl("button", { cls: "inkwell-wb-selector", attr: { "aria-label": "Revisions", "aria-haspopup": "menu" } });
    selector.createSpan({ text: controls.selector });
    setIcon(selector.createSpan({ cls: "inkwell-wb-chevron" }), "chevron-down");
    control(selector, (e) => {
      const menu = new Menu();
      for (const item of revisionMenu(block)) {
        menu.addItem((i) =>
          i
            .setTitle(item.label)
            .setChecked(item.shown)
            .onClick(() => {
              if (!item.shown) onAct({ kind: "show", index: item.index });
            })
        );
      }
      menu.addSeparator();
      menu.addItem((i) => i.setTitle("New revision").setIcon("copy-plus").onClick(() => onAct({ kind: "new" })));
      menu.showAtMouseEvent(e);
    });
    if (controls.changes) {
      // Named for what a tap does next: show the edits on clean text, or hide them again.
      const changes = group.createEl("button", { cls: "inkwell-wb-changes" });
      setIcon(changes.createSpan({ cls: "inkwell-wb-changes-icon" }), block.changes ? "eye-off" : "eye");
      changes.createSpan({ text: block.changes ? "Hide edits" : "Show edits" });
      changes.setAttr("aria-pressed", String(block.changes));
      changes.setAttr("aria-label", block.changes ? "Hide what changed since the revision before" : "Show what changed since the revision before");
      if (block.changes) changes.addClass("is-active");
      control(changes, () => onAct({ kind: "changes", on: !block.changes }));
    }
    const shown = shownRevision(block);
    if (controls.icons && shown && block.shows !== "current") {
      const index = block.shows;
      const label = revisionLabel(shown);
      const icon = (name: string, aria: string, onTap: () => void) => {
        const b = group.createEl("button", { cls: "clickable-icon inkwell-wb-icon", attr: { "aria-label": aria } });
        setIcon(b, name);
        control(b, onTap);
      };
      icon("rotate-ccw", "Restore this revision", () => onAct({ kind: "restore", index }));
      icon("pencil", "Rename this revision", () => new RenameModal(ctx.app, label, shown.name, (name) => onAct({ kind: "rename", index, name })).open());
      icon("trash-2", "Delete this revision", () => new DeleteModal(ctx.app, label, () => onAct({ kind: "delete", index })).open());
    }
  }
  const { sourcePath } = ctx;
  if (sourcePath !== null && ctx.tools.length) {
    const tools = bar.createDiv({ cls: "inkwell-wb-tools" });
    for (const tool of ctx.tools) {
      const el = tools.createSpan({ cls: "inkwell-wb-tool" });
      el.dataset.tool = tool.id;
      tool.render(el, { sourcePath, block });
    }
  }
  return bar;
}

interface ActionChange {
  change: TextChange;
  message?: string;
  /** A revision is being kept ("New revision"). */
  kept: boolean;
}

/** The change an action makes to the block that starts at `line`, with any refusal shown as a notice. */
function actionChange(text: string, line: number, action: RevisionAction): ActionChange | null {
  const block = findBlocks(text).find((b) => b.start === line);
  if (!block) return null;
  const r = reviseBlock(text, block, action, localDay());
  if ("refused" in r) {
    new Notice(r.refused);
    return null;
  }
  if ("unchanged" in r) return null;
  return { change: r.change, message: r.message, kept: action.kind === "new" };
}

function done(r: ActionChange, sourcePath: string | null, text: () => string, host: WritingBlockHost): void {
  if (r.message) new Notice(r.message);
  if (r.kept && sourcePath !== null) host.onRevisionKept({ sourcePath, text: text() });
}

/** Act on a block in an open editor (Live Preview or source mode). One transaction, so undo reverses it. */
export function reviseInView(view: EditorView, sourcePath: string | null, line: number, action: RevisionAction, host: WritingBlockHost): void {
  const r = actionChange(view.state.doc.toString(), line, action);
  if (!r) return;
  view.dispatch({ changes: r.change, userEvent: REVISION_EDIT });
  done(r, sourcePath, () => view.state.doc.toString(), host);
}

/**
 * Act on a block through Obsidian's editor (commands). Restore isn't offered here: it changes the writing, and only a
 * transaction Inkwell marks itself is sure to stay out of the word log.
 */
export function reviseInEditor(editor: Editor, sourcePath: string | null, line: number, action: RevisionAction, host: WritingBlockHost): void {
  if (action.kind === "restore") return;
  const r = actionChange(editor.getValue(), line, action);
  if (!r) return;
  editor.replaceRange(r.change.insert, editor.offsetToPos(r.change.from), editor.offsetToPos(r.change.to));
  done(r, sourcePath, () => editor.getValue(), host);
}

/**
 * Act on a block in a note that isn't open for editing (reading view, the story panel). The block is found again at
 * `line`, and only changed if it still shows and keeps what `expected` did, so a note that changed meanwhile is never
 * rewritten blindly. Returns the note's text after the change, or null if nothing changed.
 */
export async function reviseInFile(
  app: App,
  file: TFile,
  line: number,
  expected: WritingBlock,
  action: RevisionAction,
  host: WritingBlockHost
): Promise<string | null> {
  let applied: ActionChange | null = null;
  let after: string | null = null;
  let moved = false;
  await app.vault.process(file, (text) => {
    const block = findBlocks(text).find((b) => b.start === line);
    if (!block || blockSignature(block) !== blockSignature(expected)) {
      moved = true;
      return text;
    }
    applied = actionChange(text, line, action);
    if (!applied) return text;
    const { change } = applied;
    after = text.slice(0, change.from) + change.insert + text.slice(change.to);
    return after;
  });
  if (moved) new Notice("This block changed since it was shown. Try again.");
  const r: ActionChange | null = applied;
  const text = after;
  if (r && text !== null) done(r, file.path, () => text, host);
  return text;
}
