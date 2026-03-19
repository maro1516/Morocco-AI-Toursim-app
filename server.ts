import express from "express";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // AI Spending Analysis Endpoint
  app.post("/api/ai/analyze-spending", async (req, res) => {
    try {
      const { expenses, role, policy } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY is not configured" });
      }

      const genAI = new GoogleGenAI({ apiKey });
      const model = "gemini-3.1-pro-preview";

      let prompt = "";
      if (role === 'finance_manager') {
        prompt = `As a Finance Manager, analyze these business expenses for a travel company in Morocco. 
        Expenses: ${JSON.stringify(expenses)}
        Policy: ${JSON.stringify(policy)}
        Provide:
        1. Global spending summary.
        2. Potential fraud or policy violations.
        3. Optimization suggestions (e.g., better hotel rates, tax recovery).
        4. Tax summary (VAT estimation for Morocco).
        Return JSON format.`;
      } else if (role === 'travel_manager') {
        prompt = `As a Travel Manager, review these team expenses for compliance.
        Expenses: ${JSON.stringify(expenses)}
        Policy: ${JSON.stringify(policy)}
        Provide:
        1. Compliance score for each expense.
        2. Reasons for rejection if any.
        3. Suggestions for future bookings.
        Return JSON format.`;
      } else {
        prompt = `Analyze my personal travel expenses in Morocco.
        Expenses: ${JSON.stringify(expenses)}
        Provide:
        1. Spending breakdown by category.
        2. Tips to save money on this trip.
        3. Comparison with typical Morocco travel budgets.
        Return JSON format.`;
      }

      const response = await genAI.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });

      res.json(JSON.parse(response.text));
    } catch (error) {
      console.error("AI Analysis Error:", error);
      res.status(500).json({ error: "Failed to analyze spending" });
    }
  });

  // Receipt Parsing Endpoint (Mocking OCR + AI)
  app.post("/api/ai/parse-receipt", async (req, res) => {
    try {
      const { imageUrl } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY is not configured" });
      }

      const genAI = new GoogleGenAI({ apiKey });
      const model = "gemini-2.5-flash-image";

      const prompt = "Extract the following from this receipt: Merchant Name, Date, Total Amount, Currency, Tax Amount, and Category. Return JSON.";
      
      // In a real scenario, we'd fetch the image and send it as inlineData
      // For now, we'll simulate the AI response or use a text-based prompt if URL is provided
      const response = await genAI.models.generateContent({
        model,
        contents: {
          parts: [
            { text: prompt },
            { text: `Receipt Image URL: ${imageUrl}` } // Ideally this would be the actual image data
          ]
        },
        config: {
          responseMimeType: "application/json"
        }
      });

      res.json(JSON.parse(response.text));
    } catch (error) {
      console.error("Receipt Parsing Error:", error);
      res.status(500).json({ error: "Failed to parse receipt" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*all", (req, res) => {
      res.sendFile("dist/index.html", { root: "." });
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
