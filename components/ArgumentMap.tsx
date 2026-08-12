"use client";

import type { Argument, DiscourseReport } from "@/lib/discourse";

function Column({
  label,
  stance,
  args,
  max,
}: {
  label: string;
  stance: "bull" | "bear";
  args: Argument[];
  max: number;
}) {
  const color = stance === "bull" ? "var(--bull)" : "var(--bear)";
  const wash = stance === "bull" ? "var(--bull-wash)" : "var(--bear-wash)";

  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: color }} />
        <span
          style={{
            fontSize: 10,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            color: "var(--text-secondary)",
          }}
        >
          {label}
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {args.map((a, i) => (
          <div
            key={a.claim}
            style={{
              background: wash,
              borderRadius: 4,
              padding: "10px 12px",
              animation: `fade-up 380ms cubic-bezier(0.22, 1, 0.36, 1) ${i * 70}ms both`,
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 500, lineHeight: "20px", marginBottom: 8 }}>
              {a.claim}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div
                style={{
                  flex: 1,
                  height: 3,
                  borderRadius: 9999,
                  background: "rgba(255,255,255,0.6)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${(a.support / max) * 100}%`,
                    height: "100%",
                    background: color,
                    transformOrigin: "left",
                    animation: `bar-grow 480ms cubic-bezier(0.22, 1, 0.36, 1) ${i * 70 + 120}ms both`,
                  }}
                />
              </div>
              <span
                className="mono"
                style={{ fontSize: 10, color: "var(--text-disabled)", whiteSpace: "nowrap" }}
              >
                {a.support} posts
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ArgumentMap({ report }: { report: DiscourseReport }) {
  const bull = report.arguments.filter((a) => a.stance === "bull");
  const bear = report.arguments.filter((a) => a.stance === "bear");
  const max = Math.max(...report.arguments.map((a) => a.support), 1);

  return (
    <div style={{ padding: "18px 20px" }}>
      <div className="section-title">
        <span>Argument map</span>
        <div className="rule" />
      </div>

      <div style={{ display: "flex", gap: 12 }}>
        {bull.length > 0 && <Column label="Bull case" stance="bull" args={bull} max={max} />}
        {bear.length > 0 && <Column label="Bear case" stance="bear" args={bear} max={max} />}
      </div>
    </div>
  );
}
