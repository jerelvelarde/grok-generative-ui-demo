# How we built it

Two decisions did most of the work in this demo, and neither is about the model.

The first is **when** the generative surface appears. The second is taking
CopilotKit's brand assets without taking CopilotKit's default UI theme.

---

## 1. Chat first. The panel opens only when there's something to put in it.

### The version that looked broken

The obvious build is: user asks a question → open the canvas → show skeletons →
fill them in as tool calls land. Standard progressive disclosure. We built that
first.

It looked broken.

The search (`x_search` on xAI's side) takes **45–90 seconds cold**. So the
sequence was: you type a question, the layout immediately splits, and then four
empty outlined boxes sit on screen for a full minute. No motion, no text, nothing
resolving. Every tester read it the same way — not "it's working," but "it's
stuck." Skeletons imply *imminent*. Hold one for sixty seconds and it stops
reading as anticipation and starts reading as a layout that failed to load.

### Three states, and the middle one is the point

We split the run into three states and made the canvas wait:

| State | Layout | Canvas |
|---|---|---|
| **idle** | Hero, composer, suggestion pills, centered | closed |
| **searching** | Hero collapses; the transcript takes its place, still centered | **still closed** |
| **docked** | Canvas opens, chat moves to the right rail | open, painting in |

The middle state is the fix. During the search there *is* something honest to
show — the agent's reasoning and the live `X Search · x_search` chip — so we show
that instead of empty furniture. The transcript slides up into the space the hero
just vacated. Nothing on screen is a placeholder for something that doesn't exist
yet.

The canvas opens on the **first real panel**, not on the request:

```ts
const docked    = panels.order.length > 0;   // a render tool actually landed
const searching = panels.pending && !docked; // run in flight, nothing to show yet
const busy      = searching || docked;
```

All three are **derived, not stored**. An earlier version kept `docked` in
`useState` and set it from four different places — the suggestion pills, the
composer submit handler, a `useEffect` watching the store, and the search
handler. They disagreed constantly: the chat would dock left, then jump right
when the first panel arrived. Deriving from one source of truth deleted that
whole class of bug.

The paint-in animation still happens — it just happens per panel, as each render
tool resolves, over ~200ms each. That's the right duration for a skeleton. Sixty
seconds is not.

### One chat, two boxes

The chat never unmounts across those states. It's the same mounted component; only
the box around it animates from centered-680px to a 336px rail.

That required dropping `<CopilotChat>` for the headless `<CopilotChatView>` and
placing its slots into our own layout:

```tsx
<CopilotChatView messages={agent.messages} isRunning={agent.isRunning} …>
  {({ scrollView, input }) => (
    <main>
      <section>{docked ? canvas(panels.order) : null}</section>
      <aside>
        <Hero collapsed={busy} />
        {scrollView}
        {input}
      </aside>
    </main>
  )}
</CopilotChatView>
```

The composer is the page's own input when centered and the rail's input when
docked, because it is literally the same element.

**Two non-obvious props make this work:**

- `welcomeScreen={false}` — with zero messages, `CopilotChatView` returns its own
  welcome layout **before** it reads the `children` render prop. Our entire
  composed layout was being silently discarded until the first message. This cost
  an hour; the symptom is a bare "How can I help you today?" where your design
  should be.
- `input={{ showDisclaimer: false }}` — an object slot merges over the bound
  props. Passing `disclaimer=""` does **not** work; the input falls back to its
  default label on an empty string.

---

## 2. CopilotKit's assets, not CopilotKit's theme

CopilotKit has a real design system: lavender-gray `#dedee9` background,
translucent white glass panels with `2px solid #ffffff` borders, six soft blur
circles behind the content, Plus Jakarta Sans. It's good, and it's *everywhere* —
which is exactly the problem. Every CopilotKit demo looks like every other
CopilotKit demo, and a viewer scrolling X can't tell them apart.

So we split brand into two questions and answered them differently:

**What must stay ours?** The logo and the color identity. We use the real
`copilotkit-logo-dark.svg` asset — never a traced or approximated mark — and the
verified brand palette:

```css
--ink:    #010507;  /* grey/1000  — an approved dark brand context */
--mint:   #85ecce;  /* mint/400   */
--lilac:  #bec2ff;  /* lilac/400  */
--orange: #ffac4d;  /* orange/400 */
--red:    #fa5f67;  /* Red/400    */
```

Every accent on screen is a verified token. Nothing was eyeballed.

**What should serve the content instead?** The surface. This demo lives on X, in
a dark timeline, showing X posts. A light lavender glass card would fight all
three. So the surface went to `#010507` — which matters: that's not us inventing
a dark mode, it's the documented approved dark brand context, with a reversed
wordmark and colored symbol.

The interesting move is what happened to **lavender specifically**. In the default
theme it's the *surface* — the thing you see most. Here it's demoted to a single
semantic job:

```css
--agent: var(--lilac);   /* the agent's own voice */
```

Lilac marks the run log dots and the `grok-4.6 · read` marker — the places where
the *agent* is speaking, as opposed to the data. It appears on maybe 2% of the
pixels. Mint and red carry the actual information (bull/bear, positive/critical),
because they're semantically load-bearing and lavender isn't.

That's the general principle: **when a brand color is overused, don't drop it —
give it a job.** A color that means something is more on-brand than a color that's
merely present.

The panel recipe is a dark analog of the same glass idea rather than a copy of it:

```css
--panel:    rgba(255, 255, 255, 0.028);
--line:     rgba(255, 255, 255, 0.075);
```

These are implementation defaults, not verified tokens, and they're labeled as
such in the stylesheet so nobody later mistakes them for brand values.

### Where we borrowed X instead

The post cards deliberately read as X: 40px avatar, name → handle → age on one
line, 15/20 body, four-action footer. We match the *layout* people recognize
without reproducing another company's marks — the action icons are drawn as plain
geometry (speech bubble, recycle arrows, heart, bars), not traced from X's glyph
set.

Two rules keep it honest:

- **Avatars are derived from the handle**, never from model output, so the demo
  structurally cannot invent a face for a real account.
- **Link cards only claim the domain**, parsed from the post text, because a link
  preview is a claim about where a post points and inventing one would be
  inventing a citation.

---

## 3. The smaller thing that mattered most

The chat rail started scattered: a copy button floating after every message, three
separate narration lines ("I'll pull the live discourse…", "Rendering the
dashboard…", "Dashboard is live"), and tool calls as loose bullets.

Three fixes, all small:

- **Hide the per-message toolbars.** Nobody copies an agent's reply in a demo, and
  the stray icons were the main source of visual noise.
- **Connect the run log.** Each tool chip draws its own left border with the status
  dot sitting *on* the line. Consecutive chips butt together, so the borders form
  one continuous rail instead of a scatter of bullets.
- **Make the agent shut up.** The system prompt now forbids speaking before or
  between tool calls — the chips already communicate progress — and allows exactly
  one short sentence after the last render tool.

Result: question → thinking → five connected chips → *"X is treating Grok 4.6 as a
cheap frontier win, with the main split on reliability."*

One sentence, because the dashboard **is** the answer. Narrating it in prose would
mean rendering it twice.

---

## What we'd tell someone building the same thing

1. **Time your loading state against your real latency.** A skeleton is a promise
   about *when*. If the wait is a minute, a skeleton is a lie — show real progress
   instead.
2. **Derive layout state; don't store it.** Four call sites setting one boolean
   will disagree with each other.
3. **Take the palette, question the theme.** Brand assets are identity. A default
   theme is a starting point, and on a surface where everyone ships the same
   default, it's a liability.
4. **Give an overused color a job.** Demotion beats deletion.
