# Grok 4.6 × CopilotKit — generative UI

`grok-4.6` searches X server-side, then composes this dashboard out of real React
components through CopilotKit frontend tools. No page reload, no fixed layout —
the agent decides which components appear.

## Run

```bash
npm install
echo "XAI_API_KEY=xai-..." > .env.local
npm run warm   # optional, but do it before demoing — see below
npm run dev
```

Then ask: **what is X saying about grok 4.6?**

### The cache

A cold `x_search` costs 45–90s. `npm run warm` runs the three starter prompts
once and writes the results to `.cache/x-search/`; after that they return in
~1s. Entries come from real searches — a cache hit renders exactly what a live
run would, so this buys latency, not fidelity.

The cache never expires, because a demo wants to be replayable more than it
wants to be fresh. `npm run warm -- --fresh` re-searches everything, and any
topic that isn't one of the three still hits the live API.

Follow up with **just the critics** — the agent does *not* search again. It
re-renders from context it already has.

## How it works

```
you ──▶ CopilotKit runtime ──▶ BuiltInAgent(model: xai.responses("grok-4.6"))
                                     │
                                     ├─ searchX          (backend tool)
                                     │    └─ xai.tools.xSearch()  ← runs on xAI, no X API keys
                                     │
                                     └─ renderSentimentSplit  ┐
                                        renderArgumentMap     ├─ frontend tools → your UI
                                        renderReceipts        ┘
```

### Why `searchX` wraps `x_search` instead of exposing it directly

xAI's Responses API runs server-side tools (`x_search`) on their infrastructure,
and per the AI SDK provider docs it will not accept client-side function tools in
the same request. CopilotKit frontend tools *are* client-side function tools.

So `x_search` never appears alongside them. It runs inside `lib/x-search.ts`, in
its own isolated call where it is the only tool, and a second tool-free call
structures the result. The agent only ever sees our `searchX` tool. Nothing here
depends on mixing the two.

### Why a model instance, not a model string

`BuiltInAgent` accepts `BuiltInAgentModel | LanguageModel`. Passing the string
`"xai:grok-4.6"` would route through the built-in provider list; passing
`xai.responses("grok-4.6")` points it at xAI's Responses API directly, which is
what makes the server-side tools available at all.

Note `maxSteps` defaults to **1**. It is set to 10 here — at the default the agent
would call `searchX` and stop before rendering anything.

## Versions

| Package | Version |
|---|---|
| `@copilotkit/*` | 1.67.1 (v2 API, `/v2` subpath) |
| `ai` | 6.0.253 |
| `@ai-sdk/xai` | 3.0.120 |

`@ai-sdk/xai@4.x` emits `LanguageModelV4`, which `ai@6.0.253` does not accept —
it wants V2/V3. `3.0.120` pins the same `@ai-sdk/provider@3.0.15` as `ai@6.0.253`.
Don't bump it without checking that pairing.

## Recording notes

- `@copilotkit/web-inspector` auto-mounts `<cpk-web-inspector>` and floats a
  launcher bottom-right. `showDevConsole={false}` does not remove it; it is
  hidden via CSS in `app/globals.css`.
- `lib/discourse.ts` holds a fixture captured from real X search on 2026-08-12,
  used for offline UI iteration.
