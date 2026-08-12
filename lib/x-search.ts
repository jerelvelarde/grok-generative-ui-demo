import { generateText } from "ai";
import { xai, xSearch } from "@ai-sdk/xai";
import type { DiscourseReport } from "./discourse";

export const MODEL_ID = "grok-4.6";

/**
 * ONE call, deliberately.
 *
 * xAI's Responses API runs server-side tools (x_search) on their infrastructure
 * and will not accept client-side function tools in the same request. So x_search
 * runs here, isolated, as the only tool — never alongside CopilotKit's frontend
 * tools. The agent calls OUR `searchX`; this is the implementation behind it.
 *
 * An earlier version did search -> generateObject to structure the result. That
 * cost 4.6 minutes end to end. Asking for JSON inline halves the round trips and
 * drops reasoning effort to low, which is the difference between a demo and a
 * timeout.
 */

interface RawReport {
  sentiment: { bull: number; bear: number };
  arguments: { stance: "bull" | "bear"; claim: string; support: number }[];
  posts: {
    handle: string;
    name: string;
    text: string;
    stance: "bull" | "bear" | "neutral";
    likes: number;
    views: string;
    postedAt: string;
  }[];
}

const SHAPE = `{
  "sentiment": { "bull": <int 0-100>, "bear": <int 0-100> },
  "arguments": [ { "stance": "bull"|"bear", "claim": "<max 60 chars>", "support": <int> } ],
  "posts": [ { "handle": "<no @>", "name": "<display name>", "text": "<verbatim, max 220 chars>",
               "stance": "bull"|"bear"|"neutral", "likes": <int>, "views": "<e.g. 5.1M>",
               "postedAt": "<e.g. 2h>" } ]
}`;

function extractJson(text: string): RawReport {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return JSON.parse(candidate) as RawReport;
}

export async function searchXDiscourse(topic: string): Promise<DiscourseReport> {
  const result = await generateText({
    model: xai.responses(MODEL_ID),
    tools: { x_search: xSearch() },
    providerOptions: { xai: { reasoningEffort: "low" } },
    prompt:
      `Search X for what people are actually saying about: ${topic}\n\n` +
      `Cover praise AND criticism. Prefer the last 24 hours and posts with real ` +
      `engagement.\n\n` +
      `Then reply with ONLY a JSON object in exactly this shape — no prose, no ` +
      `commentary before or after:\n\n${SHAPE}\n\n` +
      `Rules:\n` +
      `- 3 bull arguments and 3 bear arguments, strongest first.\n` +
      `- Exactly the 9 highest-engagement posts you actually found.\n` +
      `- Every handle, quote and number must come from a real post in the search ` +
      `results. Never invent a handle or a post. If you found fewer than 9 real ` +
      `posts, return fewer.\n` +
      `- bull + bear must sum to 100.`,
  });

  const raw = extractJson(result.text);

  return {
    query: topic,
    postsScanned: raw.posts.length,
    window: "last 24 hours",
    sentiment: { ...raw.sentiment, neutral: 0 },
    arguments: raw.arguments.map((a) => ({ ...a, evidence: [] })),
    posts: raw.posts.map((p, i) => ({
      ...p,
      id: `p${i}`,
      url: `https://x.com/${p.handle}`,
    })),
  };
}
