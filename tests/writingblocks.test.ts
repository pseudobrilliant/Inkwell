import { describe, expect, it } from "vitest";
import {
  backspaceAt,
  blockAtLine,
  convertTabbed,
  deleteAt,
  emptyBlock,
  enterAt,
  findBlocks,
  newBlockAt,
  quotePasted,
  breakKinds,
  endsWithBreak,
  shiftEnterAt,
  withLineBreaks,
  lockedRanges,
  writingAt,
  drafting,
  draftingAt,
  outsideLocked,
  touchesLocked,
  diffSegments,
  plainParagraphs,
  previousText,
  reviewParagraphs,
  type DiffSegment,
  damagesRevisions,
  guardedRuns,
  widenJoin,
  breaksHeader,
  cursorStop,
  keepApart,
  leaveAtEnd,
  reviseBlock,
  revisionMenu,
  shownText,
  tabbedRunAt,
  toolbarControls,
  unwrapBlocks,
  wrapLines,
  blockHeader,
  putInBlock,
  stillWriting,
  wrapBody,
  FREEWRITE,
  REVISION,
  type KeyEdit,
  type RevisionAction,
} from "../src/writingblocks";
import { blockTypeOf, FREEWRITE_BLOCK, REVISION_BLOCK, reviseInFile, type WritingBlockHost } from "../src/writingblocktoolbar";
import { BUILTIN_TEMPLATES, render } from "../src/templates";
import { BlockWordTally, blockWords, countsAsWriting, RevisionHistory, wordCountLabel } from "../src/writingblockwords";
import { FakeApp } from "./helpers/fake-app";

/** A kept revision, as [number, date, name, text]. */
type Kept = [number, string, string, string];

/** A block with kept revisions below it (ADR 0009), oldest first, and a shows line. */
const withKept = (now: string, kept: Kept[], shows = "current", header = "> [!writing|revision]") =>
  [
    header,
    ...now.split("\n").map((l) => (l ? `> ${l}` : ">")),
    "",
    `%% writing-block shows ${shows} %%`,
    ...kept.flatMap(([n, date, name, text]) => [[`%% writing-block revision ${n}`, date, name].filter(Boolean).join(" "), text, "%%"]),
  ].join("\n");

/** The usual block: "I have come back before.", with "I have been here before." kept as revision 1. */
const reviewed = (shows = "current") => withKept("I have come back before.", [[1, "2026-11-12", "", "I have been here before."]], shows, "> [!writing] Opening");

/** A block revised before revisions existed: an older first-draft comment. */
const legacy = (mode = "review") =>
  ["> [!writing] Opening", "> I have come back before.", "", `%% writing-block first-draft ${mode}`, "I have been here before.", "%%"].join("\n");

describe("finding writing blocks", () => {
  it("finds a writing callout and its text", () => {
    const [b, ...rest] = findBlocks("## Work\n> [!writing] Opening\n> The chapel door had never had a lock.\n\n## Reflection");
    expect(rest).toEqual([]);
    expect(b).toMatchObject({ start: 1, end: 2, title: "Opening", text: "The chapel door had never had a lock." });
  });

  it("finds two blocks, each with what it shows", () => {
    const blocks = findBlocks(`${reviewed("1")}\n\nBetween them.\n\n> [!writing|revision]\n> Second block.`);
    expect(blocks.map((b) => [b.text, b.shows])).toEqual([
      ["I have come back before.", 0],
      ["Second block.", "current"],
    ]);
  });

  it("a revision block with nothing kept is revision 1", () => {
    const [b] = findBlocks("> [!writing|revision]\n> Just written.");
    expect(b).toMatchObject({ type: "revision", revisions: [], shows: "current", changes: false, current: 1, run: null });
    expect(drafting(b!)).toBe(true);
  });

  it("missing comments mean nothing is kept", () => {
    const noBlank = reviewed().replace("\n\n%%", "\n%%");
    const wrongOpening = reviewed().replace("writing-block revision 1", "writing-block revisio 1").replace("writing-block shows current %%", "x");
    const unclosed = reviewed().replace(/\n%%$/, "");
    const deleted = "> [!writing|revision]\n> I have come back before.\n";
    for (const text of [noBlank, wrongOpening, unclosed, deleted]) {
      const [b] = findBlocks(text);
      expect(b?.revisions).toEqual([]);
      expect(b?.shows).toBe("current");
      expect(writingAt(text, text.indexOf("come back"))).toBe(true);
    }
  });

  it("reads a block's kept revisions and what it shows", () => {
    const text = withKept("I have come back, and the door is open.", [
      [1, "2026-11-12", "", "I have been here before."],
      [2, "2026-11-20", "Tighter ending", "I have come back before."],
    ]);
    const [b] = findBlocks(text);
    expect(b).toMatchObject({ current: 3, shows: "current", changes: false, legacy: false, run: { start: 3, end: 9 } });
    expect(b?.revisions).toEqual([
      { number: 1, date: "2026-11-12", name: "", text: "I have been here before.", start: 4, end: 6 },
      { number: 2, date: "2026-11-20", name: "Tighter ending", text: "I have come back before.", start: 7, end: 9 },
    ]);
    expect(shownText(b!)).toBe("I have come back, and the door is open.");
    const [one] = findBlocks(text.replace("shows current", "shows 1 changes"));
    expect(one).toMatchObject({ shows: 0, changes: true });
    expect(shownText(one!)).toBe("I have been here before.");
  });

  it("an older first draft reads as revision 1", () => {
    const [b] = findBlocks(legacy("edited"));
    expect(b).toMatchObject({ type: "revision", legacy: true, shows: "current", changes: false, current: 2, run: { start: 3, end: 5 } });
    expect(b?.revisions).toEqual([{ number: 1, date: "", name: "", text: "I have been here before.", start: 3, end: 5 }]);
    expect(findBlocks(legacy("review"))[0]).toMatchObject({ shows: "current", changes: true });
    expect(findBlocks(legacy("writing"))[0]).toMatchObject({ shows: 0, changes: false });
  });

  it("a shows line naming no kept revision shows the current one", () => {
    const text = withKept("Now.", [[1, "2026-11-12", "", "One."], [2, "2026-11-20", "", "Two."]], "4");
    expect(findBlocks(text)[0]?.shows).toBe("current");
  });

  it("keeps paragraph lines and blank lines, without their > prefix", () => {
    const [b] = findBlocks("> [!writing]\n> One.\n>\n> Two.\r\n>Three.");
    expect(b?.lines).toEqual(["One.", "", "Two.", "Three."]);
  });

  it("ignores other callouts, and writing headers in code or frontmatter", () => {
    const text = "---\nnote: |\n> [!writing]\n---\n> [!note]\n> Not writing.\n```\n> [!writing]\n```\n> [!WRITING|freewrite]- Folded\n> Real.";
    const blocks = findBlocks(text);
    expect(blocks.map((b) => [b.title, b.text])).toEqual([["Folded", "Real."]]);
  });

  it("finds the block a line belongs to, including its kept revisions", () => {
    const blocks = findBlocks(`Before.\n${reviewed()}\nAfter.`);
    expect(blockAtLine(blocks, 0)).toBeNull();
    expect(blockAtLine(blocks, 1)?.start).toBe(1);
    expect(blockAtLine(blocks, 7)?.start).toBe(1);
    expect(blockAtLine(blocks, 8)).toBeNull();
  });
});

describe("making writing blocks", () => {
  it("inserts an empty block with the cursor on its line", () => {
    expect(emptyBlock()).toEqual(["> [!writing]", "> "]);
    expect(findBlocks(emptyBlock().join("\n"))[0]?.text).toBe("");
    // On a blank line: the block replaces it, and a blank line keeps the next paragraph out.
    expect(newBlockAt(["## Work", "", "## Reflection"], { fromLine: 1, toLine: 1, empty: true })).toEqual({
      from: 1,
      to: 1,
      lines: ["> [!writing]", "> ", ""],
      cursorLine: 1,
      cursorCh: 2,
    });
    // On a line with text: the block goes below it.
    expect(newBlockAt(["Some prose."], { fromLine: 0, toLine: 0, empty: true })).toMatchObject({ from: 1, to: 0, lines: ["", "> [!writing]", "> "], cursorLine: 2 });
  });

  it("new writing block wraps a selection or converts the tabbed run under the cursor", () => {
    const lines = ["Intro.", "\tFirst.", "\tSecond.", "Outro."];
    expect(newBlockAt(lines, { fromLine: 2, toLine: 2, empty: true })).toMatchObject({
      from: 1,
      to: 2,
      lines: ["> [!writing]", "> First.", "> Second.", ""],
    });
    expect(newBlockAt(lines, { fromLine: 0, toLine: 0, empty: false })).toMatchObject({ from: 0, to: 0, lines: ["> [!writing]", "> Intro.", ""] });
  });

  it("wraps a selection, keeping words and paragraphs", () => {
    const block = wrapLines(["", "First paragraph here.", "", "Second paragraph.", ""]);
    expect(block).toEqual(["> [!writing]", "> First paragraph here.", ">", "> Second paragraph."]);
    expect(findBlocks(block.join("\n"))[0]?.lines).toEqual(["First paragraph here.", "", "Second paragraph."]);
  });

  it("converts tab-indented lines into a block", () => {
    const lines = ["## Work", "\tIt has been a long time.", "\t\tI keep walking.", "", "## Reflection"];
    const run = tabbedRunAt(lines, 2);
    expect(run).toEqual({ start: 1, end: 2 });
    expect(tabbedRunAt(lines, 0)).toBeNull();
    const block = convertTabbed(lines.slice(run!.start, run!.end + 1));
    expect(block).toEqual(["> [!writing]", "> It has been a long time.", "> I keep walking."]);
  });
});

describe("unwrapBlocks", () => {
  it("turns each block into plain paragraphs and drops its kept revisions", () => {
    const text = `## Work\n${reviewed()}\n\n> [!writing]\n> Second.\n## Reflection\nDone.`;
    expect(unwrapBlocks(text)).toBe("## Work\nI have come back before.\n\nSecond.\n## Reflection\nDone.");
  });

  it("leaves a note with no blocks unchanged", () => {
    const text = "> [!note]\n> Hint.\n\nProse.";
    expect(unwrapBlocks(text)).toBe(text);
  });
});


/** Apply a key edit to text whose cursor is marked with |, and mark the new cursor the same way. */
function press(key: (text: string, pos: number) => KeyEdit | null, marked: string): string | null {
  const pos = marked.indexOf("|");
  const text = marked.replace("|", "");
  const edit = key(text, pos);
  if (!edit) return null;
  let out = text;
  for (const c of [...edit.changes].sort((a, b) => b.from - a.from)) out = out.slice(0, c.from) + c.insert + out.slice(c.to);
  return out.slice(0, edit.cursor) + "|" + out.slice(edit.cursor);
}

describe("keys inside a block", () => {
  it("enter starts a new paragraph in the block", () => {
    expect(press(enterAt, "> [!writing]\n> The door|was open.")).toBe("> [!writing]\n> The door\n> |was open.");
    expect(press(enterAt, "> [!writing]\n> The door was open.|\nAfter.")).toBe("> [!writing]\n> The door was open.\n> |\nAfter.");
  });

  it("enter on an empty last line starts another paragraph", () => {
    // Pressing Enter twice out of habit never throws the writer out of the block.
    expect(press(enterAt, "> [!writing]\n> The door.\n> |\n\nAfter.")).toBe("> [!writing]\n> The door.\n> \n> |\n\nAfter.");
    const keptBlock = "> [!writing]\n> The door.\n> |\n\n%% writing-block shows current %%\n%% writing-block revision 1 2026-11-12\nA door.\n%%";
    expect(findBlocks(press(enterAt, keptBlock)!.replace("|", ""))[0]?.revisions[0]?.text).toBe("A door.");
  });

  it("enter on a block's only empty line starts a paragraph instead of leaving", () => {
    expect(press(enterAt, "> [!writing]\n> |")).toBe("> [!writing]\n> \n> |");
  });

  it("backspace at a paragraph's start joins it to the one before", () => {
    expect(press(backspaceAt, "> [!writing]\n> One.\n> |Two.")).toBe("> [!writing]\n> One.|Two.");
    expect(press(backspaceAt, "> [!writing]\n> One.\n>|")).toBe("> [!writing]\n> One.|");
  });

  it("backspace on the only empty line removes the block", () => {
    // An empty line is left where the block was, so the next keys never land in the heading above.
    expect(press(backspaceAt, "## Work\n> [!writing]\n> |\n\n## Reflection")).toBe("## Work\n|\n\n## Reflection");
    expect(press(backspaceAt, "> [!writing]\n> |")).toBe("|");
  });

  it("backspace at the first paragraph's start never deletes into the header", () => {
    expect(press(backspaceAt, "> [!writing]\n> |One.")).toBe("> [!writing]\n> |One.");
    const keptEmpty = "> [!writing]\n> |\n\n%% writing-block shows current %%\n%% writing-block revision 1 2026-11-12\nA door.\n%%";
    expect(press(backspaceAt, keptEmpty)).toBe(keptEmpty);
  });

  it("leaves keys mid-line and outside blocks to the editor", () => {
    expect(press(backspaceAt, "> [!writing]\n> On|e.")).toBeNull();
    expect(press(enterAt, "Plain |prose.")).toBeNull();
    expect(press(enterAt, "> [!note]\n> A |hint.")).toBeNull();
  });

  it("delete at a paragraph's end joins the next one", () => {
    expect(press(deleteAt, "> [!writing]\n> One.|\n> Two.")).toBe("> [!writing]\n> One.|Two.");
    expect(press(deleteAt, "> [!writing]\n> Last.|\n\nAfter.")).toBe("> [!writing]\n> Last.|\n\nAfter.");
  });

  it("quotes every new line of pasted text", () => {
    expect(quotePasted("One.\r\nTwo.\nThree.")).toBe("One.\n> Two.\n> Three.");
    expect(quotePasted("One line.")).toBe("One line.");
  });
});

const TODAY = "2026-11-28";

/** Act on the first block (or the nth) and return the new note text, or the refusal. */
function act(text: string, action: RevisionAction, n = 0, today = TODAY): string {
  const block = findBlocks(text)[n];
  if (!block) throw new Error("no block");
  const r = reviseBlock(text, block, action, today);
  if ("refused" in r) return `refused: ${r.refused}`;
  if ("unchanged" in r) return text;
  return text.slice(0, r.change.from) + r.change.insert + text.slice(r.change.to);
}

/** The lines below the block: the shows line and kept revisions. */
const kept = (text: string) => text.split("\n").slice((findBlocks(text)[0]?.end ?? 0) + 2);

describe("keeping revisions", () => {
  const written = "## Work\n> [!writing|revision]\n> I have been here before.\n\n## Reflection";

  it("the first new revision keeps the text as revision 1", () => {
    expect(act(written, { kind: "new" }, 0, "2026-11-12")).toBe(
      "## Work\n> [!writing|revision]\n> I have been here before.\n\n%% writing-block shows current %%\n%% writing-block revision 1 2026-11-12\nI have been here before.\n%%\n\n## Reflection"
    );
    const [b] = findBlocks(act(written, { kind: "new" }));
    expect(b).toMatchObject({ text: "I have been here before.", current: 2, shows: "current", changes: false });
    expect(toolbarControls(b!).selector).toBe("Revision 2");
  });

  it("a new revision is kept after the others, and changes start again", () => {
    const two = withKept("Third pass.", [[1, "2026-11-12", "", "One."], [2, "2026-11-20", "", "Two."]], "current changes");
    const text = act(two, { kind: "new" });
    expect(text).toBe(`${two}\n%% writing-block revision 3 ${TODAY}\nThird pass.\n%%`);
    const [b] = findBlocks(text);
    expect(b).toMatchObject({ current: 4, changes: true });
    expect(diffSegments(previousText(b!)!, b!.text).every((g) => g.kind === "same")).toBe(true);
  });

  it("a new revision keeps the current text, whatever is shown", () => {
    const two = withKept("Now.", [[1, "2026-11-12", "", "One."], [2, "2026-11-20", "", "Two."]], "1");
    const [b] = findBlocks(act(two, { kind: "new" }));
    expect(b?.revisions[2]).toMatchObject({ number: 3, text: "Now." });
    expect(b?.shows).toBe("current");
  });

  it("refuses a new revision when the writing contains %%", () => {
    const withMarks = "> [!writing|revision]\n> Fifty %% off.";
    expect(act(withMarks, { kind: "new" })).toMatch(/^refused: .*%%/);
    expect(act(withKept("Fifty %% off.", [[1, "2026-11-12", "", "One."]], "1"), { kind: "restore", index: 0 })).toMatch(/^refused: .*%%/);
  });

  it("keeps blank lines and paragraphs in a revision", () => {
    const text = act("> [!writing|revision]\n> One.\n>\n> Two.", { kind: "new" });
    expect(findBlocks(text)[0]?.revisions[0]?.text).toBe("One.\n\nTwo.");
  });
});

describe("showing revisions", () => {
  const three = withKept("Now.", [[1, "2026-11-12", "", "One."], [2, "2026-11-20", "", "Two."], [3, "2026-11-25", "", "Three."]]);

  it("showing a revision changes only the shows line", () => {
    const text = act(three, { kind: "show", index: 0 });
    expect(text).toBe(three.replace("shows current %%", "shows 1 %%"));
    expect(shownText(findBlocks(text)[0]!)).toBe("One.");
    expect(act(text, { kind: "show", index: "current" })).toBe(three);
  });

  it("previous and next step through the revisions", () => {
    const shown = (t: string) => findBlocks(t)[0]?.shows;
    let text = act(three, { kind: "step", by: -1 });
    expect(shown(text)).toBe(2);
    text = act(text, { kind: "step", by: -1 });
    expect(shown(text)).toBe(1);
    text = act(text, { kind: "step", by: 1 });
    expect(shown(text)).toBe(2);
    // No further than the current revision, nor back past revision 1.
    expect(act(three, { kind: "step", by: 1 })).toBe(three);
    const first = act(three, { kind: "show", index: 0 });
    expect(act(first, { kind: "step", by: -1 })).toBe(first);
  });

  it("each block keeps what it shows", () => {
    const two = `${three}\n\n${withKept("Other.", [[1, "2026-11-12", "", "Other then."]], "current changes")}`;
    const text = act(two, { kind: "show", index: 0 }, 0);
    expect(findBlocks(text).map((b) => [b.shows, b.changes])).toEqual([
      [0, false],
      ["current", true],
    ]);
  });

  it("toggling changes changes only the shows line", () => {
    const on = act(three, { kind: "changes", on: true });
    expect(on).toBe(three.replace("shows current %%", "shows current changes %%"));
    expect(act(on, { kind: "changes", on: false })).toBe(three);
    // A block with nothing kept has nothing to compare with.
    expect(act("> [!writing|revision]\n> New.", { kind: "changes", on: true })).toBe("> [!writing|revision]\n> New.");
  });

  it("a kept revision's changes are against the one before it", () => {
    const text = withKept("Now.", [[1, "2026-11-12", "", "I have been here before."], [2, "2026-11-20", "", "I have come back before."]], "2 changes");
    const [b] = findBlocks(text);
    expect(previousText(b!)).toBe("I have been here before.");
    const segs = diffSegments(previousText(b!)!, shownText(b!));
    expect(segs.filter((g) => g.kind !== "same").map((g) => [g.kind, g.text.trim()])).toEqual([
      ["removed", "been here"],
      ["added", "come back"],
    ]);
    // Revision 1 has nothing before it; the current revision compares with the newest kept one.
    expect(previousText(findBlocks(text.replace("shows 2", "shows 1"))[0]!)).toBeNull();
    expect(previousText(findBlocks(text.replace("shows 2", "shows current"))[0]!)).toBe("I have come back before.");
  });
});

describe("restoring, renaming and deleting revisions", () => {
  const two = withKept("The door is open.", [[1, "2026-11-12", "", "I have been here before."], [2, "2026-11-20", "", "I have come back before."]], "1");

  it("restoring keeps the current text first, then puts the revision back", () => {
    const block = findBlocks(two)[0]!;
    const r = reviseBlock(two, block, { kind: "restore", index: 0 }, TODAY);
    expect(r).toMatchObject({ message: "Kept revision 3 and restored revision 1." });
    const text = act(two, { kind: "restore", index: 0 });
    const [b] = findBlocks(text);
    expect(b).toMatchObject({ text: "I have been here before.", shows: "current", current: 4 });
    expect(b?.revisions.map((k) => [k.number, k.date, k.text])).toEqual([
      [1, "2026-11-12", "I have been here before."],
      [2, "2026-11-20", "I have come back before."],
      [3, TODAY, "The door is open."],
    ]);
  });

  it("restoring doesn't keep the same text twice", () => {
    const same = two.replace("> The door is open.", "> I have come back before.");
    const r = reviseBlock(same, findBlocks(same)[0]!, { kind: "restore", index: 0 }, TODAY);
    expect(r).toMatchObject({ message: "Restored revision 1." });
    const [b] = findBlocks(act(same, { kind: "restore", index: 0 }));
    expect(b?.revisions).toHaveLength(2);
    expect(b?.text).toBe("I have been here before.");
  });

  it("restoring is not the writer's typing", () => {
    // Restore is a revision change: never counted, and neither is undoing or redoing it.
    expect(countsAsWriting("inkwell.block-revision")).toBe(false);
    const history = new RevisionHistory();
    history.kept("[restore]", "[inverse]");
    expect(history.undoes("undo", "[inverse]")).toBe(true);
    expect(history.undoes("redo", "[restore]")).toBe(true);
    expect(history.undoes("undo", "[typing]")).toBe(false);
    expect(history.undoes("input.type", "[inverse]")).toBe(false);
  });

  it("renaming changes only the revision's opening line", () => {
    const named = act(two, { kind: "rename", index: 1, name: "  Tighter\nending " });
    expect(named).toBe(two.replace("revision 2 2026-11-20", "revision 2 2026-11-20 Tighter ending"));
    expect(findBlocks(named)[0]?.revisions[1]?.name).toBe("Tighter ending");
    expect(act(named, { kind: "rename", index: 1, name: "" })).toBe(two);
    expect(act(two, { kind: "rename", index: 1, name: "50%% off" })).toMatch(/^refused: .*%%/);
  });

  it("deleting a revision keeps the others' numbers", () => {
    const text = act(two, { kind: "delete", index: 0 });
    const [b] = findBlocks(text);
    expect(b?.revisions.map((k) => k.number)).toEqual([2]);
    expect(b).toMatchObject({ shows: "current", current: 3, text: "The door is open." });
    expect(kept(text)).toEqual(["%% writing-block shows current %%", "%% writing-block revision 2 2026-11-20", "I have come back before.", "%%"]);
  });

  it("deleting the only revision leaves nothing kept", () => {
    const one = withKept("Now.", [[1, "2026-11-12", "", "Then."]], "1");
    const text = act(one, { kind: "delete", index: 0 });
    expect(text).toBe("> [!writing|revision]\n> Now.");
    expect(findBlocks(text)[0]).toMatchObject({ revisions: [], current: 1, run: null });
    expect(act(`${one}\n\nAfter.`, { kind: "delete", index: 0 })).toBe("> [!writing|revision]\n> Now.\n\nAfter.");
  });

  it("revision tools change nothing in a free-write block", () => {
    const text = "> [!writing]\n> Free.";
    const actions: RevisionAction[] = [{ kind: "new" }, { kind: "changes", on: true }, { kind: "step", by: -1 }, { kind: "show", index: 0 }];
    for (const a of actions) expect(act(text, a)).toBe(text);
  });

  it("an older first draft is rewritten only by the writer's first change", () => {
    // Reading it changes nothing; the first change writes the new format, keeping the first draft as revision 1.
    expect(findBlocks(legacy("edited"))[0]?.legacy).toBe(true);
    const text = act(legacy("edited"), { kind: "new" });
    expect(kept(text)).toEqual([
      "%% writing-block shows current %%",
      "%% writing-block revision 1",
      "I have been here before.",
      "%%",
      `%% writing-block revision 2 ${TODAY}`,
      "I have come back before.",
      "%%",
    ]);
    expect(findBlocks(text)[0]?.legacy).toBe(false);
    expect(kept(act(legacy("review"), { kind: "show", index: 0 }))[0]).toBe("%% writing-block shows 1 changes %%");
  });
});

describe("the block toolbar", () => {
  it("a revision callout is a revision block, and a free-write block has its label", () => {
    expect(blockTypeOf(findBlocks("> [!writing|revision]\n> Text.")[0]!)).toBe(REVISION_BLOCK);
    expect(FREEWRITE_BLOCK.label).toBe("Free-write");
  });

  it("a free-write block has no revisions", () => {
    for (const header of ["> [!writing]", "> [!writing|timer] Morning"]) {
      const block = findBlocks(`${header}\n> Text.`)[0]!;
      expect(blockTypeOf(block)).toBe(FREEWRITE_BLOCK);
      expect(toolbarControls(block)).toEqual({ selector: null, changes: false, icons: false });
    }
  });

  it("the toolbar's controls follow what the block shows", () => {
    const controls = (text: string) => toolbarControls(findBlocks(text)[0]!);
    expect(controls("> [!writing|revision]\n> New.")).toEqual({ selector: "Revision 1", changes: false, icons: false });
    const two = withKept("Now.", [[1, "2026-11-12", "", "One."], [2, "2026-11-20", "", "Two."]]);
    expect(controls(two)).toEqual({ selector: "Revision 3", changes: true, icons: false });
    expect(controls(two.replace("shows current", "shows 2"))).toEqual({ selector: "Revision 2", changes: true, icons: true });
    expect(controls(two.replace("shows current", "shows 1"))).toEqual({ selector: "Revision 1", changes: false, icons: true });
  });

  it("the selector lists revisions newest first", () => {
    const two = withKept("Now.", [[1, "2026-11-12", "", "One."], [2, "2026-11-20", "Tighter ending", "Two."]]);
    expect(revisionMenu(findBlocks(two)[0]!)).toEqual([
      { label: "Revision 3 · current", index: "current", shown: true },
      { label: "Revision 2 · 2026-11-20 · Tighter ending", index: 1, shown: false },
      { label: "Revision 1 · 2026-11-12", index: 0, shown: false },
    ]);
    expect(revisionMenu(findBlocks(legacy("writing"))[0]!)[1]).toEqual({ label: "Revision 1", index: 0, shown: true });
  });

  it("a revision in a file is applied only if the block is unchanged", async () => {
    const path = "Draft.md";
    const two = withKept("Now.", [[1, "2026-11-12", "", "One."]]);
    const app = new FakeApp().seed({ [path]: `# Draft\n${two}\n` });
    const firsts: string[] = [];
    const host: WritingBlockHost = {
      app: app as never,
      tools: [],
      onWritingInBlock: () => undefined,
      onBlockWords: () => undefined,
      onRevisionKept: ({ sourcePath }) => firsts.push(sourcePath),
    };
    const shown = findBlocks(app.textOf(path) ?? "")[0]!;
    const after = await reviseInFile(app as never, app.file(path), shown.start, shown, { kind: "show", index: 0 }, host);
    expect(after).toBe(`# Draft\n${two.replace("shows current", "shows 1")}\n`);
    expect(app.textOf(path)).toBe(after);
    // What was shown is out of date now: nothing changes.
    expect(await reviseInFile(app as never, app.file(path), shown.start, shown, { kind: "new" }, host)).toBeNull();
    expect(app.textOf(path)).toBe(after);
    expect(firsts).toEqual([]);
    // Keeping a revision tells the host.
    const fresh = new FakeApp().seed({ [path]: "> [!writing|revision]\n> Words.\n" });
    host.app = fresh as never;
    const block = findBlocks(fresh.textOf(path) ?? "")[0]!;
    await reviseInFile(fresh as never, fresh.file(path), block.start, block, { kind: "new" }, host);
    expect(firsts).toEqual([path]);
  });
});

describe("lines Markdown counts as part of the block", () => {
  it("includes text straight after a line of writing, as Obsidian shows it", () => {
    const [b] = findBlocks("> [!writing]\n> One.\nTwo, no prefix.\nThree.\n\nAfter.");
    expect(b?.lines).toEqual(["One.", "Two, no prefix.", "Three."]);
  });

  it("ends at a blank line, a heading, a list or a comment, and after a blank > line", () => {
    for (const next of ["## Reflection", "- item", "%% hint %%", "```"]) {
      expect(findBlocks(`> [!writing]\n> One.\n${next}`)[0]?.lines).toEqual(["One."]);
    }
    expect(findBlocks("> [!writing]\n> One.\n>\nNot in.")[0]?.lines).toEqual(["One.", ""]);
  });


  it("finds the kept revisions below a block whose last lines have no > (the writer's note)", () => {
    const note = [
      ">[!writing]",
      ">The door was open.",
      "> Second line.",
      "Third line, no prefix.",
      "",
      "%% writing-block shows 1 %%",
      "%% writing-block revision 1 2026-11-12",
      "The door was open.",
      "%%",
    ].join("\n");
    const [b] = findBlocks(note);
    expect(b?.lines).toEqual(["The door was open.", "Second line.", "Third line, no prefix."]);
    expect(b?.revisions[0]?.text).toBe("The door was open.");
  });
});

describe("guards while editing", () => {
  it("a join takes the next line's > with the line break", () => {
    const text = "> [!writing]\n> One.\n> Two.";
    const two = text.indexOf("> Two.");
    // Deleting just the line break (cursor before the hidden "> ", or a selection ending there).
    expect(widenJoin(text, two - 1, two)).toEqual({ from: two - 1, to: two + 2, insert: "" });
    expect(widenJoin(text, two - 3, two + 1)).toEqual({ from: two - 3, to: two + 2, insert: "" });
    // Deletions that don't end at a line's start are left alone.
    expect(widenJoin(text, two + 2, two + 4)).toEqual({ from: two + 2, to: two + 4, insert: "" });
  });

  it("kept revisions can't be edited by accident", () => {
    const text = withKept("One.", [[1, "2026-11-12", "", "One."]]) + "\nAfter.";
    const runs = guardedRuns(text);
    const after = text.indexOf("After.");
    const inComment = text.indexOf("One.\n%%");
    // Backspace at the start of the line below joins it onto the closing %%: refused.
    expect(damagesRevisions(runs, after - 1, after, after, after)).toBe(true);
    // Typing on the blank line between block and comments: refused.
    expect(damagesRevisions(runs, text.indexOf("\n\n%%") + 1, text.indexOf("\n\n%%") + 1, 0, 0)).toBe(true);
    // Typing on the line below, or in the writing: fine.
    expect(damagesRevisions(runs, after, after, after, after)).toBe(false);
    expect(damagesRevisions(runs, 25, 25, 25, 25)).toBe(false);
    // With the cursor in the comments, the writer is editing them by hand: allowed.
    expect(damagesRevisions(runs, inComment, inComment + 1, inComment, inComment)).toBe(false);
    // Deleting the whole block with its revisions: allowed.
    expect(damagesRevisions(runs, 0, after, 0, after)).toBe(false);
  });
});

/** Apply one edit to a note. */
const edit = (text: string, c: { from: number; to: number; insert: string }) => text.slice(0, c.from) + c.insert + text.slice(c.to);

describe("keeping the block whole", () => {
  it("deleting or typing over a whole paragraph keeps the next one's >", () => {
    // A triple-click selects a paragraph from its line's start through its line break.
    const text = "> [!writing]\n> First.\n> Second.\n> Third.";
    const second = text.indexOf("> Second.");
    const third = text.indexOf("> Third.");
    expect(edit(text, widenJoin(text, second, third))).toBe("> [!writing]\n> First.\n> Third.");
    expect(edit(text, widenJoin(text, second, third, "New."))).toBe("> [!writing]\n> First.\n> New.Third.");
    const first = text.indexOf("> First.");
    expect(findBlocks(edit(text, widenJoin(text, first, second)))[0]?.lines).toEqual(["Second.", "Third."]);
  });

  it("deleting to a paragraph's start keeps its >", () => {
    // Cmd+Backspace mid-line can reach the line's very start, past the hidden "> ".
    const text = "> [!writing]\n> One.\n> Two words.\n> Three.";
    const two = text.indexOf("> Two");
    expect(edit(text, widenJoin(text, two, two + 6))).toBe("> [!writing]\n> One.\n> words.\n> Three.");
    expect(edit(text, widenJoin(text, two, text.indexOf("\n> Three.")))).toBe("> [!writing]\n> One.\n> \n> Three.");
  });


  it("a damaged closing %% keeps only the revisions before it", () => {
    const text = [
      "> [!writing]", "> A now.", "", "%% writing-block shows current %%",
      "%% writing-block revision 1 2026-11-12", "A one.", "%%",
      "%% writing-block revision 2 2026-11-20", "A two.", "%%x", "Between.", "",
      "> [!writing|revision]", "> B now.", "", "%% writing-block shows current %%", "%% writing-block revision 1 2026-11-12", "B then.", "%%",
    ].join("\n");
    const blocks = findBlocks(text);
    expect(blocks.map((b) => b.text)).toEqual(["A now.", "B now."]);
    expect(blocks[0]?.revisions.map((r) => r.text)).toEqual(["A one."]);
    expect(blocks[0]?.run).toEqual({ start: 3, end: 6 });
    expect(blocks[1]?.revisions.map((r) => r.text)).toEqual(["B then."]);
    // A new revision goes after the last one read, and the damaged one is left as it is.
    expect(act(text, { kind: "new" })).toContain("%%\n%% writing-block revision 2 2026-11-28\nA now.\n%%\n%% writing-block revision 2 2026-11-20\nA two.\n%%x");
  });


  it("the cursor never rests on the hidden header", () => {
    const text = "## Work\n> [!writing]\n> Words.\n\nAfter.";
    const header = text.indexOf("> [!writing]");
    const writing = text.indexOf("Words.");
    // Coming from above, or a click (Obsidian's edit button lands here): into the writing.
    expect(cursorStop(text, header, 2, false)).toBe(writing);
    expect(cursorStop(text, header, text.length, true)).toBe(writing);
    // Left or Up from the first paragraph: out of the block, to the end of the line above.
    expect(cursorStop(text, header, writing, false)).toBe(header - 1);
    // Up from below the block: into its last line.
    expect(cursorStop(text, header, text.indexOf("After."), false)).toBe(text.indexOf("\n\nAfter."));
    // Anywhere else: left alone.
    expect(cursorStop(text, writing + 2, writing, false)).toBeNull();
    expect(cursorStop(text, 3, 0, false)).toBeNull();
  });

  it("edits that would break the header are refused", () => {
    const text = "## Work\n> [!writing]\n> Words.\n\nAfter.";
    const header = text.indexOf("> [!writing]");
    const first = text.indexOf("> Words.");
    // Backspace at the header's start, Delete at the end of the line above, typing before the header.
    expect(breaksHeader(text, header - 1, header, "")).toBe(true);
    expect(breaksHeader(text, header, header, "x")).toBe(true);
    // Joining the first paragraph onto the header.
    expect(breaksHeader(text, first - 1, first + 2, "")).toBe(true);
    // A selection from the text above into the writing.
    expect(breaksHeader(text, 3, first + 4, "")).toBe(true);
    // Fine: typing or Enter at the end of the line above, deleting whole lines above, the whole block, or writing.
    expect(breaksHeader(text, header - 1, header - 1, "\n")).toBe(false);
    expect(breaksHeader(text, 0, header, "")).toBe(false);
    expect(breaksHeader(text, 0, text.indexOf("\n\nAfter."), "")).toBe(false);
    expect(breaksHeader(text, first + 3, first + 3, "x")).toBe(false);
    expect(breaksHeader(text, first, text.indexOf("\n\nAfter."), "")).toBe(false);
  });


  it("the folded revisions are passed over, never opened by moving", () => {
    const text = withKept("Now.", [[1, "2026-11-12", "", "Then."]]) + "\nAfter.";
    const lastEnd = text.indexOf("\n\n%%");
    const open = text.indexOf("%% writing-block");
    const close = text.indexOf("%%\nAfter.") + 2;
    // Down past the block (landing on the fold's edge): below the kept revisions.
    expect(cursorStop(text, close, lastEnd, false)).toBe(close + 1);
    expect(cursorStop(text, open, lastEnd, false)).toBe(close + 1);
    // Up from below: into the writing's last line. The blank line above them isn't a stop either.
    expect(cursorStop(text, close, close + 3, false)).toBe(lastEnd);
    expect(cursorStop(text, lastEnd + 1, close + 3, true)).toBe(lastEnd);
    // Strictly inside the comments (opened by a click): left alone, so they can be edited by hand.
    expect(cursorStop(text, open + 5, open + 5, true)).toBeNull();
  });

  it("typing at the edges of the kept revisions is refused", () => {
    const text = withKept("Now.", [[1, "2026-11-12", "", "Then."]]) + "\nAfter.";
    const runs = guardedRuns(text);
    const open = text.indexOf("%% writing-block");
    const close = text.indexOf("%%\nAfter.") + 2;
    expect(damagesRevisions(runs, close, close, close, close, "x")).toBe(true);
    expect(damagesRevisions(runs, open, open, open, open, "x")).toBe(true);
    // Enter at the very end of the revisions adds a line below them: fine.
    expect(damagesRevisions(runs, close, close, close, close, "\n")).toBe(false);
  });

  it("the end of a locked block is locked too", () => {
    const note = `Before.\n${withKept("Revised.", [[1, "2026-11-12", "", "First."]], "1")}\nAfter.`;
    const ranges = lockedRanges(note);
    const end = ranges[0]!.to;
    expect(touchesLocked(ranges, end, end, "x")).toBe(true);
    expect(touchesLocked(ranges, end, end, "\n")).toBe(false);
    expect(outsideLocked(ranges, end, 3, note.length)).toBe(end + 1);
    expect(outsideLocked(ranges, end, note.length, note.length)).toBe(ranges[0]!.from - 1);
  });

  it("typing straight below a block keeps a blank line between", () => {
    // Text right under a callout line would join the block, so a blank line is kept.
    const text = "> [!writing]\n> Words.\n\n## Reflection";
    const blank = text.indexOf("\n\n## ") + 1;
    expect(keepApart(text, blank, blank, "N")).toEqual({ from: blank, to: blank, insert: "\nN" });
    expect(findBlocks(edit(text, keepApart(text, blank, blank, "Note.")))[0]?.text).toBe("Words.");
    // Elsewhere, and a line break typed there: unchanged.
    expect(keepApart(text, 3, 3, "x")).toEqual({ from: 3, to: 3, insert: "x" });
    expect(keepApart(text, blank, blank, "\n")).toEqual({ from: blank, to: blank, insert: "\n" });
  });

  it("down arrow on the last line of a note leaves the block", () => {
    expect(press(leaveAtEnd, "> [!writing]\n> The en|d.")).toBe("> [!writing]\n> The end.\n\n|");
    const keptAtEnd = withKept("Now.|", [[1, "2026-11-12", "", "Then."]], "current", "> [!writing]");
    expect(press(leaveAtEnd, keptAtEnd)).toBe(keptAtEnd.replace("|", "") + "\n|");
    // With a line below the block, the arrow key does its usual job.
    expect(press(leaveAtEnd, "> [!writing]\n> The en|d.\n\nAfter.")).toBeNull();
    expect(press(leaveAtEnd, "> [!writing]\n> On|e.\n> Two.")).toBeNull();
  });
});

const rebuild = (segs: DiffSegment[], keep: DiffSegment["kind"]) => segs.filter((g) => g.kind === "same" || g.kind === keep).map((g) => g.text).join("");

describe("changes: what changed since the revision before", () => {
  it("diff marks replaced words as removed then added", () => {
    const segs = diffSegments("I have been here before.", "I have come back before.");
    expect(segs.filter((g) => g.kind !== "same").map((g) => [g.kind, g.text.trim()])).toEqual([
      ["removed", "been here"],
      ["added", "come back"],
    ]);
  });

  it("no changes gives no marks", () => {
    expect(diffSegments("Same text.\nTwo.", "Same text.\nTwo.")).toEqual([{ kind: "same", text: "Same text.\nTwo.", at: 0 }]);
  });

  it("paragraph breaks change the layout without a mark", () => {
    const text = (p: { text: string }[]) => p.map((sp) => sp.text).join("");
    const split = reviewParagraphs(diffSegments("One. Two.", "One.\nTwo."));
    expect(split).toHaveLength(2);
    expect(split.flat().some((sp) => sp.text.includes("¶"))).toBe(false);
    const joined = reviewParagraphs(diffSegments("One.\nTwo.", "One. Two."));
    expect(joined).toHaveLength(1);
    expect(joined.flat().some((sp) => sp.text.includes("¶"))).toBe(false);
    // The removed break leaves nothing behind (the space the writer typed in its place is an added change).
    expect(joined[0]!.filter((sp) => sp.kind === "removed")).toEqual([]);
    expect(text(joined[0]!)).toBe("One. Two.");
  });

  it("rebuilding the revision before from the segments gives it back exactly", () => {
    const cases: [string, string][] = [
      ["I have been here before.\n\nThe door was open.", "I have come back.\nThe door, open, was not.\nNew ending."],
      ["", "All new."],
      ["All gone.", ""],
      ["Curly ‘quotes’ — and dashes.", "Curly “quotes” – and dashes!"],
    ];
    for (const [before, after] of cases) {
      const segs = diffSegments(before, after);
      expect(rebuild(segs, "removed")).toBe(before);
      expect(rebuild(segs, "added")).toBe(after);
      for (const g of segs) if (g.kind !== "removed") expect(after.slice(g.at, g.at + g.text.length)).toBe(g.text);
    }
  });

  it("diffs a long, heavily rewritten block quickly", () => {
    const words = (seed: number) => Array.from({ length: 5000 }, (_, i) => `w${(i * seed) % 997}`).join(" ");
    const before = words(7);
    const after = words(13);
    const t = performance.now();
    const segs = diffSegments(before, after);
    expect(performance.now() - t).toBeLessThan(100);
    expect(rebuild(segs, "removed")).toBe(before);
    expect(rebuild(segs, "added")).toBe(after);
  });

  it("changes off shows the text with no marks", () => {
    expect(plainParagraphs("One.\n\nTwo.")).toEqual([[{ kind: "same", text: "One." }], [], [{ kind: "same", text: "Two." }]]);
  });
});

describe("showing a kept revision", () => {
  const note = `Before.\n${withKept("Revised.", [[1, "2026-11-12", "", "First."]], "1")}\nAfter.`;

  it("typing into a block showing a kept revision is refused", () => {
    const ranges = lockedRanges(note);
    expect(ranges).toEqual([{ from: 8, to: note.indexOf("%%\nAfter.") + 2 }]);
    const inWriting = note.indexOf("Revised.");
    expect(touchesLocked(ranges, inWriting, inWriting)).toBe(true);
    expect(touchesLocked(ranges, inWriting, inWriting + 3)).toBe(true);
    // Outside the block, and deleting the whole block: fine.
    expect(touchesLocked(ranges, 0, 0)).toBe(false);
    expect(touchesLocked(ranges, note.indexOf("After."), note.indexOf("After."))).toBe(false);
    expect(touchesLocked(ranges, 8, ranges[0]!.to)).toBe(false);
    // Showing the current revision, with or without changes, and nothing kept: not locked.
    expect(lockedRanges(note.replace("shows 1 %%", "shows current changes %%"))).toEqual([]);
    expect(lockedRanges("> [!writing|revision]\n> Nothing kept.")).toEqual([]);
  });

  it("the cursor moves past a locked block in the direction it was going", () => {
    const ranges = lockedRanges(note);
    const r = ranges[0]!;
    const inside = note.indexOf("Revised.");
    // Coming from above, or a click inside: below the block.
    expect(outsideLocked(ranges, inside, 3, note.length)).toBe(r.to + 1);
    expect(outsideLocked(ranges, inside, inside, note.length)).toBe(r.to + 1);
    // Coming from below: above it.
    expect(outsideLocked(ranges, inside, note.length, note.length)).toBe(r.from - 1);
    // Not inside: nothing to do.
    expect(outsideLocked(ranges, 2, 0, note.length)).toBeNull();
  });
});

describe("Shift+Enter: a line break in the same paragraph", () => {
  it("shift+enter breaks the line and saves a \\ at its end", () => {
    expect(press(shiftEnterAt, "> [!writing]\n> The door was open, and| I walked in.")).toBe(
      "> [!writing]\n> The door was open, and\\\n> | I walked in."
    );
    expect(findBlocks("> [!writing]\n> One,\\\n> two.")[0]?.lines).toEqual(["One,\\", "two."]);
  });

  it("never splits a line between its text and its hidden \\", () => {
    // Cursor at the very end, after the hidden \: Enter and Shift+Enter split before it.
    expect(press(enterAt, "> [!writing]\n> One,\\|\n> two.")).toBe("> [!writing]\n> One,\n> |\\\n> two.");
    expect(press(shiftEnterAt, "> [!writing]\n> One,\\|\n> two.")).toBe("> [!writing]\n> One,\\\n> |\\\n> two.");
  });

  it("joining a line break removes its \\", () => {
    expect(press(backspaceAt, "> [!writing]\n> One,\\\n> |two.")).toBe("> [!writing]\n> One,|two.");
    expect(press(deleteAt, "> [!writing]\n> One,|\\\n> two.")).toBe("> [!writing]\n> One,|two.");
    const text = "> [!writing]\n> One,\\\n> two.";
    const two = text.indexOf("> two.");
    expect(widenJoin(text, two - 1, two)).toEqual({ from: two - 2, to: two + 2, insert: "" });
  });

  it("an even run of backslashes is text, not a line break", () => {
    expect(endsWithBreak("C:\\")).toBe(true);
    expect(endsWithBreak("a literal \\\\")).toBe(false);
    expect(endsWithBreak("none")).toBe(false);
  });

  it("draws continued lines in the same paragraph, without the \\", () => {
    const paras = withLineBreaks(plainParagraphs("One,\\\ntwo.\nNew paragraph."));
    expect(paras.map((p) => p.map((line) => line.map((sp) => sp.text).join("")))).toEqual([["One,", "two."], ["New paragraph."]]);
  });

  it("knows which of Obsidian's line breaks are Shift+Enter breaks", () => {
    const [b] = findBlocks("> [!writing]\n> One,\\\n> two.\n> Three.\n>\n> Four.");
    expect(breakKinds(b!)).toEqual([[true, false], []]);
  });
});

describe("writing in a block", () => {
  it("knows when the cursor is in a block's writing, and not in a locked one", () => {
    const note = "Before.\n> [!writing]\n> Line one.\n> Line two.\n\nAfter.";
    expect(writingAt(note, note.indexOf("Line one."))).toBe(true);
    expect(writingAt(note, note.indexOf("two.") + 4)).toBe(true);
    // Above it, on its header, and below it: not writing.
    expect(writingAt(note, 0)).toBe(false);
    expect(writingAt(note, note.indexOf("[!writing]"))).toBe(false);
    expect(writingAt(note, note.indexOf("After."))).toBe(false);
    // A block showing a kept revision is locked; showing the current one, the writer can write in it again.
    const showing = withKept("Revised.", [[1, "2026-11-12", "", "First."]], "1");
    expect(writingAt(showing, showing.indexOf("Revised."))).toBe(false);
    const current = showing.replace("shows 1", "shows current changes");
    expect(writingAt(current, current.indexOf("Revised."))).toBe(true);
    // The opened revisions are edited by hand, not written in.
    expect(writingAt(current, current.indexOf("First."))).toBe(false);
  });
});

describe("drafting in a block", () => {
  const revised = (shows: string) => withKept("Revised.", [[1, "2026-11-12", "", "First."]], shows);

  it("drafting means nothing kept yet", () => {
    expect(drafting(findBlocks("> [!writing|revision]\n> New.")[0]!)).toBe(true);
    for (const shows of ["1", "current", "current changes"]) expect(drafting(findBlocks(revised(shows))[0]!)).toBe(false);
  });

  it("draftingAt is false in a block with kept revisions and outside blocks", () => {
    const note = "Prompt.\n> [!writing|revision]\n> Line one.\n\nReflection.";
    expect(draftingAt(note, note.indexOf("Line one."))).toBe(true);
    expect(draftingAt(note, 0)).toBe(false);
    expect(draftingAt(note, note.indexOf("[!writing"))).toBe(false);
    expect(draftingAt(note, note.indexOf("Reflection."))).toBe(false);
    for (const shows of ["1", "current", "current changes"]) {
      const text = revised(shows);
      expect(draftingAt(text, text.indexOf("Revised."))).toBe(false);
      expect(draftingAt(text, text.indexOf("First."))).toBe(false);
    }
  });
});

describe("words in blocks", () => {
  it("adds up every block's current text", () => {
    const text = ["> [!writing] One", "> Three words here.", "", "> [!writing]", "> Two more."].join("\n");
    expect(blockWords(text)).toBe(5);
  });

  it("doesn't count a block's kept revisions, its shows line or its title", () => {
    // "I have come back before." is five words; the title and the kept revisions aren't counted.
    expect(blockWords(reviewed())).toBe(5);
    expect(blockWords(legacy())).toBe(5);
  });

  it("doesn't count words outside blocks", () => {
    const text = ["---", "type: exercise", "---", "## Work", "> [!writing]", "> Inside.", "", "## Reflection", "Outside the block entirely."].join("\n");
    expect(blockWords(text)).toBe(1);
    expect(blockWords("Just prose, no block.")).toBe(0);
  });
});

describe("counting the writer's words", () => {
  const P = "Ex.md";
  const note = (writing: string, outside = "") => `## Work\n> [!writing]\n> ${writing}\n\n## Reflection\n${outside}`;
  const words = (n: number, w = "word") => Array.from({ length: n }, () => w).join(" ");

  it("counts only the writer's own edits", () => {
    for (const e of ["input.type", "input.paste", "input", "delete.backward", "delete.cut", "move.drop", "undo", "redo", "inkwell.block-key"]) {
      expect(countsAsWriting(e)).toBe(true);
    }
    for (const e of [undefined, "", "inkwell.block-revision", "select.pointer", "inputs", "set"]) expect(countsAsWriting(e)).toBe(false);
  });

  it("typing in a block reports the words added", () => {
    const t = new BlockWordTally();
    expect(t.edit(true, P, () => note(words(100)))).toBeNull();
    expect(t.edit(true, P, () => note(words(110)))).toBeNull();
    expect(t.settle(() => note(words(125)))).toEqual({ sourcePath: P, words: 25 });
    expect(t.settle(() => note(words(125)))).toBeNull();
  });

  it("deleting in a block reports the net change", () => {
    const t = new BlockWordTally();
    t.edit(true, P, () => note(words(100)));
    expect(t.settle(() => note(words(70)))).toEqual({ sourcePath: P, words: -30 });
  });

  it("typing outside a block reports nothing", () => {
    const t = new BlockWordTally();
    t.edit(true, P, () => note(words(10)));
    expect(t.settle(() => note(words(10), words(50)))).toBeNull();
  });

  it("a change from sync in the middle isn't counted", () => {
    const t = new BlockWordTally();
    t.edit(true, P, () => note(words(100)));
    // Sync brings in 300 words while the writer has typed 5: what they typed is reported, then counting starts again.
    expect(t.edit(false, P, () => note(words(105)))).toEqual({ sourcePath: P, words: 5 });
    expect(t.counting).toBe(false);
    t.edit(true, P, () => note(words(405)));
    expect(t.settle(() => note(words(407)))).toEqual({ sourcePath: P, words: 2 });
  });

  it("keeping a revision isn't counted", () => {
    const t = new BlockWordTally();
    const before = note(words(200));
    expect(t.edit(false, P, () => before)).toBeNull();
    t.edit(true, P, () => before);
    // A new revision adds a comment below the block; its words are never block words.
    expect(t.edit(false, P, () => before)).toBeNull();
    expect(t.settle(() => before + "\n%% writing-block shows current %%\n%% writing-block revision 1 2026-11-12\n" + words(200) + "\n%%")).toBeNull();
  });

  it("an editor with no note reports nothing", () => {
    const t = new BlockWordTally();
    t.edit(true, null, () => note(words(1)));
    expect(t.counting).toBe(false);
    expect(t.settle(() => note(words(9)))).toBeNull();
  });
});

describe("the word count tool", () => {
  const block = (text: string) => findBlocks(text)[0]!;

  it("counts the words in a block with nothing kept", () => {
    expect(wordCountLabel(block("> [!writing] Opening\n> I have come back before.\n>\n> Again."))).toEqual({
      text: "6 words",
      label: "6 words in this block",
    });
    expect(wordCountLabel(block("> [!writing]\n> One.")).text).toBe("1 word");
    expect(wordCountLabel(block("> [!writing]\n> ")).text).toBe("0 words");
  });

  it("a block shows its words and the change since the revision before", () => {
    const with2 = (now: string, before: string, shows = "current") => block(withKept(now, [[1, "2026-11-12", "", before]], shows));
    expect(wordCountLabel(with2("I have come back before, twice.", "I have been here."))).toEqual({
      text: "6 words (+2)",
      label: "6 words in revision 2, 4 words in revision 1",
    });
    expect(wordCountLabel(with2("Back.", "I have been here.")).text).toBe("1 word (−3)");
    expect(wordCountLabel(with2("Same four words here.", "Four words were here.")).text).toBe("4 words (±0)");
    // Showing revision 1 counts it, and there's nothing before it.
    expect(wordCountLabel(with2("Back.", "I have been here.", "1"))).toEqual({ text: "4 words", label: "4 words in revision 1" });
  });
});

describe("block types and options", () => {
  it("the block's type and timer come from the callout's metadata", () => {
    const text = [
      "> [!writing]",
      "> One.",
      "",
      "> [!writing|Timer]",
      "> Two.",
      "",
      "> [!writing|revision] Titled",
      "> Three.",
      "",
      "> [!writing|timer revision]",
      "> Four.",
      "",
      "> [!writing|sonnet]",
      "> Five.",
    ].join("\n");
    expect(findBlocks(text).map((b) => [b.type, b.timer])).toEqual([
      ["freewrite", false],
      ["freewrite", true],
      ["revision", false],
      ["revision", true],
      ["freewrite", false],
    ]);
    expect(findBlocks(text)[2]?.title).toBe("Titled");
  });

  it("a plain block with a kept first draft is a revision block", () => {
    expect(findBlocks(legacy("review"))[0]).toMatchObject({ type: "revision", shows: "current", changes: true, revisions: [{ text: "I have been here before." }] });
    expect(findBlocks(reviewed())[0]?.type).toBe("revision");
  });

  it("a free-write block keeps no revisions", () => {
    const [b] = findBlocks("> [!writing|timer]\n> One.\n>\n> Two.");
    expect(b).toMatchObject({ type: "freewrite", revisions: [], run: null, text: "One.\n\nTwo." });
    expect(drafting(b!)).toBe(true);
    expect(stillWriting(b!)).toBe(true);
    expect(stillWriting(findBlocks("> [!writing]\n> Untimed.")[0]!)).toBe(false);
  });

  it("builds each kind's header, with the type before timer", () => {
    expect(blockHeader()).toBe("> [!writing]");
    expect(blockHeader({ type: "freewrite", timer: true })).toBe("> [!writing|timer]");
    expect(blockHeader(REVISION, "Opening")).toBe("> [!writing|revision] Opening");
    expect(blockHeader({ type: "revision", timer: true })).toBe("> [!writing|revision timer]");
  });

  it("inserts an empty revision block", () => {
    expect(newBlockAt([""], { fromLine: 0, toLine: 0, empty: true }, REVISION).lines).toEqual(["> [!writing|revision]", "> "]);
    expect(emptyBlock()).toEqual(["> [!writing]", "> "]);
  });

  it("wraps a selection as a revision block", () => {
    const r = newBlockAt(["One.", "", "Two."], { fromLine: 0, toLine: 2, empty: false }, REVISION);
    expect(r.lines).toEqual(["> [!writing|revision]", "> One.", ">", "> Two."]);
    const [b] = findBlocks(r.lines.join("\n"));
    expect(b).toMatchObject({ type: "revision", text: "One.\n\nTwo." });
    expect(wrapLines(["x"], FREEWRITE)[0]).toBe("> [!writing]");
  });

  it("putting writing in a block keeps a template block's header, or makes the kind asked for", () => {
    expect(putInBlock("> [!writing|revision]\n> \n", "Words.")).toBe("> [!writing|revision]\n> Words.\n");
    expect(putInBlock("# Draft\n", "Words.", REVISION)).toBe("# Draft\n\n> [!writing|revision]\n> Words.\n");
    expect(wrapBody("---\ntype: draft\n---\nOld text.\n", REVISION)).toBe("---\ntype: draft\n---\n> [!writing|revision]\n> Old text.\n");
  });
});

describe("revise where you revise", () => {
  const kinds = (key: keyof typeof BUILTIN_TEMPLATES) => findBlocks(render(BUILTIN_TEMPLATES[key], {})).map((b) => [b.type, b.timer]);
  it("templates start each block as the kind its writing needs", () => {
    expect(kinds("exercise")).toEqual([
      ["revision", true],
      ["freewrite", true],
    ]);
    const exercise = render(BUILTIN_TEMPLATES.exercise, {});
    expect(exercise).toContain("## Work\n> [!writing|revision timer]\n");
    expect(exercise).toContain("## Reflection\n> [!writing|timer]\n");
    expect(kinds("storyDraft")).toEqual([["revision", false]]);
    expect(kinds("journal")).toEqual([["freewrite", true]]);
  });
});
