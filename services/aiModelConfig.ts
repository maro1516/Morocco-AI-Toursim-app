export const AI_MODELS = {
  itinerary: "gemini-3-flash-preview",
  chat: "gemini-3-flash-preview",
  ocr: "gemini-3-flash-preview",
  image: "imagen-3.0-generate-002",
} as const;

export type AIUsageType = keyof typeof AI_MODELS;
