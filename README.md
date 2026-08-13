# Grok 4.6 × CopilotKit — generative UI

`grok-4.6` searches X server-side, then composes a dashboard out of real React
components through CopilotKit frontend tools. There is no fixed layout: the
agent decides which components appear and what goes in them.

Every post it renders is a real post it found. Nothing on screen is authored by
hand.

[![grok-4.6 composing the dashboard](assets/demo-poster.png)](assets/demo.mp4)

**[▶ Watch the run](assets/demo.mp4)** — one question, five tool calls, real
posts.

## Run

```bash
npm install
cp .env.example .env.local     # then add your xAI key
npm run warm                   # optional; see "The cache"
npm run dev
```

Open http://localhost:3000 and ask **what is X saying about grok 4.6?**

You need an [xAI API key](https://console.x.ai) with access to `grok-4.6` and
the `x_search` server-side tool. No X/Twitter credentials are involved — the
search runs on xAI's infrastructure.

### The cache

A cold `x_search` costs 45–90s, which makes iterating painful. `npm run warm`
runs the three starter prompts once and writes the results to `.cache/x-search/`;
after that they return in about a second.

Entries come from real searches, so a cache hit renders exactly what a live run
would — it buys latency, not fidelity. The cache never expires, because a demo
wants to be replayable more than it wants to be fresh. `npm run warm -- --fresh`
re-searches everything, and any topic outside the warmed set still hits the live
API.

The cache keys on the topic **the agent extracts**, not on what you type:
`"what is X saying about grok 4.6?"` reaches `searchX` as `"grok 4.6"`. Lookup
folds case and punctuation and falls back to substring containment, so `Grok 4.6`
and `the AG-UI protocol` still hit.

## How it works

```
you ──▶ CopilotKit runtime ──▶ BuiltInAgent(model: xai.responses("grok-4.6"))
                                     │
                                     │   all five are FRONTEND tools
                                     ├─ searchX ──▶ POST /api/x-search
                                     │                └─ x_search  ← runs on xAI
                                     ├─ renderSummary          ┐
                                     ├─ renderSentimentSplit   │
                                     ├─ renderArgumentMap      ├─▶ your components
                                     └─ renderReceipts         ┘
```

### Every tool is a frontend tool — deliberately

An earlier version registered `searchX` as a backend `ToolDefinition` on
`BuiltInAgent` while the render tools came from `useFrontendTool`. Mixing the two
stopped the frontend tools from reaching the model at all: it reported them as
"not available in my current setup" and narrated fabricated results instead of
rendering.

All five are frontend tools now, so they reach the model through one path.
`searchX` is a thin client that POSTs to `/api/x-search`, which is where
`x_search` actually executes.

### Runs must go through `copilotkit.runAgent`

```ts
// wrong — runs without the tools registered by useFrontendTool
await agent.runAgent();

// right — attaches them
await copilotkit.runAgent({ agent });
```

The raw AG-UI method hands the model an empty toolset. Same symptom as above:
the agent says the tools are unavailable.

### Why `searchX` wraps `x_search` instead of exposing it directly

xAI's Responses API runs server-side tools on their infrastructure and will not
accept client-side function tools in the same request. CopilotKit frontend tools
*are* client-side function tools, so the two can never appear together.

`x_search` therefore runs inside `lib/x-search.ts`, isolated, as the only tool in
its request. The agent only ever sees our `searchX`.

### Why a model instance, not a model string

`BuiltInAgent` accepts `BuiltInAgentModel | LanguageModel`. The string
`"xai:grok-4.6"` routes through the built-in provider list; `xai.responses("grok-4.6")`
points at xAI's Responses API directly, which is what makes the server-side tools
available at all.

`maxSteps` defaults to **1**. It is set to 10 here — at the default the agent
calls `searchX` and stops before rendering anything.

### Composing the chat instead of embedding it

The UI uses the headless `CopilotChatView` and places its `scrollView` and
`input` slots into the page layout, so the composer is the page's own input when
centered and the rail's input when docked — one mounted component either way.

Two non-obvious props make that work:

- `welcomeScreen={false}` — with zero messages `CopilotChatView` returns its own
  welcome layout *before* it reads the `children` render prop, silently
  discarding your layout until the first message.
- `input={{ showDisclaimer: false }}` — an object slot merges over the bound
  props. Passing `disclaimer=""` does not work; the input falls back to the
  default label on an empty string.

## Versions

| Package | Version |
|---|---|
| `@copilotkit/*` | 1.67.1 (v2 API, `/v2` subpath) |
| `ai` | 6.0.253 |
| `@ai-sdk/xai` | 3.0.120 |
| `next` | 16.3.0 |

`@ai-sdk/xai@4.x` emits `LanguageModelV4`, which `ai@6.0.253` does not accept —
it wants V2/V3. `3.0.120` pins the same `@ai-sdk/provider@3.0.15` as `ai@6.0.253`.
Don't bump it without checking that pairing.

## Notes

- `lib/discourse.ts` holds a fixture captured from a real X search on
  2026-08-12, used for offline UI iteration. The live path does not read it.
- `@copilotkit/web-inspector` auto-mounts `<cpk-web-inspector>`;
  `showDevConsole={false}` does not remove it, so it is hidden via CSS in
  `app/globals.css`.
- Post avatars resolve per handle through `unavatar.io` and fall back to a
  tinted initial. They are derived from the handle, never from model output, so
  the demo cannot invent a face for a real account.

## Design notes

[How we built it](./docs/how-we-built-it.md) — why the canvas stays closed while
the agent works, and how the CopilotKit palette got used without the default
lavender theme.

## License

MIT — see [LICENSE](./LICENSE).
