import { describe, expect } from "vitest";

import { createTestFileStore } from "@tests/integration/file-store";
import {
  addMember,
  createWorkspace,
  test as base,
} from "@tests/integration/fixtures";
import { createItem } from "@tests/integration/inventory";

import type { MemberContext } from "@/server/accounts/workspace-context";
import type { StorageContext } from "@/server/files/files";
import { createCategory } from "@/server/inventory/categories";
import { updateVariant } from "@/server/inventory/variants";
import { addPart, addRow } from "@/server/patterns/instructions";
import { createPattern } from "@/server/patterns/patterns";

import { addExtraMaterial } from "./materials";
import { countRow, setBookmark, setRowDone } from "./progress";
import {
  createProject,
  getBoard,
  getProject,
  moveProject,
  updateProjectDetails,
} from "./projects";
import { addWorkSession, startTimer } from "./work-sessions";

const { store } = createTestFileStore();

const test = base.extend<{ ctx: MemberContext & StorageContext }>({
  ctx: async ({}, provide) => {
    await provide(await addMember(await createWorkspace()));
  },
});

/** Unwraps a result a test expects to succeed. */
function value<T>(
  result: { ok: true; value: T } | { ok: false; error?: string },
) {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const details = {
  name: "",
  clientName: "",
  dueDate: "",
  agreedPrice: "",
  notes: "",
};

/** A freeform project, without written rows. */
async function blanket(ctx: MemberContext) {
  const { id } = value(
    await createProject(
      { ...ctx, files: store },
      { ...details, name: "Blanket", patternId: "" },
    ),
  );
  return id;
}

/**
 * A project of a bear: a Body of three rows and an Arm made twice, of two
 * rows. Returns the project's id and its part instances' ids.
 */
async function bear(ctx: MemberContext) {
  const pattern = value(
    await createPattern(ctx, {
      name: "Bear",
      difficulty: "",
      estimatedHours: "",
      overview: "",
      links: [],
    }),
  );
  const parts: [string, string, string[]][] = [
    ["Body", "", ["6 sc in MR", "inc x6", "sc x12"]],
    ["Arm", "2", ["5 sc in MR", "sc x5"]],
  ];
  for (const [name, repeatCount, rows] of parts) {
    const part = value(
      await addPart(ctx, { patternId: pattern.id, name, repeatCount }),
    );
    for (const instruction of rows) {
      const row = { instruction, stitchCount: "", note: "" };
      value(await addRow(ctx, { partId: part.id, ...row }));
    }
  }
  const { id } = value(
    await createProject(
      { ...ctx, files: store },
      { ...details, patternId: pattern.id },
    ),
  );
  const [body, arm1, arm2] = (await getProject(ctx, id))!.parts.map(
    (part) => part.id,
  );
  return { id, body, arm1, arm2 };
}

/** The card of the project `id` on the board. */
async function cardOf(ctx: MemberContext, id: string) {
  const cards = Object.values(await getBoard(ctx)).flat();
  return cards.find((card) => card.id === id)!;
}

const tick = async (ctx: MemberContext, partId: string, row: number) =>
  value(await setRowDone(ctx, { partId, row, done: true }));

describe("a card's current step", () => {
  test("is the row being worked, in the part last worked on", async ({
    ctx,
  }) => {
    const project = await bear(ctx);
    expect(await cardOf(ctx, project.id)).toMatchObject({
      step: null,
      progress: { parts: 3, partsDone: 0, rows: 7, rowsDone: 0 },
    });

    // Bookmarked within the second row, then that row ticked.
    value(await setBookmark(ctx, { partId: project.body, row: 1, stitch: 2 }));
    expect((await cardOf(ctx, project.id)).step).toEqual({
      part: "Body",
      instance: null,
      row: 2,
      rows: 3,
    });
    await tick(ctx, project.body, 1);
    expect(await cardOf(ctx, project.id)).toMatchObject({
      step: { part: "Body", row: 3 },
      progress: { rowsDone: 2 },
    });

    await tick(ctx, project.arm2, 0);
    expect((await cardOf(ctx, project.id)).step).toEqual({
      part: "Arm",
      instance: 2,
      row: 2,
      rows: 2,
    });
  });

  test("is the next part's first row once a part is done, and none once all are", async ({
    ctx,
  }) => {
    const project = await bear(ctx);

    await tick(ctx, project.body, 2);
    expect((await cardOf(ctx, project.id)).step).toEqual({
      part: "Arm",
      instance: 1,
      row: 1,
      rows: 2,
    });

    await tick(ctx, project.arm1, 1);
    await tick(ctx, project.arm2, 1);
    expect(await cardOf(ctx, project.id)).toMatchObject({
      step: null,
      progress: { partsDone: 3, rowsDone: 7 },
    });
  });

  test("is the rows counted by hand without written rows", async ({ ctx }) => {
    const id = await blanket(ctx);
    value(await countRow(ctx, { projectId: id, by: 1 }));
    value(await countRow(ctx, { projectId: id, by: 1 }));

    expect(await cardOf(ctx, id)).toMatchObject({
      step: null,
      rowCounter: 2,
      progress: { rows: 0 },
    });
  });
});

describe("when a card was last worked on", () => {
  const workedAt = async (ctx: MemberContext, id: string) =>
    (await cardOf(ctx, id)).workedAt;
  /** Whether it was worked on during this test. */
  const justNow = async (ctx: MemberContext, id: string) => {
    const at = await workedAt(ctx, id);
    return at !== null && Math.abs(Date.now() - at.getTime()) < 60_000;
  };

  test("is unknown before any work, whatever else changes", async ({ ctx }) => {
    const id = await blanket(ctx);
    value(await moveProject(ctx, { id, to: "in_progress" }));
    value(
      await updateProjectDetails(ctx, { ...details, id, name: "Big blanket" }),
    );

    expect(await workedAt(ctx, id)).toBeNull();
    expect(await workedAt(ctx, (await bear(ctx)).id)).toBeNull();
  });

  test("is when a row was last ticked or counted", async ({ ctx }) => {
    const project = await bear(ctx);
    await tick(ctx, project.body, 0);
    expect(await justNow(ctx, project.id)).toBe(true);

    const id = await blanket(ctx);
    value(await countRow(ctx, { projectId: id, by: 1 }));
    expect(await justNow(ctx, id)).toBe(true);
  });

  test("is when its latest work session ended, or now while a timer runs", async ({
    ctx,
  }) => {
    const id = await blanket(ctx);
    for (const day of ["2026-03-04", "2026-03-02"]) {
      const session = {
        projectId: id,
        startedAt: `${day}T10:00:00Z`,
        endedAt: `${day}T11:30:00Z`,
      };
      value(await addWorkSession(ctx, session));
    }
    expect(await workedAt(ctx, id)).toEqual(new Date("2026-03-04T11:30:00Z"));

    value(await startTimer(ctx, id));
    expect(await justNow(ctx, id)).toBe(true);
  });
});

describe("when a card was last touched", () => {
  test("is when it was last worked on or moved, whichever is later", async ({
    ctx,
  }) => {
    const id = await blanket(ctx);
    const touchedAt = async () => (await cardOf(ctx, id)).touchedAt;
    const started = await touchedAt();

    // Work recorded for a day before it was started changes nothing.
    const early = {
      startedAt: "2026-03-04T10:00:00Z",
      endedAt: "2026-03-04T11:30:00Z",
    };
    value(await addWorkSession(ctx, { projectId: id, ...early }));
    expect(await touchedAt()).toEqual(started);

    value(await moveProject(ctx, { id, to: "in_progress" }));
    const moved = await touchedAt();
    expect(moved.getTime()).toBeGreaterThan(started.getTime());

    value(await countRow(ctx, { projectId: id, by: 1 }));
    expect((await touchedAt()).getTime()).toBeGreaterThan(moved.getTime());
  });
});

describe("a card's colour", () => {
  /** Adds a new material of the colour `color` to the project. */
  async function addColored(ctx: MemberContext, id: string, color: string) {
    const category = value(
      await createCategory(ctx, { name: "Yarn", fields: [] }),
    );
    const item = value(
      await createItem(ctx, {
        categoryId: category.id,
        name: "Cotton DK",
        color,
        unit: "gram",
      }),
    );
    value(
      await addExtraMaterial(ctx, {
        projectId: id,
        variantId: item.variantId,
        quantity: "100",
      }),
    );
    return item;
  }

  test("is its first material's", async ({ ctx }) => {
    const id = await blanket(ctx);
    expect((await cardOf(ctx, id)).color).toBeNull();

    await addColored(ctx, id, "#4f9a58");
    await addColored(ctx, id, "#c8323c");
    expect((await cardOf(ctx, id)).color).toBe("#4f9a58");
  });

  test("follows the colour picked, whatever the material is called", async ({
    ctx,
  }) => {
    const id = await blanket(ctx);
    const { variantId } = await addColored(ctx, id, "#4f9a58");

    value(
      await updateVariant(ctx, {
        id: variantId,
        name: "Red",
        color: "#ffffff",
        fieldValues: {},
      }),
    );
    expect((await cardOf(ctx, id)).color).toBe("#ffffff");
  });
});
