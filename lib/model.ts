import { google } from "@ai-sdk/google";

export type ModelPreference = "auto" | "flash" | "pro";

export interface ModelConfig {
  id: "flash" | "pro";
  label: string;
  timeoutMs: number;
  create: () => ReturnType<typeof google>;
}

const MODELS: ModelConfig[] = [
  {
    id: "flash",
    label: "Gemini 2.5 Flash",
    timeoutMs: 20_000,
    create: () => google("gemini-2.5-flash"),
  },
  {
    id: "pro",
    label: "Gemini 2.5 Pro",
    timeoutMs: 35_000,
    create: () => google("gemini-2.5-pro"),
  },
];

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message.toLowerCase();
  }

  return String(error).toLowerCase();
}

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

export function shouldFallback(error: unknown): boolean {
  const message = getErrorMessage(error);

  return (
    message.includes("429") ||
    message.includes("rate limit") ||
    message.includes("quota") ||
    message.includes("resource_exhausted") ||
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("abort") ||
    message.includes("overloaded") ||
    message.includes("unavailable")
  );
}

export async function withTimeout<T>(
  run: () => Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  try {
    return await Promise.race([
      run(),
      new Promise<T>((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(new Error(`[agent] ${label} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}
