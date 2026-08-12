"use client";

import XPost from "./XPost";
import type { DiscourseReport } from "@/lib/discourse";

/**
 * `limit` keeps the settled dashboard inside a 16:9 frame. Without it the
 * receipts list runs past the fold and the hero still gets cut.
 */
export default function ReceiptsTable({
  report,
  limit = 5,
}: {
  report: DiscourseReport;
  limit?: number;
}) {
  const shown = report.posts.slice(0, limit);
  const rest = report.posts.length - shown.length;

  return (
    <div style={{ padding: "20px 6px 6px" }}>
      <div className="section-title" style={{ padding: "0 16px" }}>
        <span className="label">Receipts</span>
        <div className="rule" />
        <span className="mono" style={{ fontSize: 10, color: "var(--text-3)" }}>
          {report.posts.length} cited
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        {shown.map((p, i) => (
          <XPost key={p.id} post={p} last={i === shown.length - 1 && rest === 0} />
        ))}
      </div>

      {rest > 0 && (
        <div
          className="mono"
          style={{ padding: "12px 16px 6px", fontSize: 11, color: "var(--text-3)" }}
        >
          + {rest} more
        </div>
      )}
    </div>
  );
}
