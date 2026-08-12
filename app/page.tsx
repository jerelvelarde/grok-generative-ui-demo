"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { CopilotChat, useAgent, useFrontendTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { PaintFrame, PaintSurface } from "@/components/paint/PaintFrame";
import SentimentSplit from "@/components/SentimentSplit";
import ArgumentMap from "@/components/ArgumentMap";
import ReceiptsTable from "@/components/ReceiptsTable";
import { panelStore, toReport, usePanels, type PanelId } from "@/lib/panel-store";

const SUGGESTIONS = [
  "what is X saying about grok 4.6?",
  "what do people think of AG-UI?",
  "is anyone shipping with generative UI?",
];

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
  const { agent } = useAgent();
  const [draft, setDraft] = useState("");
  /**
   * There is exactly ONE chat in this tree. `docked` only changes the box it
   * lives in — centered and full-width while the conversation is empty, then
   * docked to the rail once it starts. It never unmounts, so the transition is
   * continuous and the thread survives it.
   */
  const [docked, setDocked] = useState(false);

  // The search, as a FRONTEND tool. Uniform with the render tools so all four
  // reach the model through the same path.
  useFrontendTool({
    name: "searchX",
    description:
      "Search X for the live discourse on a topic. Returns sentiment split, the " +
      "strongest arguments for and against, and the posts backing them. Call once " +
      "per new topic, before rendering.",
    parameters: z.object({
      topic: z.string().describe("what to search X for, e.g. 'grok 4.6'"),
    }),
    handler: async ({ topic }) => {
      panelStore.beginSearch();
      const res = await fetch("/api/x-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic }),
      });
      if (!res.ok) throw new Error(`x-search failed: ${res.status}`);
      return res.json();
    },
    render: ({ status }) => <ToolChip label="searchX · x_search" status={status} />,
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

  const ask = useCallback(
    async (text: string) => {
      const q = text.trim();
      if (!q) return;
      setDraft("");
      setDocked(true);
      panelStore.beginSearch();
      agent.addMessage({ id: crypto.randomUUID(), role: "user", content: q });
      await agent.runAgent();
    },
    [agent],
  );

  const report = toReport(panels, draft);
  const hasPanels = panels.order.length > 0;

  /**
   * Dock on the agent's signal, not on which input was used. `searchX` flips
   * `pending` the moment it runs, so typing straight into CopilotChat docks the
   * same way the suggestion pills do.
   */
  useEffect(() => {
    if (panels.pending || panels.order.length > 0) setDocked(true);
  }, [panels.pending, panels.order.length]);

  const PENDING: PanelId[] = ["sentiment", "arguments", "receipts"];

  return (
    <main
      style={{
        position: "relative",
        zIndex: 1,
        display: "flex",
        flexDirection: "column",
        gap: 12,
        height: "100vh",
        padding: 16,
      }}
    >
      <header style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
          <Image
            src="/copilotkit-logo-dark.svg"
            alt="CopilotKit"
            width={116}
            height={22}
            priority
          />
          <span className="mono" style={{ fontSize: 11, color: "var(--text-3)" }}>
            × grok-4.6
          </span>

          <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
            <span className="pill" style={{ color: "var(--orange)", borderColor: "var(--orange)" }}>
              x_search · server-side
            </span>
            <span className="pill" style={{ color: "var(--agent)", borderColor: "var(--agent)" }}>
              frontend tools
            </span>
            {hasPanels && (
              <button
                onClick={() => setDocked((o) => !o)}
                className="pill"
                style={{ background: "transparent", cursor: "pointer" }}
              >
                {docked ? "hide chat" : "show chat"}
              </button>
            )}
          </span>
      </header>

      <div style={{ flex: 1, minHeight: 0, display: "flex", gap: 16 }}>
        {/* Canvas: collapses to nothing until the agent has rendered something. */}
        <section
          style={{
            // Opens the moment you ask, not when panels land — otherwise the
            // chat docks left, then jumps right once the first tool renders.
            flex: docked ? 1 : "0 0 0px",
            minWidth: 0,
            overflow: "hidden",
            opacity: docked ? 1 : 0,
            transition: "opacity 320ms ease 120ms",
          }}
        >
          {panels.pending ? (
            // Canvas is alive from the first second: the three components sit in
            // the wireframe phase until the agent's render tools land.
            <PaintSurface
              theme="none"
              staggerStep={160}
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
            >
              {PENDING.map((id) => (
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
                  lockPhase="wireframe"
                >
                  <div style={{ height: id === "receipts" ? 260 : id === "arguments" ? 190 : 96 }} />
                </PaintFrame>
              ))}
            </PaintSurface>
          ) : hasPanels ? (
          <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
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
          </div>
          ) : null}
        </section>

      {/*
        The single chat. Centered and wide while the thread is empty, docked to
        the rail once it starts — same mounted component either way, so the
        conversation carries across the transition instead of restarting in a
        different box.
      */}
      <aside
        style={{
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          width: docked ? 340 : "100%",
          maxWidth: docked ? 340 : 660,
          marginInline: docked ? 0 : "auto",
          transition:
            "width 480ms cubic-bezier(0.22, 1, 0.36, 1), max-width 480ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div
          style={{
            overflow: "hidden",
            textAlign: "center",
            maxHeight: docked ? 0 : 260,
            opacity: docked ? 0 : 1,
            marginBottom: docked ? 0 : 22,
            transition: "max-height 420ms ease, opacity 260ms ease, margin 420ms ease",
          }}
        >
          <h1
            style={{
              fontSize: 42,
              lineHeight: 1.1,
              fontWeight: 600,
              letterSpacing: "-0.035em",
              margin: "0 0 12px",
            }}
          >
            Ask about anything on X
          </h1>
          <p style={{ fontSize: 15, lineHeight: 1.6, color: "var(--text-2)", margin: 0 }}>
            grok-4.6 searches X server-side, then composes the surface beside this
            conversation out of real components.
          </p>
        </div>

        <div
          className="panel"
          style={{
            display: "flex",
            overflow: "hidden",
            height: docked ? "auto" : "min(52vh, 460px)",
            flex: docked ? 1 : "none",
            minHeight: 0,
          }}
        >
          <CopilotChat style={{ flex: 1, minHeight: 0 }} />
        </div>

        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            justifyContent: "center",
            overflow: "hidden",
            maxHeight: docked ? 0 : 60,
            opacity: docked ? 0 : 1,
            marginTop: docked ? 0 : 14,
            transition: "max-height 380ms ease, opacity 240ms ease, margin 380ms ease",
          }}
        >
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => void ask(s)}
              className="pill mono"
              style={{ background: "transparent", cursor: "pointer" }}
            >
              {s}
            </button>
          ))}
        </div>
        </aside>
      </div>
    </main>
  );
}
