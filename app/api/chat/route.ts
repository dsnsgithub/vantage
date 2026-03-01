import { NextRequest } from "next/server";
import { runAgent } from "@/lib/agent";
import type { AgentResponse, ChatMessage } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      messages?: Array<Pick<ChatMessage, "role" | "content">>;
      previousResponse?: AgentResponse | null;
    };
    const messages = body.messages;

    if (
      !Array.isArray(messages) ||
      messages.length === 0 ||
      !messages.every(
        (message) =>
          typeof message?.role === "string" &&
          typeof message?.content === "string",
      )
    ) {
      return Response.json(
        {
          error:
            "Invalid request body. Expected a non-empty messages array with role and content strings.",
        },
        { status: 400 },
      );
    }

    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        const sendEvent = (event: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        };

        try {
          const result = await runAgent(messages, (status) => {
            sendEvent({ type: "status", status });
          }, body.previousResponse);

          if (typeof result === "string") {
            sendEvent({ type: "text", content: result });
          } else {
            sendEvent({ type: "result", data: result });
          }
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
  } catch (error) {
    console.error("[api/chat] Request parsing error:", error);
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
}
