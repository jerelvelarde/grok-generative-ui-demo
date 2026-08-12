"use client";

import { useState } from "react";
import Image from "next/image";
import { CopilotChat, useFrontendTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { PaintFrame, PaintSurface } from "@/components/paint/PaintFrame";
import SentimentSplit from "@/components/SentimentSplit";
import ArgumentMap from "@/components/ArgumentMap";
import ReceiptsTable from "@/components/ReceiptsTable";
import { panelStore, toReport, usePanels } from "@/lib/panel-store";

/** Shown inline in the chat while a render tool is in flight. */
function ToolChip({ label, status }: { label: string; status: string }) {
  const done = status === "complete";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0" }}>
      <span
        className={done ? undefined : "live"}
        style={{
          width: 5,
          height: 5,
          borderRadius: "50%",
          background: done ? "var(--agent)" : "var(--orange)",
        }}
      />
      <span className="mono" style={{ fontSize: 12, color: "var(--text-2)" }}>
        {label}
      </span>
    </div>
  );
}

export default function Page() {
  const panels = usePanels();
  const [query, setQuery] = useState("");

  // ── The agent's own tool. Renders a status chip; the work is server-side. ──
  useFrontendTool({
    name: "noteSearch",
    description:
      "Never call this. It exists so the UI can label the search step.",
    available: false,
    parameters: z.object({}),
  });

  useFrontendTool({
    name: "renderSentimentSplit",
    description: "Render the positive/critical split for the topic.",
    parameters: z.object({
      bull: z.number().describe("percent positive, 0-100"),
      bear: z.number().describe("percent critical, 0-100"),
      postsScanned: z.number(),
      window: z.string().describe("e.g. 'last 24 hours'"),
    }),
    handler: async ({ bull, bear, postsScanned, window }) => {
      panelStore.setMeta(postsScanned, window);
      panelStore.setSentiment(bull, bear);
      return "rendered";
    },
    render: ({ status }) => <ToolChip label="renderSentimentSplit" status={status} />,
  });

  useFrontendTool({
    name: "renderArgumentMap",
    description:
      "Render the bull and bear arguments. Pass every argument you want shown — " +
      "this replaces whatever is currently on screen.",
    parameters: z.object({
      arguments: z.array(
        z.object({
          stance: z.enum(["bull", "bear"]),
          claim: z.string(),
          support: z.number(),
        }),
      ),
    }),
    handler: async ({ arguments: args }) => {
      panelStore.setArguments(args.map((a) => ({ ...a, evidence: [] })));
      return "rendered";
    },
    render: ({ status }) => <ToolChip label="renderArgumentMap" status={status} />,
  });

  useFrontendTool({
    name: "renderReceipts",
    description:
      "Render the posts backing the analysis. Pass every post you want shown — " +
      "this replaces whatever is currently on screen.",
    parameters: z.object({
      posts: z.array(
        z.object({
          handle: z.string(),
          name: z.string(),
          text: z.string(),
          stance: z.enum(["bull", "bear", "neutral"]),
          likes: z.number(),
          views: z.string(),
          postedAt: z.string(),
        }),
      ),
    }),
    handler: async ({ posts }) => {
      panelStore.setPosts(
        posts.map((p, i) => ({ ...p, id: `p${i}`, url: `https://x.com/${p.handle}` })),
      );
      return "rendered";
    },
    render: ({ status }) => <ToolChip label="renderReceipts" status={status} />,
  });

  const report = toReport(panels, query);
  const hasPanels = panels.order.length > 0;

  return (
    <main
      style={{
        position: "relative",
        zIndex: 1,
        display: "flex",
        gap: 16,
        height: "100vh",
        padding: 16,
      }}
    >
      {/* ── Rail: real chat ──────────────────────────────────────────────── */}
      <aside
        style={{
          width: 320,
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
        }}
      >
        <Image
          src="/copilotkit-logo-dark.svg"
          alt="CopilotKit"
          width={132}
          height={25}
          priority
        />
        <div className="mono" style={{ fontSize: 11, color: "var(--text-3)", margin: "6px 0 20px" }}>
          × grok-4.6
        </div>

        <div
          className="panel"
          style={{ flex: 1, minHeight: 0, overflow: "hidden", display: "flex" }}
        >
          <CopilotChat style={{ flex: 1, minHeight: 0 }} />
        </div>

        <div style={{ display: "flex", gap: 6, marginTop: 12, flexWrap: "wrap" }}>
          <span className="pill" style={{ color: "var(--orange)", borderColor: "var(--orange)" }}>
            x_search · server-side
          </span>
          <span className="pill" style={{ color: "var(--agent)", borderColor: "var(--agent)" }}>
            frontend tools
          </span>
        </div>
      </aside>

      {/* ── Canvas: whatever the agent chose to render ───────────────────── */}
      <section
        style={{
          flex: 1,
          minWidth: 0,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {hasPanels ? (
          <PaintSurface
            key={panels.order.join("-")}
            theme="none"
            staggerStep={210}
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
          >
            {panels.order.map((id) => (
              <PaintFrame
                key={id}
                component={
                  id === "sentiment"
                    ? "SentimentSplit"
                    : id === "arguments"
                      ? "ArgumentMap"
                      : "ReceiptsTable"
                }
                id={id}
                ghostRender
              >
                <div className="panel">
                  {id === "sentiment" && <SentimentSplit report={report} />}
                  {id === "arguments" && <ArgumentMap report={report} />}
                  {id === "receipts" && <ReceiptsTable report={report} />}
                </div>
              </PaintFrame>
            ))}
          </PaintSurface>
        ) : (
          <div
            className="panel"
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 20, fontWeight: 500, letterSpacing: "-0.02em" }}>
              Ask about anything on X
            </div>
            <div style={{ fontSize: 13, color: "var(--text-3)", maxWidth: 380, lineHeight: 1.6 }}>
              grok-4.6 searches X server-side, then composes this surface out of
              real components — no page reload, no fixed layout.
            </div>
            <div
              className="mono"
              style={{ marginTop: 6, fontSize: 12, color: "var(--mint)" }}
              onClick={() => setQuery("what is X saying about grok 4.6?")}
            >
              try: what is X saying about grok 4.6?
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
