import { google } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

export type ModelPreference = "auto" | "flash" | "pro";

export interface ModelConfig {
  id: "flash" | "pro";
  label: string;
  create: () => LanguageModel;
}

const MODELS: ModelConfig[] = [
  {
    id: "flash",
    label: "Gemini 2.5 Flash",
    create: () => google("gemini-2.5-flash"),
  },
  {
    id: "pro",
    label: "Gemini 2.5 Pro",
    create: () => google("gemini-2.5-pro"),
  },
];

export function getModelPreference(): ModelPreference {
  const preference = process.env.VANTAGE_MODEL_PREFERENCE?.toLowerCase();

  if (preference === "flash" || preference === "pro") {
    return preference;
  }

  return "auto";
}

export function getModelsForPreference(
  preference: ModelPreference,
): ModelConfig[] {
  switch (preference) {
    case "flash":
      return MODELS.filter((model) => model.id === "flash");
    case "pro":
      return MODELS.filter((model) => model.id === "pro");
    case "auto":
    default:
      return [...MODELS];
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message.toLowerCase();
  }

  return String(error).toLowerCase();
}

function isRateLimitError(error: unknown): boolean {
  const message = getErrorMessage(error);

  return (
    message.includes("429") ||
    message.includes("rate limit") ||
    message.includes("quota") ||
    message.includes("resource_exhausted")
  );
}

function isTimeoutError(error: unknown): boolean {
  if (error instanceof Error && error.name === "AbortError") {
    return true;
  }

  const message = getErrorMessage(error);
  return message.includes("timeout") || message.includes("timed out");
}

export function shouldFallback(error: unknown): boolean {
  return isRateLimitError(error) || isTimeoutError(error);
}
