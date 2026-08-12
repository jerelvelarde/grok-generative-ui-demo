"use client";

import type { DiscourseReport } from "@/lib/discourse";

export default function SentimentSplit({ report }: { report: DiscourseReport }) {
  const { bull, bear } = report.sentiment;

  return (
    <div style={{ padding: "18px 20px" }}>
      <div className="section-title">
        <span>Sentiment</span>
        <div className="rule" />
        <span className="mono" style={{ fontSize: 10, color: "var(--text-disabled)" }}>
          {report.postsScanned} posts · {report.window}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 14 }}>
        <span style={{ fontSize: 40, lineHeight: "46px", fontWeight: 600, letterSpacing: "-0.02em" }}>
          {bull}%
        </span>
        <span style={{ fontSize: 14, fontWeight: 500, color: "var(--bull)" }}>positive</span>
        <span style={{ marginLeft: "auto", fontSize: 20, lineHeight: "24px", fontWeight: 500, color: "var(--text-secondary)" }}>
          {bear}%
        </span>
        <span style={{ fontSize: 14, fontWeight: 500, color: "var(--bear)" }}>critical</span>
      </div>

      <div
        style={{
          display: "flex",
          height: 10,
          borderRadius: 9999,
          overflow: "hidden",
          background: "var(--surface-background)",
        }}
      >
        {bull > 0 && (
          <div
            style={{
              width: `${bull}%`,
              background: "var(--bull)",
              transformOrigin: "left",
              animation: "bar-grow 520ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
        )}
        {bear > 0 && (
          <div
            style={{
              width: `${bear}%`,
              background: "var(--bear)",
              transformOrigin: "left",
              animation: "bar-grow 520ms cubic-bezier(0.22, 1, 0.36, 1) 80ms both",
            }}
          />
        )}
      </div>
    </div>
  );
}
