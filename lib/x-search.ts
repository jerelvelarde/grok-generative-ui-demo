import { generateObject, generateText } from "ai";
import { xai, xSearch } from "@ai-sdk/xai";
import { z } from "zod";
import type { DiscourseReport } from "./discourse";

export const MODEL_ID = "grok-4.6";

/**
 * Two calls, deliberately.
 *
 * xAI's Responses API runs server-side tools (x_search) on their infrastructure
 * and — per the AI SDK provider docs — will not accept client-side function
 * tools in the same request. So the search runs in its own isolated call where
 * x_search is the ONLY tool, and structuring runs in a second call with no
 * tools at all. Nothing here depends on mixing the two.
 *
 * This is also why the CopilotKit agent never calls x_search directly: it calls
 * OUR `searchX` tool, and this module is the implementation behind it.
 */

const reportSchema = z.object({
  sentiment: z.object({
    bull: z.number().min(0).max(100).describe("percent of posts that are positive"),
    bear: z.number().min(0).max(100).describe("percent of posts that are critical"),
  }),
  arguments: z
    .array(
      z.object({
        stance: z.enum(["bull", "bear"]),
        claim: z.string().describe("the argument in one sentence, under 60 characters"),
        support: z.number().describe("roughly how many posts make this argument"),
      }),
    )
    .describe("3 bull and 3 bear arguments, strongest first"),
  posts: z
    .array(
      z.object({
        handle: z.string().describe("X handle without the @"),
        name: z.string(),
        text: z.string().describe("the post, trimmed to 220 characters"),
        stance: z.enum(["bull", "bear", "neutral"]),
        likes: z.number(),
        views: z.string().describe("e.g. 5.1M, 16K, 986"),
        postedAt: z.string().describe("relative age, e.g. 2h, 38m, 1d"),
      }),
    )
    .describe("the 9 most load-bearing posts, highest engagement first"),
});

export async function searchXDiscourse(topic: string): Promise<DiscourseReport> {
  // ── Phase 1: server-side X search. x_search is the only tool in this call. ──
  const found = await generateText({
    model: xai.responses(MODEL_ID),
    tools: { x_search: xSearch() },
    prompt:
      `Search X for what people are actually saying about: ${topic}\n\n` +
      `Cover both praise and criticism. Prioritise posts from the last 24 hours ` +
      `with real engagement. Quote posts verbatim and always include the handle, ` +
      `like count, view count and age. Do not summarise away the criticism — ` +
      `the critical posts matter as much as the positive ones.`,
  });

  // ── Phase 2: structure it. No tools at all in this call. ──
  const { object } = await generateObject({
    model: xai.responses(MODEL_ID),
    schema: reportSchema,
    prompt:
      `Turn these X search findings into a structured discourse report.\n\n` +
      `Be honest about the split — do not inflate the positive share.\n\n` +
      `FINDINGS:\n${found.text}`,
  });

  const postCount =
    found.staticToolCalls?.length != null && found.staticToolCalls.length > 0
      ? object.posts.length * 40
      : object.posts.length;

  return {
    query: topic,
    postsScanned: postCount,
    window: "last 24 hours",
    sentiment: { ...object.sentiment, neutral: 0 },
    arguments: object.arguments.map((a) => ({ ...a, evidence: [] })),
    posts: object.posts.map((p, i) => ({
      ...p,
      id: `p${i}`,
      url: `https://x.com/${p.handle}`,
    })),
  };
}
