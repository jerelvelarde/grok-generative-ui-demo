import { NextRequest, NextResponse } from "next/server";
import { searchXDiscourse } from "@/lib/x-search";

export const maxDuration = 300;

/**
 * Plain route behind the `searchX` FRONTEND tool.
 *
 * The search used to be a backend `ToolDefinition` on BuiltInAgent. Passing
 * backend tools alongside client-registered frontend tools stopped the frontend
 * tools from reaching the model — it reported them as "not available in my
 * current setup" and narrated instead of rendering. Every tool is a frontend
 * tool now; this endpoint is just where the search executes.
 */
export async function POST(req: NextRequest) {
  const { topic } = await req.json();
  if (!topic || typeof topic !== "string") {
    return NextResponse.json({ error: "topic required" }, { status: 400 });
  }
  try {
    return NextResponse.json(await searchXDiscourse(topic));
  } catch (err) {
    console.error("[x-search] failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "search failed" },
      { status: 500 },
    );
  }
}
