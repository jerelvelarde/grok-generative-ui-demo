import { promises as fs } from "fs";
import path from "path";
import type { DiscourseReport } from "./discourse";

/**
 * Disk cache for x_search results.
 *
 * A cold search costs 45-75s, which makes iterating on the UI (and recording)
 * painful. Entries are written from REAL searches — nothing here is authored by
 * hand — so a cache hit renders exactly what a live run would, minus the wait.
 * The recording already cuts that wait; this makes the app itself feel that way.
 *
 * Deliberately NOT a stale-time cache. Entries live until deleted, because the
 * point is a stable, replayable demo, not freshness. Pass `fresh: true` to
 * bypass and overwrite.
 */

const DIR = path.join(process.cwd(), ".cache", "x-search");

/** Cache entries carry when they were captured so staleness is inspectable. */
export interface CachedReport extends DiscourseReport {
  cachedAt: string;
}

function keyFor(topic: string): string {
  const slug = topic
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug || "untitled";
}

export async function readCache(topic: string): Promise<CachedReport | null> {
  try {
    const raw = await fs.readFile(path.join(DIR, `${keyFor(topic)}.json`), "utf8");
    return JSON.parse(raw) as CachedReport;
  } catch {
    // Missing file, unreadable dir, or corrupt JSON all mean the same thing to
    // the caller: no usable entry, go search.
    return null;
  }
}

export async function writeCache(topic: string, report: DiscourseReport): Promise<void> {
  try {
    await fs.mkdir(DIR, { recursive: true });
    const entry: CachedReport = { ...report, cachedAt: new Date().toISOString() };
    await fs.writeFile(
      path.join(DIR, `${keyFor(topic)}.json`),
      JSON.stringify(entry, null, 2),
      "utf8",
    );
  } catch (err) {
    // A cache write failing must never fail the request — the caller already
    // has the report it needs.
    console.warn("[x-search] cache write failed:", err);
  }
}
