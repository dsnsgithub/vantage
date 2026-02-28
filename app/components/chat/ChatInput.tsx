"use client";

export interface ChatInputProps {
  onSubmit?: (message: string) => void;
  disabled?: boolean;
}

export function ChatInput({ onSubmit, disabled }: ChatInputProps) {
  void onSubmit;
  void disabled;

  return <div data-component="ChatInput" />;
}
