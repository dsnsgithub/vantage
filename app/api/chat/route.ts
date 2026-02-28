import { createAgentStream } from "@/lib/agent";
import type { StreamingStatus } from "@/lib/types";
import { getCached, setCache } from "@/lib/cache";

export const maxDuration = 120;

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

  const lastUserMsg = messages.filter((m) => m.role === "user").pop()?.content ?? "";
  const cacheKey = `chat:${lastUserMsg.toLowerCase().trim()}`;
  const cachedEvents = getCached<string[]>(cacheKey);

  if (cachedEvents) {
    console.log("[api/chat] Cache HIT for:", lastUserMsg.slice(0, 60));
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        for (const event of cachedEvents) {
          controller.enqueue(encoder.encode(event));
        }
        controller.close();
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

  console.log("[api/chat] Cache MISS — calling LLM for:", lastUserMsg.slice(0, 60));
  const startTime = Date.now();
  const result = createAgentStream(messages);

  const encoder = new TextEncoder();
  const recordedEvents: string[] = [];
  const stream = new ReadableStream({
    async start(controller) {
      const emittedStatuses = new Set<string>();
      let closed = false;
      let sentGenerating = false;

      function send(data: string) {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(data));
          recordedEvents.push(data);
        } catch {
          closed = true;
        }
      }

      function close() {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }

      try {
        for await (const part of result.fullStream) {
          if (closed) break;

          if (part.type === "tool-call") {
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
            console.log(`[api/chat] +${elapsed}s tool-call: ${part.toolName}(${JSON.stringify(part.args ?? {}).slice(0, 100)})`);
            const status = detectStatus(part.toolName);
            if (status && !emittedStatuses.has(status)) {
              emittedStatuses.add(status);
              send(`data: ${JSON.stringify({ type: "status", status })}\n\n`);
            }
          }

          if (part.type === "tool-result") {
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
            const name = "toolName" in part ? part.toolName : "unknown";
            const resultLen = JSON.stringify(part.result ?? "").length;
            console.log(`[api/chat] +${elapsed}s tool-result: ${name} (${resultLen} chars)`);
          }

          if (part.type === "text-delta") {
            if (!sentGenerating) {
              sentGenerating = true;
              const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
              console.log(`[api/chat] +${elapsed}s generating response text...`);
              send(`data: ${JSON.stringify({ type: "status", status: "generating_response" as StreamingStatus })}\n\n`);
            }
            send(
              `data: ${JSON.stringify({ type: "text", content: part.text })}\n\n`
            );
          }

          if (part.type === "step-finish") {
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
            console.log(`[api/chat] +${elapsed}s step finished`);
          }
        }

        const totalElapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`[api/chat] Done in ${totalElapsed}s`);
        send(`data: ${JSON.stringify({ type: "done" })}\n\n`);
        setCache(cacheKey, recordedEvents);
      } catch (error) {
        console.error("[api/chat] Stream error:", error);
        send(
          `data: ${JSON.stringify({ type: "error", message: "An error occurred while processing your request." })}\n\n`
        );
      } finally {
        close();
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
