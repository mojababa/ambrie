import { describe, expect } from "vitest";

import { createWorkspace, putFile, test } from "@tests/integration/fixtures";
import { patternWith } from "@tests/integration/patterns";
import type { PatternDifficulty } from "@/lib/patterns";
import type { ProjectStatus } from "@/lib/projects";
import type { WorkspaceContext } from "@/server/context";
import type { StorageContext } from "@/server/files/files";
import { createProject, moveProject } from "@/server/projects/projects";

import { attachUpload, prepareAttachmentUpload } from "./attachments";
import {
  browseMakingPatterns,
  browsePatterns,
  browseReadyPatterns,
  countPatternChoices,
  countPatternViews,
  type BrowseFilter,
} from "./browse";
import { addPart, addRow } from "./instructions";
import { archivePattern, setPatternTested } from "./patterns";

function addPattern(
  ctx: WorkspaceContext,
  name: string,
  details: {
    difficulty?: PatternDifficulty;
    overview?: string;
    links?: string[];
    tested?: boolean;
  } = {},
) {
  return patternWith(ctx, {
    name,
    difficulty: details.difficulty,
    overview: details.overview,
    links: details.links?.map((url) => ({ url, label: "" })),
    tested: details.tested,
  });
}

/** Adds a part to the pattern, with `rows` and the stitches each states. */
async function writePart(
  ctx: WorkspaceContext,
  patternId: string,
  name: string,
  rows: [instruction: string, stitchCount?: number][] = [],
) {
  const part = await addPart(ctx, { patternId, name, repeatCount: "" });
  if (!part.ok) throw new Error(part.error);
  for (const [instruction, stitchCount] of rows) {
    const row = await addRow(ctx, {
      partId: part.value.id,
      instruction,
      stitchCount: stitchCount === undefined ? "" : String(stitchCount),
      note: "",
    });
    if (!row.ok) throw new Error(row.error);
  }
}

/** Attaches a PDF to the pattern as the browser does. */
async function attachPdf(ctx: StorageContext, patternId: string) {
  const name = "Chart.pdf";
  const body = "pdf bytes";
  const prepared = await prepareAttachmentUpload(ctx, patternId, {
    name,
    contentType: "application/pdf",
    size: body.length,
  });
  if (!prepared.ok) throw new Error(prepared.error);
  await putFile(prepared.value, body);
  const { key } = prepared.value;
  const attached = await attachUpload(ctx, patternId, { key, name });
  if (!attached.ok) throw new Error(attached.error);
}

/** Starts a project from the pattern, and moves it along `path`. */
async function startProject(
  ctx: StorageContext,
  patternId: string,
  ...path: ProjectStatus[]
) {
  const project = await createProject(ctx, {
    patternId,
    name: "",
    clientName: "",
    dueDate: "",
    agreedPrice: "",
    notes: "",
  });
  if (!project.ok) throw new Error(project.error);
  for (const to of path) {
    const result = await moveProject(ctx, {
      id: project.value.id,
      to,
      used: [],
      sale: { price: "20", buyer: "" },
    });
    if (!result.ok || !result.value.moved) throw new Error(`Not ${to}`);
  }
}

async function browsedNames(ctx: WorkspaceContext, filter?: BrowseFilter) {
  return (await browsePatterns(ctx, filter)).map(({ name }) => name);
}

describe("browsing patterns", () => {
  test("lists the workspace's patterns by name, with what they hold", async ({
    ctx,
  }) => {
    await addPattern(ctx, "sleepy bunny");
    await addPattern(ctx, "Amigurumi whale", {
      links: ["https://youtu.be/dQw4w9WgXcQ"],
    });
    await addPattern(await createWorkspace(), "Someone else's owl");

    expect(await browsePatterns(ctx)).toMatchObject([
      { name: "Amigurumi whale", archived: false, contents: ["link"] },
      { name: "sleepy bunny", archived: false, contents: [] },
    ]);
  });

  test("finds patterns by part of their name or overview, ignoring case", async ({
    ctx,
  }) => {
    await addPattern(ctx, "Sleepy bunny");
    await addPattern(ctx, "Whale", { overview: "Fits in a BUNNY's paws." });
    await addPattern(ctx, "Owl");

    expect(await browsedNames(ctx, { search: " bunny " })).toEqual([
      "Sleepy bunny",
      "Whale",
    ]);
  });

  test("takes a search literally", async ({ ctx }) => {
    await addPattern(ctx, "100% cotton bunny");
    await addPattern(ctx, "1000 stitch blanket");

    expect(await browsedNames(ctx, { search: "100%" })).toEqual([
      "100% cotton bunny",
    ]);
  });

  test("filters by what patterns hold", async ({ ctx }) => {
    await addPattern(ctx, "Sleepy bunny");
    await addPattern(ctx, "Whale", { links: ["https://example.com/whale"] });

    expect(await browsedNames(ctx, { contents: ["link"] })).toEqual(["Whale"]);
    expect(await browsedNames(ctx, { contents: [] })).toEqual([
      "Sleepy bunny",
      "Whale",
    ]);
  });

  test("widens with each kind of content ticked", async ({ ctx }) => {
    await addPattern(ctx, "Sleepy bunny");
    const links = ["https://example.com/whale"];
    const whale = await addPattern(ctx, "Whale", { links });
    await writePart(ctx, whale, "Body", [["6 sc in MR"]]);
    await addPattern(ctx, "Fox", { links });
    await attachPdf(ctx, await addPattern(ctx, "Owl"));

    expect(await browsedNames(ctx, { contents: ["pdf"] })).toEqual(["Owl"]);
    expect(await browsedNames(ctx, { contents: ["pdf", "rows"] })).toEqual([
      "Owl",
      "Whale",
    ]);
    expect(
      await browsedNames(ctx, { contents: ["rows", "pdf", "link"] }),
    ).toEqual(["Fox", "Owl", "Whale"]);
  });

  test("filters by difficulty, wider with each one ticked", async ({ ctx }) => {
    await addPattern(ctx, "Sleepy bunny", { difficulty: "easy" });
    await addPattern(ctx, "Whale", { difficulty: "beginner" });
    await addPattern(ctx, "Owl", { difficulty: "experienced" });
    await addPattern(ctx, "Fox");

    expect(await browsedNames(ctx, { difficulties: ["easy"] })).toEqual([
      "Sleepy bunny",
    ]);
    expect(
      await browsedNames(ctx, { difficulties: ["easy", "beginner"] }),
    ).toEqual(["Sleepy bunny", "Whale"]);
    expect(await browsedNames(ctx, { difficulties: [] })).toHaveLength(4);
  });

  test("narrows with each group, the search and what's archived", async ({
    ctx,
  }) => {
    const links = ["https://example.com/bunny"];
    const difficulty = "easy";
    await addPattern(ctx, "Sleepy bunny", { difficulty, links });
    await addPattern(ctx, "Plain bunny", { difficulty });
    await addPattern(ctx, "Hard bunny", { difficulty: "experienced", links });
    await addPattern(ctx, "Whale", { difficulty, links });
    await archivePattern(
      ctx,
      await addPattern(ctx, "Old bunny", { difficulty, links }),
    );
    const filter: BrowseFilter = {
      search: "bunny",
      difficulties: ["beginner", "easy"],
      contents: ["link", "pdf"],
    };

    expect(await browsedNames(ctx, filter)).toEqual(["Sleepy bunny"]);
    expect(await browsedNames(ctx, { ...filter, archived: true })).toEqual([
      "Old bunny",
    ]);
  });

  test("counts written rows as content once a part has one", async ({
    ctx,
  }) => {
    await addPattern(ctx, "Sleepy bunny");
    const whale = await addPattern(ctx, "Whale", {
      links: ["https://example.com/whale"],
    });
    const owl = await addPattern(ctx, "Owl");
    const body = await addPart(ctx, {
      patternId: whale,
      name: "Body",
      repeatCount: "",
    });
    if (!body.ok) throw new Error(body.error);
    await addRow(ctx, {
      partId: body.value.id,
      instruction: "6 sc in MR",
      stitchCount: "",
      note: "",
    });
    await addPart(ctx, { patternId: owl, name: "Head", repeatCount: "" });

    expect(await browsedNames(ctx, { contents: ["rows"] })).toEqual(["Whale"]);
    expect(await browsePatterns(ctx)).toMatchObject([
      { name: "Owl", contents: [] },
      { name: "Sleepy bunny", contents: [] },
      { name: "Whale", contents: ["rows", "link"] },
    ]);
  });

  test("hides archived patterns unless asked for them", async ({ ctx }) => {
    await addPattern(ctx, "Sleepy bunny");
    await archivePattern(ctx, await addPattern(ctx, "Old whale"));

    expect(await browsedNames(ctx)).toEqual(["Sleepy bunny"]);
    expect(await browsedNames(ctx, { archived: true })).toEqual(["Old whale"]);
  });

  test("splits them into Ready to make and In the making by Tested", async ({
    ctx,
  }) => {
    const bunny = await addPattern(ctx, "Sleepy bunny", { tested: true });
    await addPattern(ctx, "Whale");
    await addPattern(ctx, "Amigurumi owl", { tested: true });
    await addPattern(await createWorkspace(), "Someone else's fox", {
      tested: true,
    });

    expect(await browsedNames(ctx, { view: "ready" })).toEqual([
      "Amigurumi owl",
      "Sleepy bunny",
    ]);
    expect(await browsedNames(ctx, { view: "making" })).toEqual(["Whale"]);

    await setPatternTested(ctx, { id: bunny, tested: false });

    expect(await browsedNames(ctx, { view: "making" })).toEqual([
      "Sleepy bunny",
      "Whale",
    ]);
  });

  test("lists every active pattern without a view, tested or not", async ({
    ctx,
  }) => {
    await addPattern(ctx, "Sleepy bunny", { tested: true });
    await addPattern(ctx, "Whale");

    expect(await browsedNames(ctx)).toEqual(["Sleepy bunny", "Whale"]);
  });

  test("searches and filters within a view", async ({ ctx }) => {
    const links = ["https://example.com/bunny"];
    await addPattern(ctx, "Sleepy bunny", { links, tested: true });
    await addPattern(ctx, "Plain bunny", { tested: true });
    await addPattern(ctx, "Bunny blanket", { links });
    await addPattern(ctx, "Whale", { links });
    const filter: BrowseFilter = { search: "bunny", contents: ["link"] };

    expect(await browsedNames(ctx, { ...filter, view: "ready" })).toEqual([
      "Sleepy bunny",
    ]);
    expect(await browsedNames(ctx, { ...filter, view: "making" })).toEqual([
      "Bunny blanket",
    ]);
  });

  test("shows the archived patterns of a view only", async ({ ctx }) => {
    await addPattern(ctx, "Sleepy bunny", { tested: true });
    await archivePattern(
      ctx,
      await addPattern(ctx, "Old whale", { tested: true }),
    );
    await archivePattern(ctx, await addPattern(ctx, "Half an owl"));

    expect(await browsedNames(ctx, { view: "ready", archived: true })).toEqual([
      "Old whale",
    ]);
    expect(await browsedNames(ctx, { view: "making", archived: true })).toEqual(
      ["Half an owl"],
    );
  });
});

describe("browsing what's ready to make", () => {
  test("counts each pattern's works in progress and finished pieces", async ({
    ctx,
  }) => {
    const bunny = await addPattern(ctx, "Sleepy bunny", { tested: true });
    const whale = await addPattern(ctx, "Whale", { tested: true });
    await addPattern(ctx, "Owl", { tested: true });
    await startProject(ctx, bunny, "in_progress");
    await startProject(ctx, bunny, "in_progress", "paused");
    await startProject(ctx, bunny, "in_progress", "done");
    await startProject(ctx, bunny, "in_progress", "done", "sold");
    await startProject(ctx, bunny, "in_progress", "done", "sold");
    // Not begun yet: neither a work in progress nor made.
    await startProject(ctx, whale);
    await startProject(ctx, whale, "planned");

    expect(await browseReadyPatterns(ctx)).toMatchObject([
      { name: "Owl", worksInProgress: 0, made: 0 },
      { name: "Sleepy bunny", worksInProgress: 2, made: 3 },
      { name: "Whale", worksInProgress: 0, made: 0 },
    ]);
  });

  test("lists only the workspace's tested patterns that match", async ({
    ctx,
  }) => {
    await addPattern(ctx, "Sleepy bunny", { tested: true });
    await addPattern(ctx, "Whale", { tested: true });
    await addPattern(ctx, "Bunny blanket");
    const stranger = await createWorkspace();
    const theirs = await addPattern(stranger, "Their bunny", { tested: true });
    await startProject(stranger, theirs, "in_progress");

    expect(await browseReadyPatterns(ctx, { search: "bunny" })).toMatchObject([
      { name: "Sleepy bunny", worksInProgress: 0, made: 0 },
    ]);
  });
});

describe("browsing what's in the making", () => {
  test("counts each pattern's parts and rows", async ({ ctx }) => {
    const bunny = await addPattern(ctx, "Sleepy bunny");
    await writePart(ctx, bunny, "Head", [["6 sc in MR"], ["inc x6"]]);
    await writePart(ctx, bunny, "Body", [["6 sc in MR"]]);
    await writePart(ctx, bunny, "Arm");
    await addPattern(ctx, "Owl");

    expect(await browseMakingPatterns(ctx, "us")).toMatchObject([
      { name: "Owl", parts: 0, rows: 0 },
      { name: "Sleepy bunny", parts: 3, rows: 3 },
    ]);
  });

  test("counts the rows whose stitches don't add up, in the maker's terms", async ({
    ctx,
  }) => {
    const bunny = await addPattern(ctx, "Sleepy bunny");
    await writePart(ctx, bunny, "Head", [
      ["6 sc in MR", 6],
      ["inc x6", 13],
      // Only read in US terms, and then only in UK ones.
      ["12 sc", 10],
      ["12 hdc", 10],
      ["12 htr", 10],
      // Nothing to check: no count, or not read in either.
      ["sc x5"],
      ["stuff the head", 12],
    ]);
    await writePart(ctx, bunny, "Body", [["dec x6", 12]]);
    const owl = await addPattern(ctx, "Owl");
    await writePart(ctx, owl, "Wing", [["inc x3", 6]]);

    expect(await browseMakingPatterns(ctx, "us")).toMatchObject([
      { name: "Owl", countsToCheck: 0 },
      { name: "Sleepy bunny", countsToCheck: 4 },
    ]);
    expect(await browseMakingPatterns(ctx, "uk")).toMatchObject([
      { name: "Owl", countsToCheck: 0 },
      { name: "Sleepy bunny", countsToCheck: 3 },
    ]);
  });

  test("lists only the workspace's untested patterns that match", async ({
    ctx,
  }) => {
    const bunny = await addPattern(ctx, "Sleepy bunny");
    await writePart(ctx, bunny, "Head", [["6 sc in MR", 6]]);
    await addPattern(ctx, "Whale");
    await addPattern(ctx, "Bunny blanket", { tested: true });
    const stranger = await createWorkspace();
    const theirs = await addPattern(stranger, "Their bunny");
    await writePart(stranger, theirs, "Head", [["6 sc in MR", 7]]);

    expect(
      await browseMakingPatterns(ctx, "us", { search: "bunny" }),
    ).toMatchObject([
      { name: "Sleepy bunny", parts: 1, rows: 1, countsToCheck: 0 },
    ]);
  });
});

describe("counting the patterns of each view", () => {
  test("counts the workspace's active ones", async ({ ctx }) => {
    expect(await countPatternViews(ctx)).toEqual({ ready: 0, making: 0 });

    await addPattern(ctx, "Sleepy bunny", { tested: true });
    await addPattern(ctx, "Whale");
    await addPattern(ctx, "Owl");
    await archivePattern(
      ctx,
      await addPattern(ctx, "Old whale", { tested: true }),
    );
    await archivePattern(ctx, await addPattern(ctx, "Half an owl"));
    await addPattern(await createWorkspace(), "Someone else's fox");

    expect(await countPatternViews(ctx)).toEqual({ ready: 1, making: 2 });
  });
});

describe("counting what a view can be filtered by", () => {
  test("counts its patterns by difficulty and by what they hold", async ({
    ctx,
  }) => {
    const links = ["https://a.example", "https://b.example"];
    const bunny = await addPattern(ctx, "Sleepy bunny", {
      difficulty: "easy",
      links,
    });
    await writePart(ctx, bunny, "Head", [["6 sc in MR"], ["inc x6"]]);
    await attachPdf(ctx, bunny);
    await addPattern(ctx, "Whale", { difficulty: "easy", links });
    await addPattern(ctx, "Owl", { difficulty: "experienced" });
    await addPattern(ctx, "Fox");
    // In the other view, archived, or someone else's.
    const other = { difficulty: "beginner", links } as const;
    await addPattern(ctx, "Blanket", { ...other, tested: true });
    await archivePattern(ctx, await addPattern(ctx, "Old whale", other));
    await addPattern(await createWorkspace(), "Someone else's fox", other);

    expect(await countPatternChoices(ctx, { view: "making" })).toEqual({
      difficulties: { beginner: 0, easy: 2, intermediate: 0, experienced: 1 },
      contents: { rows: 1, pdf: 1, link: 2 },
    });
    expect(await countPatternChoices(ctx, { view: "ready" })).toEqual({
      difficulties: { beginner: 1, easy: 0, intermediate: 0, experienced: 0 },
      contents: { rows: 0, pdf: 0, link: 1 },
    });
  });

  test("counts the archived ones instead when asked for them", async ({
    ctx,
  }) => {
    await addPattern(ctx, "Sleepy bunny", { difficulty: "easy" });
    await archivePattern(
      ctx,
      await addPattern(ctx, "Old whale", {
        difficulty: "beginner",
        links: ["https://example.com/whale"],
      }),
    );
    await archivePattern(
      ctx,
      await addPattern(ctx, "Old owl", { difficulty: "easy", tested: true }),
    );

    expect(
      await countPatternChoices(ctx, { view: "making", archived: true }),
    ).toEqual({
      difficulties: { beginner: 1, easy: 0, intermediate: 0, experienced: 0 },
      contents: { rows: 0, pdf: 0, link: 1 },
    });
  });

  test("counts nothing in a view without patterns", async ({ ctx }) => {
    expect(await countPatternChoices(ctx, { view: "ready" })).toEqual({
      difficulties: { beginner: 0, easy: 0, intermediate: 0, experienced: 0 },
      contents: { rows: 0, pdf: 0, link: 0 },
    });
  });
});
