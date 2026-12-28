import { describe, expect } from "vitest";

import { createWorkspace, test } from "@tests/integration/fixtures";
import { patternWith } from "@tests/integration/patterns";
import type { WorkspaceContext } from "@/server/context";

import { browsePatterns, countPatternViews, type BrowseFilter } from "./browse";
import { addPart, addRow } from "./instructions";
import { archivePattern, setPatternTested } from "./patterns";

function addPattern(
  ctx: WorkspaceContext,
  name: string,
  details: { overview?: string; links?: string[]; tested?: boolean } = {},
) {
  return patternWith(ctx, {
    name,
    overview: details.overview,
    links: details.links?.map((url) => ({ url, label: "" })),
    tested: details.tested,
  });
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

    expect(await browsedNames(ctx, { contentType: "link" })).toEqual(["Whale"]);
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

    expect(await browsedNames(ctx, { contentType: "rows" })).toEqual(["Whale"]);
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
    const filter = { search: "bunny", contentType: "link" };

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
