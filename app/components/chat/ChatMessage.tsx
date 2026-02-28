"use client";

import type { ChatMessage as ChatMessageType } from "@/lib/types";

export interface ChatMessageProps {
  message: ChatMessageType;
}

export function ChatMessage({ message }: ChatMessageProps) {
  void message;

  return <div data-component="ChatMessage" />;
}
