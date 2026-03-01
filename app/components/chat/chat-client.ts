"use client";

import type { AgentResponse, StreamingStatus } from "@/lib/types";

interface StreamCallbacks {
  onStatus: (status: StreamingStatus) => void;
  onResult: (data: AgentResponse) => void;
  onText: (content: string) => void;
  onError: (message: string) => void;
}

export async function streamChat(
  messages: Array<{ role: string; content: string }>,
  callbacks: StreamCallbacks,
  previousResponse?: AgentResponse | null,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messages, previousResponse }),
    });
  } catch (error) {
    console.error("[chat-client] Request failed:", error);
    callbacks.onError("Could not reach the assistant. Please try again.");
    return;
  }

  if (!response.ok || !response.body) {
    callbacks.onError("Failed to connect to the agent.");
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let receivedTerminalEvent = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n");
    buffer = chunks.pop() ?? "";

    for (const chunk of chunks) {
      const line = chunk.trim();
      if (!line.startsWith("data: ")) {
        continue;
      }

      try {
        const event = JSON.parse(line.slice(6)) as
          | { type: "status"; status: StreamingStatus }
          | { type: "result"; data: AgentResponse }
          | { type: "text"; content: string }
          | { type: "error"; message: string }
          | { type: "heartbeat" };

        switch (event.type) {
          case "status":
            callbacks.onStatus(event.status);
            break;
          case "result":
            receivedTerminalEvent = true;
            callbacks.onResult(event.data);
            break;
          case "text":
            receivedTerminalEvent = true;
            callbacks.onText(event.content);
            break;
          case "error":
            receivedTerminalEvent = true;
            callbacks.onError(event.message);
            break;
          case "heartbeat":
            break;
        }
      } catch {
        continue;
      }
    }
  }

  if (!receivedTerminalEvent) {
    callbacks.onError("The connection ended before results were ready.");
  }
}
