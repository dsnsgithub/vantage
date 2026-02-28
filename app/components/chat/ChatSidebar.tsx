"use client";

import type { AgentResponse, ChatMessage } from "@/lib/types";

export interface ChatSidebarProps {
  messages?: ChatMessage[];
  agentResponse?: AgentResponse | null;
  onSendMessage?: (message: string) => void;
  isLoading?: boolean;
}

export function ChatSidebar({
  messages,
  agentResponse,
  onSendMessage,
  isLoading,
}: ChatSidebarProps) {
  void messages;
  void agentResponse;
  void onSendMessage;
  void isLoading;

  return <div data-component="ChatSidebar" />;
}
