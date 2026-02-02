
import { GoogleGenAI, Type } from "@google/genai";
import { ItineraryResponse } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export async function generateItinerary(
  duration: number,
  interests: string[],
  budget: string
): Promise<ItineraryResponse> {
  const prompt = `Create a detailed ${duration}-day travel itinerary for Morocco focusing on ${interests.join(", ")} with a ${budget} budget. Include specific activities for each day, travel tips, and cultural advice.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          itinerary: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                day: { type: Type.NUMBER },
                location: { type: Type.STRING },
                activities: { type: Type.ARRAY, items: { type: Type.STRING } },
                tips: { type: Type.STRING },
              },
              required: ["day", "location", "activities", "tips"],
            },
          },
          culturalAdvice: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["title", "summary", "itinerary", "culturalAdvice"],
      },
    },
  });

  try {
    return JSON.parse(response.text.trim());
  } catch (error) {
    console.error("Failed to parse itinerary:", error);
    throw new Error("Could not generate a valid itinerary.");
  }
}

export async function askMoroccoAssistant(question: string, history: any[]) {
  const chat = ai.chats.create({
    model: 'gemini-3-flash-preview',
    config: {
      systemInstruction: 'You are an expert Morocco travel guide. You are helpful, knowledgeable about Moroccan culture, food, geography, and history. Answer questions concisely but warmly. If asked about news, use the googleSearch tool to provide current info.',
      tools: [{ googleSearch: {} }]
    }
  });

  const response = await chat.sendMessage({ message: question });
  return {
    text: response.text,
    sources: response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((chunk: any) => chunk.web).filter(Boolean) || []
  };
}
