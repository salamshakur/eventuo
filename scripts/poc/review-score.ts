// Turns a reviewer's verdicts into numbers per strategy.
//
//   npm run poc:review-score -- poc/runs/2026-11-14-first-run
//
// Reads <folder>/verdicts.json (downloaded from review.html) and writes
// <folder>/review-results.md. See docs/mvp-extraction-poc.md for what these
// numbers do and don't mean.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

type Verdict = "right" | "wrong" | "invented" | "unsure";
type VerdictItem = {
  id: string;
  clusterId: string;
  source: string;
  title: string;
  strategies: Record<string, number>;
  verdict: Verdict | null;
  wrongFields: string[];
};
type VerdictFile = { run: string; reviewedBy: string; reviewedOn: string; items: VerdictItem[]; missed: Record<string, string[]> };

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "n/a");

function main() {
  const dir = process.argv[2];
  const file = dir ? path.join(dir, "verdicts.json") : "";
  if (!dir || !existsSync(file)) {
    console.error("Usage: npm run poc:review-score -- <run folder containing verdicts.json>");
    process.exit(1);
  }
  const data = JSON.parse(readFileSync(file, "utf8")) as VerdictFile;

  const strategies = [...new Set(data.items.flatMap((item) => Object.keys(item.strategies)))].sort();
  const unreviewed = data.items.filter((item) => !item.verdict).length;

  // Events that exist on the page, judged at the event level (not the version
  // level): an event counts once if any of its versions was judged on the page.
  const realClusters = new Set(
    data.items.filter((i) => i.verdict === "right" || i.verdict === "wrong").map((i) => i.clusterId)
  );
  const missedCount = Object.values(data.missed ?? {}).reduce((n, lines) => n + lines.length, 0);
  const poolSize = realClusters.size + missedCount;

  const rows = strategies.map((strategy) => {
    const mine = data.items.filter((item) => item.strategies[strategy]);
    const count = (verdict: Verdict) =>
      mine.filter((i) => i.verdict === verdict).reduce((n, i) => n + i.strategies[strategy], 0);
    const right = count("right");
    const wrong = count("wrong");
    const invented = count("invented");
    const judged = right + wrong + invented;
    const returned = mine.reduce((n, i) => n + i.strategies[strategy], 0);

    const fieldErrors: Record<string, number> = {};
    for (const item of mine.filter((i) => i.verdict === "wrong")) {
      for (const field of item.wrongFields.length ? item.wrongFields : ["unspecified"]) {
        fieldErrors[field] = (fieldErrors[field] ?? 0) + item.strategies[strategy];
      }
    }

    const found = new Set(
      mine.filter((i) => i.verdict === "right" || i.verdict === "wrong").map((i) => i.clusterId)
    ).size;

    return { strategy, returned, judged, right, wrong, invented, fieldErrors, found };
  });

  const lines = [
    `# Review results: ${data.run}`,
    "",
    `Reviewed by ${data.reviewedBy || "(no name)"} on ${data.reviewedOn}. ${data.items.length - unreviewed} of ${data.items.length} items judged; unsure and unreviewed items are left out of every number below.`,
    "",
    "| Strategy | Events returned | Judged | Right | Wrong detail | Not on page | Precision | Events found | Share of events on the page found |",
    "|---|---|---|---|---|---|---|---|---|",
    ...rows.map(
      (r) =>
        `| ${r.strategy} | ${r.returned} | ${r.judged} | ${r.right} | ${r.wrong} | ${r.invented} | ${percent(r.right, r.judged)} | ${r.found} | ${percent(r.found, poolSize)} |`
    ),
    "",
    `Events known to be on the pages: ${poolSize} (${realClusters.size} returned by at least one strategy and judged real, plus ${missedCount} the reviewer listed as missed by all).`,
    "",
    "**Precision** is right ÷ judged: of the events a strategy returned, how many were fully correct. A \"wrong detail\" event counts against it.",
    "",
    "**Share of events on the page found** is a lower bound. It only knows about events that some strategy returned or the reviewer listed. Events nobody noticed are invisible to it.",
    "",
  ];

  const errored = rows.filter((r) => Object.keys(r.fieldErrors).length);
  if (errored.length) {
    lines.push("## Which details were wrong", "", "| Strategy | Detail | Events |", "|---|---|---|");
    for (const r of errored) {
      for (const [field, n] of Object.entries(r.fieldErrors).sort((a, b) => b[1] - a[1])) {
        lines.push(`| ${r.strategy} | ${field} | ${n} |`);
      }
    }
    lines.push("");
  }

  const out = path.join(dir, "review-results.md");
  writeFileSync(out, lines.join("\n"));
  console.log(lines.join("\n"));
  console.log(`Saved to ${out}`);
}

main();
