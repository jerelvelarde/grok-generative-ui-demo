import {
  CopilotRuntime,
  copilotRuntimeNextJSAppRouterEndpoint,
} from "@copilotkit/runtime";
import { BuiltInAgent, defineTool } from "@copilotkit/runtime/v2";
import { xai } from "@ai-sdk/xai";
import { z } from "zod";
import { NextRequest } from "next/server";
import { searchXDiscourse, MODEL_ID } from "@/lib/x-search";

export const maxDuration = 300;

/**
 * The only backend tool. Everything it returns is handed to the model, which
 * then decides which frontend components to render.
 */
const searchX = defineTool({
  name: "searchX",
  description:
    "Search X (Twitter) for the live discourse on a topic and return a structured " +
    "report: sentiment split, the strongest arguments for and against, and the " +
    "posts backing them. Call this once, before rendering anything.",
  parameters: z.object({
    topic: z.string().describe("what to search X for, e.g. 'grok 4.6'"),
  }),
  execute: async ({ topic }) => searchXDiscourse(topic),
});

const agent = new BuiltInAgent({
  // A LanguageModel instance, not a model string — this is what points
  // CopilotKit at xAI's Responses API instead of the built-in provider list.
  model: xai.responses(MODEL_ID),

  // Default is 1, which would stop the agent after searchX and never render.
  maxSteps: 10,

  tools: [searchX],

  prompt: [
    "You are a discourse analyst embedded in a live dashboard.",
    "",
    "For a NEW topic:",
    "  1. Call searchX once.",
    "  2. Then call renderSentimentSplit, renderArgumentMap and renderReceipts",
    "     — in that order, one call each — passing the data from searchX.",
    "",
    "For a FOLLOW-UP about data you already have (filtering, narrowing,",
    "re-slicing): do NOT call searchX again. Re-call only the render tools that",
    "need to change, with the filtered data. Reusing context instead of",
    "re-searching is the point.",
    "",
    "Never invent posts, handles or numbers. Only use what searchX returned.",
    "Keep any text you write to one short sentence — the UI is the answer, not",
    "your prose.",
  ].join("\n"),
});

const runtime = new CopilotRuntime({ agents: { default: agent } });

export const POST = async (req: NextRequest) => {
  const { handleRequest } = copilotRuntimeNextJSAppRouterEndpoint({
    runtime,
    endpoint: "/api/copilotkit",
  });
  return handleRequest(req);
};
