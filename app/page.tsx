"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { PaintFrame, PaintSurface } from "@/components/paint/PaintFrame";
import SentimentSplit from "@/components/SentimentSplit";
import ArgumentMap from "@/components/ArgumentMap";
import ReceiptsTable from "@/components/ReceiptsTable";
import { CRITICS_REPORT, REPORT, type DiscourseReport } from "@/lib/discourse";

type Stage = "idle" | "typing" | "searching" | "painting" | "settled" | "refining" | "recomposed";

interface StreamEvent {
  kind: "tool" | "server" | "note";
  label: string;
  detail?: string;
}

const Q1 = REPORT.query;
const Q2 = "just the critics";

/** Scripted so every take is identical. Times are ms from run start. */
const SCRIPT = {
  typeSpeed: 38,
  searchStart: 400,
  searchEnd: 2100,
  paintStart: 2300,
  settle: 6200,
  /** Long hold: the viewer must read the full dashboard before it changes. */
  followUpStart: 11000,
  /** Extra beat after the follow-up lands, so the turn registers as a turn. */
  recomposeStart: 14600,
};

const DOT: Record<StreamEvent["kind"], string> = {
  server: "var(--orange)",
  tool: "var(--agent)",
  note: "var(--text-3)",
};

export default function Page() {
  const [stage, setStage] = useState<Stage>("idle");
  const [typed, setTyped] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [report, setReport] = useState<DiscourseReport | null>(null);
  const [runId, setRunId] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const at = useCallback((ms: number, fn: () => void) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);

  const typeOut = useCallback(
    (text: string, startAt: number) => {
      for (let i = 0; i <= text.length; i++) {
        at(startAt + i * SCRIPT.typeSpeed, () => setTyped(text.slice(0, i)));
      }
      return startAt + text.length * SCRIPT.typeSpeed;
    },
    [at],
  );

  const run = useCallback(() => {
    clearTimers();
    setStage("typing");
    setTyped("");
    setHistory([]);
    setEvents([]);
    setReport(null);
    setRunId((n) => n + 1);

    const typedDone = typeOut(Q1, 0);

    at(typedDone + SCRIPT.searchStart, () => {
      setStage("searching");
      setEvents([{ kind: "server", label: "x_search", detail: "running on xAI · no keys" }]);
    });

    at(typedDone + SCRIPT.searchEnd, () =>
      setEvents((e) => [
        ...e,
        { kind: "note", label: `${REPORT.postsScanned} posts`, detail: REPORT.window },
      ]),
    );

    at(typedDone + SCRIPT.paintStart, () => {
      setStage("painting");
      setReport(REPORT);
      setEvents((e) => [
        ...e,
        { kind: "tool", label: "renderSentimentSplit" },
        { kind: "tool", label: "renderArgumentMap" },
        { kind: "tool", label: "renderReceipts" },
      ]);
    });

    at(typedDone + SCRIPT.settle, () => setStage("settled"));

    // ── the money shot: a second turn, same context, recomposed surface ────
    const followUp = typedDone + SCRIPT.followUpStart;
    at(followUp, () => {
      setStage("refining");
      setHistory([Q1]);
      setTyped("");
    });
    typeOut(Q2, followUp + 420);

    at(typedDone + SCRIPT.recomposeStart, () => {
      setStage("recomposed");
      setReport(CRITICS_REPORT);
      setRunId((n) => n + 1);
      setEvents((e) => [
        ...e,
        { kind: "note", label: "no new search", detail: "same context" },
        { kind: "tool", label: "renderArgumentMap", detail: "recomposed" },
        { kind: "tool", label: "renderReceipts", detail: "recomposed" },
      ]);
    });
  }, [at, clearTimers, typeOut]);

  /** `?still=full` / `?still=critics` → settled state, no animation, for stills. */
  useEffect(() => {
    const still = new URLSearchParams(window.location.search).get("still");
    if (still !== "full" && still !== "critics") return;
    const isCritics = still === "critics";
    setStage("recomposed");
    setTyped(isCritics ? Q2 : Q1);
    setHistory(isCritics ? [Q1] : []);
    setReport(isCritics ? CRITICS_REPORT : REPORT);
    setEvents([
      { kind: "server", label: "x_search", detail: "running on xAI · no keys" },
      { kind: "note", label: `${REPORT.postsScanned} posts`, detail: REPORT.window },
      { kind: "tool", label: "renderSentimentSplit" },
      { kind: "tool", label: "renderArgumentMap" },
      { kind: "tool", label: "renderReceipts" },
      ...(isCritics
        ? ([
            { kind: "note", label: "no new search", detail: "same context" },
            { kind: "tool", label: "renderArgumentMap", detail: "recomposed" },
            { kind: "tool", label: "renderReceipts", detail: "recomposed" },
          ] as StreamEvent[])
        : []),
    ]);
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const busy = stage === "typing" || stage === "searching" || stage === "refining";

  return (
    <main
      style={{
        position: "relative",
        zIndex: 1,
        display: "flex",
        gap: 16,
        minHeight: "100vh",
        padding: 16,
      }}
    >
      {/* ── Rail ─────────────────────────────────────────────────────────── */}
      <aside style={{ width: 264, flexShrink: 0, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <Image
            src="/copilotkit-logo-dark.svg"
            alt="CopilotKit"
            width={132}
            height={25}
            priority
          />
        </div>
        <div className="mono" style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 26 }}>
          × grok-4.6
        </div>

        <div className="section-title">
          <span className="label">Agent run</span>
          <div className="rule" />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 1, flex: 1 }}>
          {events.length === 0 && (
            <div style={{ fontSize: 12, color: "var(--text-3)", padding: "6px 0" }}>Idle</div>
          )}
          {events.map((e, i) => (
            <div
              key={`${runId}-${i}-${e.label}`}
              style={{
                display: "flex",
                gap: 9,
                padding: "7px 0",
                animation: "fade-up 300ms cubic-bezier(0.22, 1, 0.36, 1) both",
              }}
            >
              <span
                className={stage === "searching" && e.kind === "server" ? "live" : undefined}
                style={{
                  marginTop: 5,
                  width: 5,
                  height: 5,
                  flexShrink: 0,
                  borderRadius: "50%",
                  background: DOT[e.kind],
                }}
              />
              <span style={{ minWidth: 0 }}>
                <span
                  className="mono"
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: e.kind === "note" ? "var(--text-2)" : "var(--text)",
                  }}
                >
                  {e.label}
                </span>
                {e.detail && (
                  <span style={{ display: "block", fontSize: 11, color: "var(--text-3)" }}>
                    {e.detail}
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: 6, marginTop: 20, marginBottom: 12 }}>
          <span className="pill" style={{ color: "var(--orange)", borderColor: "var(--orange)" }}>
            server-side
          </span>
          <span className="pill" style={{ color: "var(--agent)", borderColor: "var(--agent)" }}>
            frontend tools
          </span>
        </div>

        <button
          onClick={run}
          disabled={busy}
          style={{
            height: 36,
            border: "1px solid var(--line-hi)",
            borderRadius: 8,
            background: busy ? "transparent" : "#ffffff",
            color: busy ? "var(--text-3)" : "var(--ink)",
            fontFamily: "Spline Sans Mono, ui-monospace, monospace",
            fontSize: 12,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            cursor: busy ? "default" : "pointer",
          }}
        >
          {stage === "idle" ? "Run" : busy ? "Running" : "Replay"}
        </button>
      </aside>

      {/* ── Canvas ───────────────────────────────────────────────────────── */}
      <section style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
        <div className="panel" style={{ padding: "16px 20px" }}>
          {history.map((h) => (
            <div
              key={h}
              style={{
                display: "flex",
                gap: 10,
                alignItems: "baseline",
                marginBottom: 10,
                opacity: 0.32,
              }}
            >
              <span className="mono" style={{ fontSize: 13, color: "var(--text-3)" }}>
                ›
              </span>
              <span style={{ fontSize: 15 }}>{h}</span>
            </div>
          ))}

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span className="mono" style={{ fontSize: 13, color: "var(--mint)" }}>
              ›
            </span>
            <span style={{ fontSize: 15, letterSpacing: "-0.01em" }}>
              {typed}
              {busy && <span className="caret" />}
            </span>
            {stage === "searching" && (
              <span className="pill live" style={{ marginLeft: "auto", color: "var(--orange)" }}>
                searching x
              </span>
            )}
          </div>
        </div>

        {report ? (
          <PaintSurface
            key={runId}
            theme="none"
            staggerStep={210}
            style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1 }}
          >
            <PaintFrame component="SentimentSplit" id="sentiment" ghostRender>
              <div className="panel">
                <SentimentSplit report={report} />
              </div>
            </PaintFrame>

            <PaintFrame component="ArgumentMap" id="arguments" ghostRender>
              <div className="panel">
                <ArgumentMap report={report} />
              </div>
            </PaintFrame>

            <PaintFrame component="ReceiptsTable" id="receipts" ghostRender>
              <div className="panel">
                <ReceiptsTable report={report} />
              </div>
            </PaintFrame>
          </PaintSurface>
        ) : (
          <div
            className="panel"
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 13,
              color: "var(--text-3)",
            }}
          >
            {stage === "idle" ? "Press run" : ""}
          </div>
        )}
      </section>
    </main>
  );
}
