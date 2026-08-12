"use client";

import { formatCount, type DiscourseReport, type Post } from "@/lib/discourse";

function Row({ post, index, last }: { post: Post; index: number; last: boolean }) {
  const color =
    post.stance === "bull"
      ? "var(--bull)"
      : post.stance === "bear"
        ? "var(--bear)"
        : "var(--text-3)";

  return (
    <a
      href={post.url}
      target="_blank"
      rel="noreferrer"
      style={{
        display: "flex",
        gap: 12,
        padding: "12px 6px",
        borderBottom: last ? "none" : "1px solid var(--line)",
        textDecoration: "none",
        color: "inherit",
        transition: "background 140ms ease",
        animation: `fade-up 380ms cubic-bezier(0.22, 1, 0.36, 1) ${index * 55}ms both`,
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--panel-hi)")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      {/* stance spine — the only color in the row */}
      <span
        style={{
          flexShrink: 0,
          width: 2,
          borderRadius: 9999,
          background: color,
          opacity: 0.85,
        }}
      />

      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: "flex", alignItems: "baseline", gap: 7, marginBottom: 3 }}>
          <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: "-0.01em" }}>
            {post.name}
          </span>
          <span className="mono" style={{ fontSize: 11, color: "var(--text-3)" }}>
            @{post.handle}
          </span>
          <span className="mono" style={{ fontSize: 11, color: "var(--text-3)" }}>
            · {post.postedAt}
          </span>
          <span
            className="mono"
            style={{ marginLeft: "auto", fontSize: 10, color: "var(--text-3)", flexShrink: 0 }}
          >
            {formatCount(post.likes)} ♥ · {post.views}
          </span>
        </span>

        <span
          style={{
            display: "block",
            fontSize: 13,
            lineHeight: 1.55,
            color: "var(--text-2)",
          }}
        >
          {post.text}
        </span>
      </span>
    </a>
  );
}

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
    <div style={{ padding: "20px 22px" }}>
      <div className="section-title">
        <span className="label">Receipts</span>
        <div className="rule" />
        <span className="mono" style={{ fontSize: 10, color: "var(--text-3)" }}>
          {report.posts.length} cited
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        {shown.map((p, i) => (
          <Row key={p.id} post={p} index={i} last={i === shown.length - 1 && rest === 0} />
        ))}
      </div>

      {rest > 0 && (
        <div
          className="mono"
          style={{
            paddingTop: 12,
            fontSize: 11,
            color: "var(--text-3)",
            animation: `fade-up 380ms cubic-bezier(0.22, 1, 0.36, 1) ${shown.length * 55}ms both`,
          }}
        >
          + {rest} more
        </div>
      )}
    </div>
  );
}
