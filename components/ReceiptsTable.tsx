"use client";

import { formatCount, type DiscourseReport, type Post } from "@/lib/discourse";

function Row({ post, index }: { post: Post; index: number }) {
  const color =
    post.stance === "bull"
      ? "var(--bull)"
      : post.stance === "bear"
        ? "var(--bear)"
        : "var(--text-disabled)";

  return (
    <a
      href={post.url}
      target="_blank"
      rel="noreferrer"
      style={{
        display: "flex",
        gap: 10,
        padding: "10px 12px",
        borderRadius: 4,
        textDecoration: "none",
        color: "inherit",
        animation: `fade-up 360ms cubic-bezier(0.22, 1, 0.36, 1) ${index * 55}ms both`,
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.5)")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      <span
        style={{
          flexShrink: 0,
          width: 28,
          height: 28,
          borderRadius: "50%",
          background: "var(--surface-background)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 12,
          fontWeight: 600,
          color: "var(--text-secondary)",
        }}
      >
        {post.name.charAt(0).toUpperCase()}
      </span>

      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
          <span style={{ fontSize: 14, fontWeight: 500, lineHeight: 1.25 }}>{post.name}</span>
          <span className="mono" style={{ fontSize: 12, color: "var(--text-disabled)" }}>
            @{post.handle}
          </span>
          <span style={{ fontSize: 12, color: "var(--text-disabled)" }}>· {post.postedAt}</span>
          <span
            style={{
              marginLeft: "auto",
              width: 5,
              height: 5,
              borderRadius: "50%",
              background: color,
              flexShrink: 0,
            }}
          />
        </span>

        <span
          style={{
            display: "block",
            fontSize: 12,
            lineHeight: 1.625,
            color: "var(--text-disabled)",
            marginBottom: 4,
          }}
        >
          {post.text}
        </span>

        <span className="mono" style={{ fontSize: 10, color: "var(--text-disabled)" }}>
          {formatCount(post.likes)} likes · {post.views} views
        </span>
      </span>
    </a>
  );
}

export default function ReceiptsTable({ report }: { report: DiscourseReport }) {
  return (
    <div style={{ padding: "18px 20px" }}>
      <div className="section-title">
        <span>Receipts</span>
        <div className="rule" />
        <span className="mono" style={{ fontSize: 10, color: "var(--text-disabled)" }}>
          {report.posts.length} cited
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {report.posts.map((p, i) => (
          <Row key={p.id} post={p} index={i} />
        ))}
      </div>
    </div>
  );
}
