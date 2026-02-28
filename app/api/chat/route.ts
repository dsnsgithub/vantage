import { createAgentStream } from "@/lib/agent";
import type { StreamingStatus } from "@/lib/types";

export const maxDuration = 60;

interface ChatRequestBody {
  messages: { role: "user" | "assistant"; content: string }[];
}

function detectStatus(toolName: string): StreamingStatus | null {
  const statusMap: Record<string, StreamingStatus> = {
    search_properties: "searching_properties",
    analyze_streetscape: "analyzing_streetscapes",
    get_crime_stats: "checking_crime",
    get_climate_risk: "checking_flood_zones",
    get_amenities: "finding_amenities",
    get_valuation: "comparing_valuations",
  };
  return statusMap[toolName] ?? null;
}

export async function POST(req: Request) {
  const body: ChatRequestBody = await req.json();
  const { messages } = body;

  if (!messages || messages.length === 0) {
    return new Response(JSON.stringify({ error: "No messages provided" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const result = createAgentStream(messages);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emittedStatuses = new Set<string>();

      try {
        for await (const part of result.fullStream) {
          if (part.type === "tool-call") {
            const status = detectStatus(part.toolName);
            if (status && !emittedStatuses.has(status)) {
              emittedStatuses.add(status);
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ type: "status", status })}\n\n`
                )
              );
            }
          }

          if (part.type === "text-delta") {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: "text", content: part.text })}\n\n`
              )
            );
          }
        }

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`)
        );
      } catch (error) {
        console.error("[api/chat] Stream error:", error);
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "error", message: "An error occurred while processing your request." })}\n\n`
          )
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
