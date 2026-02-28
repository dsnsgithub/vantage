import { NextRequest } from "next/server";
import { runAgent } from "@/lib/agent";
import type { ChatMessage } from "@/lib/types";

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    messages?: Array<Pick<ChatMessage, "role" | "content">>;
  };
  const messages = body.messages ?? [];

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();

      const sendEvent = (event: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };

      try {
        const result = await runAgent(messages, (status) => {
          sendEvent({ type: "status", status });
        });

        sendEvent({ type: "result", data: result });
      } catch (error) {
        console.error("[api/chat] Agent error:", error);
        sendEvent({
          type: "error",
          message: "Something went wrong. Please try again.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
