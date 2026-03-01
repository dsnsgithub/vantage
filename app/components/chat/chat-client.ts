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
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ messages, previousResponse }),
  });

  if (!response.ok || !response.body) {
    callbacks.onError("Failed to connect to the agent.");
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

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
          | { type: "error"; message: string };

        switch (event.type) {
          case "status":
            callbacks.onStatus(event.status);
            break;
          case "result":
            callbacks.onResult(event.data);
            break;
          case "text":
            callbacks.onText(event.content);
            break;
          case "error":
            callbacks.onError(event.message);
            break;
        }
      } catch {
        continue;
      }
    }
  }
}
