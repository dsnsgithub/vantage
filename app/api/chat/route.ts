import { NextRequest } from "next/server";
import { runAgent } from "@/lib/agent";
import type { AgentResponse, ChatMessage } from "@/lib/types";

const HEARTBEAT_INTERVAL_MS = 10_000;

function isMessageRole(value: unknown): value is ChatMessage["role"] {
  return value === "user" || value === "assistant";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidMessage(
  message: unknown,
): message is Pick<ChatMessage, "role" | "content"> {
  return (
    isRecord(message) &&
    isMessageRole(message.role) &&
    typeof message.content === "string"
  );
}

function isValidPreviousResponse(
  value: unknown,
): value is AgentResponse | null | undefined {
  if (value == null) {
    return true;
  }

  if (!isRecord(value)) {
    return false;
  }

  return (
    Array.isArray(value.ranked_properties) &&
    Array.isArray(value.preference_chips) &&
    Array.isArray(value.default_amenity_overlays) &&
    typeof value.reasoning === "string"
  );
}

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
      !messages.every(isValidMessage)
    ) {
      return Response.json(
        {
          error:
            "Invalid request body. Expected a non-empty messages array with role and content strings.",
        },
        { status: 400 },
      );
    }

    if (!isValidPreviousResponse(body.previousResponse)) {
      return Response.json(
        {
          error:
            "Invalid request body. previousResponse must match the AgentResponse shape.",
        },
        { status: 400 },
      );
    }

    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        let closed = false;
        let heartbeatId: ReturnType<typeof setInterval> | null = null;

        const cleanup = () => {
          if (heartbeatId) {
            clearInterval(heartbeatId);
            heartbeatId = null;
          }
          request.signal.removeEventListener("abort", handleAbort);
        };

        const closeStream = () => {
          if (closed) {
            return;
          }

          closed = true;
          cleanup();

          try {
            controller.close();
          } catch (error) {
            console.error("[api/chat] Failed to close SSE stream:", error);
          }
        };

        const sendEvent = (event: Record<string, unknown>) => {
          if (closed || request.signal.aborted) {
            return false;
          }

          try {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
            );
            return true;
          } catch (error) {
            console.error("[api/chat] Failed to write SSE event:", error);
            closeStream();
            return false;
          }
        };

        const handleAbort = () => {
          console.warn("[api/chat] Request aborted by client");
          closeStream();
        };

        request.signal.addEventListener("abort", handleAbort);
        heartbeatId = setInterval(() => {
          sendEvent({ type: "heartbeat" });
        }, HEARTBEAT_INTERVAL_MS);

        try {
          if (request.signal.aborted) {
            return;
          }

          const result = await runAgent(
            messages,
            (status) => {
              sendEvent({ type: "status", status });
            },
            body.previousResponse,
          );

          if (request.signal.aborted || closed) {
            return;
          }

          if (typeof result === "string") {
            sendEvent({ type: "text", content: result });
          } else {
            sendEvent({ type: "result", data: result });
          }
        } catch (error) {
          console.error("[api/chat] Agent error:", error);
          if (!request.signal.aborted) {
            sendEvent({
              type: "error",
              message: "Something went wrong. Please try again.",
            });
          }
        } finally {
          closeStream();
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
