import express from "express";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import http from "http";
import { WebSocketServer } from "ws";
import path from "path";

dotenv.config();

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server });
  const PORT = process.env.PORT || 3000;

  app.use(express.json());

  // WebSocket logic
  wss.on('connection', (ws) => {
    console.log('Client connected to WebSocket');
    ws.send(JSON.stringify({ 
      type: 'NOTIFICATION', 
      payload: { 
        id: Date.now().toString(),
        title: 'Welcome!', 
        message: 'You are now connected to real-time updates.',
        type: 'info',
        timestamp: new Date().toISOString()
      } 
    }));
  });

  const broadcast = (data: any) => {
    wss.clients.forEach(client => {
      if (client.readyState === 1) {
        client.send(JSON.stringify(data));
      }
    });
  };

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

  // In-memory store for mock data
  const store = {
    expenses: [] as any[],
    cards: [] as any[],
    bookings: [] as any[],
    stalls: [
      { id: '1', name: 'Al-Attarine Spices', owner: 'Ahmed', category: 'Spices', description: 'Authentic Moroccan spices from the heart of the medina.', image: 'https://picsum.photos/seed/spices/400/300', products: [], rating: 4.8, location: 'Fes Medina' },
      { id: '2', name: 'Berber Carpets', owner: 'Fatima', category: 'Crafts', description: 'Hand-woven carpets with traditional Berber patterns.', image: 'https://picsum.photos/seed/carpets/400/300', products: [], rating: 4.9, location: 'Marrakech Souk' }
    ] as any[],
    itineraries: [] as any[],
    auditLogs: [] as any[],
    policies: [
      { id: '1', companyId: 'default', maxHotelPricePerNight: 200, maxFlightPrice: 800, allowedCategories: ['Hotel', 'Flight', 'Meal', 'Transport'] }
    ] as any[]
  };

  // Auth Endpoints
  app.post(["/api/auth/login", "/api/auth/login/"], (req, res) => {
    const { username, password } = req.body;
    res.json({
      token: "mock-token-" + Date.now(),
      user: {
        id: "1",
        username: username || "admin",
        email: username || "admin@moroccoaitour.com",
        role: "admin",
        avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=admin",
        favorites: []
      }
    });
  });

  app.post(["/api/auth/register", "/api/auth/register/"], (req, res) => {
    const { username, email, name, role } = req.body;
    res.json({
      token: "mock-token-" + Date.now(),
      user: {
        id: "user-" + Date.now(),
        username: username || "user",
        email: email || "user@moroccoaitour.com",
        name: name || "New User",
        role: role || "user",
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`,
        favorites: []
      }
    });
  });

  // Expenses
  app.get(["/api/expenses", "/api/expenses/"], (req, res) => res.json(store.expenses));
  app.post(["/api/expenses", "/api/expenses/"], (req, res) => {
    const expense = { ...req.body, id: "exp-" + Date.now() };
    store.expenses.push(expense);
    res.json(expense);
  });
  app.put(["/api/expenses/:id", "/api/expenses/:id/"], (req, res) => {
    const index = store.expenses.findIndex(e => e.id === req.params.id);
    if (index !== -1) {
      store.expenses[index] = { ...store.expenses[index], ...req.body };
      res.json(store.expenses[index]);
    } else {
      res.status(404).json({ error: "Expense not found" });
    }
  });

  // Cards
  app.get(["/api/cards", "/api/cards/"], (req, res) => res.json(store.cards));
  app.post(["/api/cards", "/api/cards/"], (req, res) => {
    const card = { ...req.body, id: "card-" + Date.now() };
    store.cards.push(card);
    res.json(card);
  });

  // Stalls
  app.get(["/api/stalls", "/api/stalls/"], (req, res) => res.json(store.stalls));

  // Bookings
  app.get(["/api/bookings", "/api/bookings/"], (req, res) => res.json(store.bookings));
  app.post(["/api/bookings", "/api/bookings/"], (req, res) => {
    const booking = { ...req.body, id: "book-" + Date.now(), status: 'pending' };
    store.bookings.push(booking);
    res.json(booking);
  });

  // Policies
  app.get(["/api/policies", "/api/policies/"], (req, res) => res.json(store.policies));

  // Itineraries
  app.get(["/api/itineraries", "/api/itineraries/"], (req, res) => res.json(store.itineraries));
  app.post(["/api/itineraries", "/api/itineraries/"], (req, res) => {
    const itinerary = { ...req.body, id: "it-" + Date.now(), createdAt: new Date().toISOString() };
    store.itineraries.push(itinerary);
    res.json(itinerary);
  });

  // Audit Logs
  app.get(["/api/audit-logs", "/api/audit-logs/"], (req, res) => res.json(store.auditLogs));
  app.post(["/api/audit-logs", "/api/audit-logs/"], (req, res) => {
    const log = { ...req.body, id: "log-" + Date.now(), timestamp: new Date().toISOString() };
    store.auditLogs.push(log);
    
    // Broadcast notification for certain actions
    if (log.action === 'ITINERARY_SAVED') {
      broadcast({
        type: 'NOTIFICATION',
        payload: {
          id: 'notif-' + Date.now(),
          title: 'Itinerary Saved',
          message: log.details,
          type: 'success',
          timestamp: log.timestamp
        }
      });
    }

    res.json(log);
  });

  // Manual Notification Trigger (for testing)
  app.post("/api/notifications/trigger", (req, res) => {
    const { title, message, type } = req.body;
    broadcast({
      type: 'NOTIFICATION',
      payload: {
        id: 'notif-' + Date.now(),
        title: title || 'System Update',
        message: message || 'A new update is available.',
        type: type || 'info',
        timestamp: new Date().toISOString()
      }
    });
    res.json({ status: 'sent' });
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

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
