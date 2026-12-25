// Fails when this branch adds a migration that is older than the newest one on
// main. Run by CI on pull requests; locally, `git fetch` and then
// `pnpm db:check-order`.
//
// Drizzle applies only migrations whose journal timestamp (`when`) is later
// than the last one applied. When two branches each generate a migration, the
// one merged second can be the older: databases that already ran the other
// would skip it without an error, while a new database (CI's) runs both.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

type Entry = { when: number; tag: string };

const journalPath = "drizzle/meta/_journal.json";
const base = process.argv[2] ?? "origin/main";

function entriesOf(journal: string): Entry[] {
  return (JSON.parse(journal) as { entries: Entry[] }).entries;
}

const merged = entriesOf(
  execFileSync("git", ["show", `${base}:${journalPath}`], { encoding: "utf8" }),
);
const mergedTimes = new Set(merged.map((entry) => entry.when));
const newest = merged.reduce((a, b) => (b.when > a.when ? b : a));

const added = entriesOf(readFileSync(journalPath, "utf8")).filter(
  (entry) => !mergedTimes.has(entry.when),
);
const tooOld = added.filter((entry) => entry.when < newest.when);

if (tooOld.length > 0) {
  console.error(
    `[check-migration-order] Older than ${newest.tag}, the newest migration on ${base}, so production would skip: ${tooOld.map((entry) => entry.tag).join(", ")}.\n` +
      `Generate again on top of ${base}: see "Working together" in README.md.`,
  );
  process.exit(1);
}

console.log(
  `[check-migration-order] ${added.length} new migration(s), all newer than ${newest.tag} on ${base}.`,
);
