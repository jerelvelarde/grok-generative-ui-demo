"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  followUpStart: 11000,
  recomposeStart: 13800,
};

export default function Page() {
  const [stage, setStage] = useState<Stage>("idle");
  const [typed, setTyped] = useState("");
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
    setEvents([]);
    setReport(null);
    setRunId((n) => n + 1);

    const typedDone = typeOut(Q1, 0);

    at(typedDone + SCRIPT.searchStart, () => {
      setStage("searching");
      setEvents([
        { kind: "server", label: "x_search", detail: "executing on xAI · no keys" },
      ]);
    });

    at(typedDone + SCRIPT.searchEnd, () => {
      setEvents((e) => [
        ...e,
        { kind: "note", label: `${REPORT.postsScanned} posts`, detail: REPORT.window },
      ]);
    });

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

    // ── the money shot: same surface, recomposed ──────────────────────────
    const followUp = typedDone + SCRIPT.followUpStart;
    at(followUp, () => {
      setStage("refining");
      setTyped("");
    });
    typeOut(Q2, followUp + 200);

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

  /**
   * `?still=full` / `?still=critics` jump straight to a settled state with no
   * animation. Used to pull hero stills for the post without racing the script.
   */
  useEffect(() => {
    const still = new URLSearchParams(window.location.search).get("still");
    if (still === "full" || still === "critics") {
      const isCritics = still === "critics";
      setStage("recomposed");
      setTyped(isCritics ? Q2 : Q1);
      setReport(isCritics ? CRITICS_REPORT : REPORT);
      setEvents([
        { kind: "server", label: "x_search", detail: "executing on xAI · no keys" },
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
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const busy = stage === "typing" || stage === "searching" || stage === "refining";

  return (
    <main
      style={{
        position: "relative",
        zIndex: 1,
        display: "flex",
        gap: 8,
        minHeight: "calc(100vh - 16px)",
      }}
    >
      {/* ── Left rail: the agent run ─────────────────────────────────────── */}
      <aside
        className="glass"
        style={{ width: 280, flexShrink: 0, padding: 16, display: "flex", flexDirection: "column" }}
      >
        <div style={{ fontSize: 18, fontWeight: 300, lineHeight: "20px", marginBottom: 4 }}>
          Discourse
        </div>
        <div className="mono" style={{ fontSize: 10, color: "var(--text-disabled)", marginBottom: 20 }}>
          grok-4.6 · copilotkit
        </div>

        <div className="section-title">
          <span>Run</span>
          <div className="rule" />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1 }}>
          {events.length === 0 && (
            <div style={{ fontSize: 12, color: "var(--text-disabled)", padding: "8px 12px" }}>
              Idle.
            </div>
          )}
          {events.map((e, i) => (
            <div
              key={`${runId}-${i}-${e.label}`}
              style={{
                padding: "8px 12px",
                borderRadius: 4,
                background: "rgba(255,255,255,0.5)",
                animation: "fade-up 300ms cubic-bezier(0.22, 1, 0.36, 1) both",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: "50%",
                    flexShrink: 0,
                    background:
                      e.kind === "server"
                        ? "var(--bear)"
                        : e.kind === "tool"
                          ? "var(--bull)"
                          : "var(--text-disabled)",
                  }}
                />
                <span className="mono" style={{ fontSize: 12, fontWeight: 500 }}>
                  {e.label}
                </span>
              </div>
              {e.detail && (
                <div
                  style={{
                    fontSize: 10,
                    color: "var(--text-disabled)",
                    marginLeft: 11,
                    marginTop: 2,
                  }}
                >
                  {e.detail}
                </div>
              )}
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: 6, marginTop: 16 }}>
          <span className="tag" style={{ fontSize: 10 }}>server-side</span>
          <span className="tag" style={{ fontSize: 10 }}>frontend tools</span>
        </div>

        <button
          onClick={run}
          disabled={busy}
          style={{
            marginTop: 12,
            height: 32,
            border: "none",
            borderRadius: 8,
            background: busy ? "transparent" : "#ffffff",
            fontSize: 14,
            fontWeight: 500,
            fontFamily: "inherit",
            cursor: busy ? "default" : "pointer",
            color: busy ? "var(--text-disabled)" : "var(--text-primary)",
          }}
        >
          {stage === "idle" ? "Run" : busy ? "Running…" : "Replay"}
        </button>
      </aside>

      {/* ── Canvas ───────────────────────────────────────────────────────── */}
      <section style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
        <div className="glass" style={{ padding: "14px 20px", display: "flex", alignItems: "center", gap: 10 }}>
          <span className="mono" style={{ fontSize: 12, color: "var(--text-disabled)", flexShrink: 0 }}>
            ›
          </span>
          <span style={{ fontSize: 16, lineHeight: "24px" }}>
            {typed}
            {busy && <span className="caret" />}
          </span>
          {stage === "searching" && (
            <span className="tag mono" style={{ marginLeft: "auto", fontSize: 10, flexShrink: 0 }}>
              searching X…
            </span>
          )}
        </div>

        {report ? (
          <PaintSurface
            key={runId}
            theme="none"
            staggerStep={200}
            style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1 }}
          >
            <PaintFrame component="SentimentSplit" id="sentiment" ghostRender>
              <div className="glass-solid">
                <SentimentSplit report={report} />
              </div>
            </PaintFrame>

            <PaintFrame component="ArgumentMap" id="arguments" ghostRender>
              <div className="glass-solid">
                <ArgumentMap report={report} />
              </div>
            </PaintFrame>

            <PaintFrame component="ReceiptsTable" id="receipts" ghostRender>
              <div className="glass-solid">
                <ReceiptsTable report={report} />
              </div>
            </PaintFrame>
          </PaintSurface>
        ) : (
          <div
            className="glass"
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 14,
              color: "var(--text-disabled)",
            }}
          >
            {stage === "idle" ? "Press Run." : "…"}
          </div>
        )}
      </section>
    </main>
  );
}
