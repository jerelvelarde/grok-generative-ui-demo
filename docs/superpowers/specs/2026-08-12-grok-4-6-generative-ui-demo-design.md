# Grok 4.6 × CopilotKit — Generative UI Launch Demo

**Date:** 2026-08-12
**Channel:** X.com, CopilotKit org account
**Window:** post within 24–36h of the xAI launch (launch landed ~09:00 PT, 2026-08-12)

## Goal

Announce first-class xAI / Grok 4.6 support in CopilotKit, with a demo that proves the
capability rather than describing it. Success is a post that survives contact with a
saturated launch-day timeline by competing on an axis nobody else is on.

## Context: what the timeline looked like at T+2h

Verified by browsing X search on 2026-08-12:

- `@SpaceXAI` launch post: 5.1M views / 18K likes / 3.7K RT. Attention is present.
- The demo lane is saturated **and Grok is losing in it.** Every demo post found was a
  head-to-head bakeoff: `@adxtyahq` (Mario platformer, Grok 4.6 vs Kimi K3 — *"Grok
  struggled with the physics… Kimi had a clear edge"*), `@berryxia` (Three.js, Kimi K3 vs
  DeepSeek V4 Pro vs Grok 4.6).
- Skeptic takes outperform hype takes. `@mehulmpt`: *"grok 4.6 is not as good as gpt 5.6
  sol… it does incomplete work, not incorrect, just incomplete"* — 16K views in an hour off
  a small account.
- The winning long-form format is an X Article (`@ericzakariasson`, *"Grok 4.6 – A field
  guide"*).

**Implication.** A "look what Grok built for us" post enters a comparison Grok is currently
losing. We do not enter it. We are model-neutral infrastructure; we announce that Grok 4.6
is now a first-class option and point at the axis where it genuinely wins — latency, cost
($2/$6 per M), and a capability no competitor has at all.

## The wedge

`grok-4.6` is the only frontier model with **native server-side X search**. xAI runs it on
their infrastructure; no X API keys, no rate-limit plumbing. That makes the demo
non-substitutable — nobody can reply "cool, Claude does this too."

The second half of the wedge is CopilotKit's: xAI marketed this model on *"more ambitious
interactive and visual work."* Everyone read that as build-time codegen. The other reading
is runtime UI composition. That is generative UI, and it is ours.

## The post

Companion tweet + 60s video + repo link. We are not competing in the analysis lane
(Eric's field guide owns it); we are the artifact lane.

```
grok-4.6 is the only frontier model that can search X.

Today it ships with generative UI.

So we pointed it at its own launch and let it build the dashboard live.

[video]

CopilotKit's xAI adapter — Grok's server-side X search and your
frontend tools, one agent. ↓
```

Voice is `copilotkit-org`: declarative, no dunk. The contrarian wedge is carried by the
artifact, not stated. An earlier "the timeline is asking the wrong question" draft was cut —
it reads as reactive from a company account and puts us in an argument with the community
instead of above it.

**"Generative UI", not "React components."** The announcement line claims the category
CopilotKit owns rather than describing the mechanism. "We gave it React components" is a
feature note; "it ships with generative UI" is a category claim, and it is the phrase we
want quoted back at us. The mechanism still appears one line down, in the API-concrete form
(`frontend tools`) that developers can act on.

## The demo

One query, three beats, 60 seconds, no cuts.

```
[0:00]  "what is X actually saying about grok 4.6?"
[0:04]  x_search fires → "searching X · 412 posts"      ← server-side, no keys
[0:08]  <SentimentSplit/>   paints in    ███████░░░ 62/38
[0:14]  <ArgumentMap/>      paints in    bull: cheap+fast │ bear: "incomplete work"
[0:22]  <ReceiptsTable/>    paints in    real posts, clickable through to X
[0:32]  follow-up: "just the critics"
[0:36]  the UI RECOMPOSES — not a new chat bubble       ← the thesis
[0:52]  hold on the critics view
```

**The recompose at 0:36 is the money shot** and the single most screenshot-able frame. It is
what separates generative UI from a chatbot printing markdown.

Climax is recompose, not breadth (different queries selecting different components).
Breadth needs 5–6 components and asks the viewer to compare across time, which video does
badly. Recompose is one continuous shot and reads in three seconds.

Post counts and the 62/38 split in the storyboard are illustrative; the real numbers come
from the recorded run.

**Recording integrity.** The video is a real run, unedited in substance. If any segment is
speed-adjusted for pacing it must be labelled on-screen (`2×`). We do not present a
sped-up run as real-time — a launch post that gets caught doing that costs more than the
post earns.

**Deliberate choice:** the receipts table surfaces *real criticism of Grok* — `@mehulmpt`'s
"incomplete work" post appears in a demo announcing Grok support. It is the strongest
available signal that we are infrastructure and not a hype vendor, and it inoculates the
post against the bakeoff results going badly for Grok.

## Architecture

Verified against `CopilotKit/CopilotKit@main` on 2026-08-12:

```ts
// packages/runtime/src/service-adapters/service-adapter.ts
interface CopilotServiceAdapter {
  provider?: string; model?: string; name?: string;
  process(req: CopilotRuntimeChatCompletionRequest): Promise<CopilotRuntimeChatCompletionResponse>;
  getLanguageModel?(): LanguageModel;   // BuiltInAgent path
}
```

`XAIAdapter` implements it, built on `@ai-sdk/xai` (`xai.responses("grok-4.6")`,
`xai.tools.xSearch()`). CopilotKit already depends on `ai` and `@ai-sdk/openai`, so this is
a sibling of an existing pattern, not a new one. Adapter lives at
`packages/runtime/src/service-adapters/xai/xai-adapter.ts`.

### Two-phase, deliberately

```
phase 1   grok-4.6 + xai.tools.xSearch()        → structured findings + citations
phase 2   grok-4.6 + CopilotKit frontend tools  → renders the dashboard
```

**Why two phases.** Whether xAI's Responses API permits server-side tools and client-side
function tools in one request is **unresolved**. xAI's own docs (`/developers/tools/overview`,
`/developers/tools/x-search`) are silent. The AI SDK docs state the opposite explicitly:
*"The Responses API only supports server-side tools. You cannot mix server-side tools with
client-side function tools in the same request."* The two-phase design does not depend on
mixing. If mixing turns out to work, phases collapse into one and it is a bonus.

### Frontend

Plain CopilotKit. Three `useFrontendTool` registrations, no more:

- `renderSentimentSplit`
- `renderArgumentMap`
- `renderReceipts`

Next.js app. `paint-in-loading` skill for the staged reveal (skeleton → wireframe →
rendered), `copilotkit-ui-theme` for the visual system.

### Why the adapter is load-bearing

`OpenAIAdapter` + `baseURL: "https://api.x.ai/v1"` works today — but lands on Chat
Completions, which xAI now designates legacy: no server-side tools, no citations, no
automatic caching. You get Grok 4.6 with the Grok removed. This is the docs angle and the
technical spine of the post.

## Deployment

**Video only.** No public deployment, no rate limiting, no caching layer, no exposed key.
Cost $0, ops $0, fastest ship. Trade-off accepted: there is no "I tried it and look what I
got" loop, so every screenshot on the timeline originates from us. The repo is the CTA, so
setup must be one command.

## Repo

Standalone `grok-demo` repo that vendors the adapter locally, so the code snippet in the
post is real regardless of PR merge state. The adapter also goes up as a PR to
`CopilotKit/CopilotKit`. Post links both.

## Risks

| Risk | Absorbed by |
|---|---|
| Tool mixing unsupported | Two-phase design assumes it is |
| Grok returns weak or boring analysis | Video-only; prompt iterated offline until the run is good |
| Adapter PR does not merge in time | Demo vendors it; post links both |
| Launch window closes | Target 24–36h, not 48 |
| Release snapshot stale (current through `v1.57.1`, 2026-05-13) | Adapter interface re-verified against `main` before implementation; done |

## Out of scope

- Public deployment, rate limiting, spend caps (video-only decision)
- Account-analyzer and thread-to-app demo flavors (same code path; possible follow-ups)
- X Article long-form companion (Eric owns the analysis lane this cycle)
- Model bakeoff UI with latency/cost counters (rejected: enters a comparison we do not need)
