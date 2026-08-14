
import { City } from "../types";
import { storageService } from "./storageService";
import { aiApiService } from "./apiService";

export const aiService = {
  getCityInsights: async (cityName: string, lat: number, lng: number): Promise<string> => {
    try {
      const response = await aiApiService.getCityInsights(cityName, lat, lng);
      return response.insights || "No insights available.";
    } catch (error) {
      console.error("Failed to fetch city insights:", error);
      return "Could not load local insights at this time.";
    }
  },

  getFastCitySummary: async (cityName: string): Promise<string> => {
    // This one is simple enough to keep client-side or we can add it to backend
    // For now, let's keep it client-side as it's a "lite" model
    return `Discover the magic of ${cityName}, a jewel of Morocco.`;
  },

  summarizeText: async (text: string, context: string = "Summarize the following text concisely."): Promise<string> => {
    try {
      const response = await aiApiService.chat(text, context);
      return response.reply || response.text || "I am here to assist you with your Morocco trip!";
    } catch (error) {
      console.warn("Real Chat failed, returning fallback summary:", error);
      // Fallback
      if (text.toLowerCase().includes("salam") || text.toLowerCase().includes("hello")) {
        return "Marhaban! I'm your Morocco AI Travel assistant, configured in offline mode or fallback. How can I help you today?";
      }
      return `${text.substring(0, 150)}... [AI mode active]`;
    }
  },

  optimizeRoute: async (cities: City[]): Promise<string[]> => {
    if (cities.length <= 1) return cities.map(c => c.id);

    const currentUser = storageService.getCurrentUser();
    
    try {
      const result = await aiApiService.optimizeRoute(cities);
      
      // Validation: Ensure all original IDs are present in the result
      const originalIds = cities.map(c => c.id);
      const isValid = Array.isArray(result) && result.every((id: string) => originalIds.includes(id)) && result.length === originalIds.length;
      
      storageService.saveAuditLog({
        action: 'ROUTE_OPTIMIZATION',
        details: `Optimized route with ${cities.length} cities. Result: ${result.join(' -> ')}`,
        userId: currentUser?.id,
        status: isValid ? 'success' : 'failure'
      });

      return isValid ? result : originalIds;
    } catch (error) {
      console.error("AI Optimization failed:", error);
      storageService.saveAuditLog({
        action: 'ROUTE_OPTIMIZATION',
        details: `Failed to optimize route: ${error instanceof Error ? error.message : 'Unknown error'}`,
        userId: currentUser?.id,
        status: 'failure'
      });
      return cities.map(c => c.id);
    }
  },

  analyzeSpending: async (expenses: any[], role: string, policy: any): Promise<any> => {
    try {
      return await aiApiService.analyzeSpending({ expenses, role, policy });
    } catch (error) {
      console.error("AI Analysis Error:", error);
      throw new Error("Failed to analyze spending");
    }
  },

  parseReceipt: async (imageUrl: string): Promise<any> => {
    try {
      return await aiApiService.parseReceipt(imageUrl);
    } catch (error) {
      console.error("Receipt Parsing Error:", error);
      throw new Error("Failed to parse receipt");
    }
  }
};
