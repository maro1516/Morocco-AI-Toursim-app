import express from "express";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import http from "http";
import { WebSocketServer } from "ws";
import path from "path";
import accessPolicy from "./iac/access/policy.json";

const MOCK_AUTH_ROLE: string = accessPolicy.defaults.self_register_role;

dotenv.config();

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server });
  const PORT = 3000;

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

  // AI General Chat / Travel Assistant Endpoint
  app.post(["/api/ai/chat", "/api/ai/chat/"], async (req, res) => {
    try {
      const { prompt, context } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (apiKey) {
        try {
          const genAI = new GoogleGenAI({ apiKey });
          const chatPrompt = `${context ? `Context: ${context}\n\n` : ''}User Prompt: ${prompt}\n\nPlease respond in a friendly, exceptionally helpful manner as a professional Moroccan travel and logistics partner. Keep your answers reasonably concise, clear, and focused on Morocco travel tips (cuisine, Riads, culture, safety, currency) or company travel policies.`;

          const response = await genAI.models.generateContent({
            model: "gemini-3.5-flash",
            contents: chatPrompt,
          });

          if (response.text) {
            return res.json({ reply: response.text });
          }
        } catch (apiErr) {
          // Silent fallback
        }
      }

      // Offline / Local fallback for rich conversational responses
      const query = (prompt || "").toLowerCase();
      let reply = "Marhaban! I'm your Morocco AI Travel guide. I'm currently running in smart-offline mode. Ask me about Marrakech, Fes, food, or corporate guidelines!";
      
      if (query.includes("salam") || query.includes("hello") || query.includes("hi")) {
        reply = "Salam! Marhaban! Welcome to Morocco AI Travel. I can advise you on the best Riads, local bazaar shopping tricks, how to plan meetings, or optimizing tax refunds in Morocco. How can I brighten your day today?";
      } else if (query.includes("riad")) {
        reply = "Riads are spectacular Moroccan courtyard houses, often built with symmetrical layout, central pools/fountains, and elaborate mosaic tilework. I highly recommend Riad Yasmine or Riad Fes for an exquisite architectural experience.";
      } else if (query.includes("food") || query.includes("eat") || query.includes("restaurant") || query.includes("tagine")) {
        reply = "Moroccan cuisine is legendary! You must try: \n1. **Tagine**: slow-cooked stews with beef, lamb, or chicken, paired with olives, prunes, or preserved lemons. \n2. **Couscous**: traditionally served on Fridays with seven fresh vegetables. \n3. **Mint Tea**: also known as 'Moroccan whiskey', poured high to create foam. Rooftop cafés like Nomad are perfect for tasting!";
      } else if (query.includes("bazaar") || query.includes("bazar") || query.includes("souk") || query.includes("shop")) {
        reply = "Shopping in the souks is an art! Always bargain respectfully: let the shopkeeper state their rate, offer around 40-50% less, and find a happy middle ground with a smile. Always inspect items like leather or Berber rugs carefully.";
      } else if (query.includes("corporate") || query.includes("policy") || query.includes("compliance") || query.includes("business")) {
        reply = "Our Spend Dashboard and Travel Policy Builder help you stay 100% compliant. Moroccan VAT (TVA) can be automatically recovered using our VAT Recovery and TVA Automator tool in the 'More Services' menu.";
      } else if (query.includes("sahara") || query.includes("trek") || query.includes("desert")) {
        reply = "The Sahara is magical! When traveling there, our Sahara Off-grid Simulation mode is armed to keep your itinerary and offline cache running. Make sure to pack light, wear sun protection, and try a camel trek at Erg Chebbi!";
      }
      
      res.json({ reply });
    } catch (err) {
      console.error("Chat route generic error:", err);
      res.status(500).json({ error: "Failed to process chat" });
    }
  });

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

  // Optimize Route View
  app.post(["/api/ai/optimize-route", "/api/ai/optimize-route/"], async (req, res) => {
    try {
      const { cities } = req.body;
      if (!cities || !Array.isArray(cities)) {
        return res.json([]);
      }
      
      const apiKey = process.env.GEMINI_API_KEY;
      if (apiKey) {
        try {
          const genAI = new GoogleGenAI({ apiKey });
          const prompt = `You are a Moroccan travel logistics expert. Optimize this tour of cities: ${JSON.stringify(cities)}. Return ONLY a JSON array of the original city IDs (e.g., ["marrakech", "fes", "rabat"]) in optimized order.`;
          
          const response = await genAI.models.generateContent({
            model: "gemini-3.5-flash",
            contents: prompt,
            config: {
              responseMimeType: "application/json"
            }
          });
          
          const optimizedIds = JSON.parse(response.text);
          if (Array.isArray(optimizedIds)) {
            return res.json(optimizedIds);
          }
        } catch (apiErr) {
          // Silent fallback
        }
      }
      
      // Fallback: If AI fails or no key, return standard order representing a typical route: Casablanca -> Rabat -> Fes -> Marrakech -> Essaouira
      const basicOrder = ['casablanca', 'rabat', 'fes', 'chefchaouen', 'marrakech', 'essaouira'];
      const sortedCities = [...cities].sort((a, b) => {
        const indexA = basicOrder.indexOf(a.id?.toLowerCase() || "");
        const indexB = basicOrder.indexOf(b.id?.toLowerCase() || "");
        if (indexA === -1 && indexB === -1) return 0;
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        return indexA - indexB;
      });
      res.json(sortedCities.map(c => c.id));
    } catch (err) {
      console.error("Optimize route generic error:", err);
      res.json(req.body.cities ? req.body.cities.map((c: any) => c.id) : []);
    }
  });

  // City Insights View
  app.post(["/api/ai/city-insights", "/api/ai/city-insights/"], async (req, res) => {
    try {
      const { cityName, lat, lng } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      
      if (apiKey) {
        try {
          const genAI = new GoogleGenAI({ apiKey });
          const prompt = `What are some highly-rated local attractions, cultural highlights, or authentic restaurants near ${cityName}, Morocco? Provide a concise overview.`;
          
          const response = await genAI.models.generateContent({
            model: "gemini-3.5-flash",
            contents: prompt,
            config: {
              tools: [{ googleMaps: {} }],
              toolConfig: {
                retrievalConfig: {
                  latLng: {
                    latitude: Number(lat || 31.7917),
                    longitude: Number(lng || -7.0926)
                  }
                }
              }
            }
          });
          
          if (response.text) {
            return res.json({ insights: response.text });
          }
        } catch (apiErr) {
          // Silent fallback
        }
      }
      
      // Fallback
      const normalizedCity = (cityName || '').toLowerCase();
      let fallbackText = '';
      if (normalizedCity.includes('marrakech')) {
        fallbackText = `**Marrakech Local Insights**\n\n*   **Attractions:** Walk through Jemaa el-Fnaa square at sunset to see acrobats, musicians, and food stalls. Visit Bahia Palace (a late 19th-century masterpiece with stunning ceiling work).\n*   **Restaurants:** Rick's or Nomad (modern Moroccan cuisine on a chic rooftop overlooking Rahba Kedima square).\n*   **Tips:** Dress modestly and keep direct eye contact brief when bargaining. Try the fresh squeezed orange juice at Stall #4!`;
      } else if (normalizedCity.includes('fes')) {
        fallbackText = `**Fes Local Insights**\n\n*   **Attractions:** Visit Chouara Tannery (oldest leather tannery with multi-colored dye stone pots). Explore Al-Qarawiyyin, oldest operating university in the world.\n*   **Restaurants:** Cafe Clock (amazing camel burgers and cultural storytelling nights) or Dar Roumana for a high-end dine under a massive Riad courtyard.\n*   **Tips:** Fes Medina has 9,000+ streets and is car-free. Hiring an official guide is highly recommended to appreciate its medieval heritage.`;
      } else if (normalizedCity.includes('casablanca')) {
        fallbackText = `**Casablanca Local Insights**\n\n*   **Attractions:** Explore the majestic Hassan II Mosque (one of the few open to non-Muslims, built on a platform extending over the ocean). Take a dynamic walk on the upscale La Corniche boulevard.\n*   **Restaurants:** Rick's Café (architectural recreation of the lounge in the iconic Ingrid Bergman & Humphrey Bogart movie) or Al Mounia for deep-simmered couscous inside Andalusian gardens.\n*   **Tips:** Taxis are abundant, but always insist on starting the meter (compteur).`;
      } else if (normalizedCity.includes('essaouira')) {
        fallbackText = `**Essaouira Local Insights**\n\n*   **Attractions:** Walk along the historic Sqala de la Ville ramparts. Rent a surfboard or kitesurfing lessons under the winds of the Atlantic Ocean.\n*   **Restaurants:** Sample incredibly fresh sole, ocean prawns, or gilt-head seabream grilled directly at the simple stalls next to the old fishing port.\n*   **Tips:** Life flows slower here. It can get very windy, so always carry a light windbreaker even in mid-summer!`;
      } else if (normalizedCity.includes('chefchaouen')) {
        fallbackText = `**Chefchaouen Local Insights**\n\n*   **Attractions:** Stroll through endless, photogenic blue alleys. Take the easy 40-minute hike to the Spanish Mosque at sunset for a sweeping valley view.\n*   **Restaurants:** Restaurant Aladdin offers charming multi-level dining with Moroccan tagines and mountain panoramas.\n*   **Tips:** Try local goat cheese (Jben) wrapped in palm leaves, unique to the Rif region.`;
      } else {
        fallbackText = `**Morocco Local Insights**\n\n*   **Overview:** Explore bustling local souks full of vibrant Moroccan colors, authentic copper and leather crafts, and warm mint tea hospitality.\n*   **Food:** Seek out busy places that serve slow-simmered tagines with fresh baked flatbread, and traditional couscous with seven vegetables.\n*   **Culture:** Moroccans are highly welcoming. Learning basic Arabic phrases like "Shukran" (Thank you) is appreciated.`;
      }
      res.json({ insights: fallbackText });
    } catch (err) {
      console.error("City insights generic error:", err);
      res.json({ insights: "Could not load insights at this time." });
    }
  });

  // City Places View
  app.post(["/api/ai/city-places", "/api/ai/city-places/"], async (req, res) => {
    try {
      const { cityName } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      
      if (apiKey) {
        try {
          const genAI = new GoogleGenAI({ apiKey });
          const prompt = `Find the best places to visit and top-rated hotels in ${cityName}, Morocco. Include a mix of Activities, Hotels, and Restaurants. Return JSON array of objects with keys: name, description, price, category (must be Activity, Hotel, or Restaurant), image (keep field empty as we have dynamic fallback images).`;
          
          const response = await genAI.models.generateContent({
            model: "gemini-3.5-flash",
            contents: prompt,
            config: {
              responseMimeType: "application/json"
            }
          });
          
          const result = JSON.parse(response.text);
          if (Array.isArray(result)) {
            return res.json(result);
          }
        } catch (apiErr) {
          // Silent fallback
        }
      }
      
      // Fallback
      const normalizedCity = (cityName || '').toLowerCase();
      let places = [];
      if (normalizedCity.includes('marrakech')) {
        places = [
          { name: "Jardin Majorelle", description: "Breathtaking cobalt blue gardens in the city center.", price: "150 MAD", category: "Activity", image: "" },
          { name: "Bahia Palace", description: "Vast historic palace complex displaying Moroccan mosaic craft.", price: "70 MAD", category: "Activity", image: "" },
          { name: "Riad Yasmine", description: "An iconic, beautifully styled Riad with a central tiled pool.", price: "1200 MAD", category: "Hotel", image: "" },
          { name: "Nomad Marrakech", description: "Modernized Moroccan food and rooftop view of Rahba Kedima souk.", price: "190 MAD", category: "Restaurant", image: "" }
        ];
      } else if (normalizedCity.includes('fes')) {
        places = [
          { name: "Chouara Tannery", description: "Vibrant and ancient leather tanning tubs from the medieval era.", price: "20 MAD", category: "Activity", image: "" },
          { name: "Al-Attarine Madrasa", description: "Beautiful 14th-century architectural boarding school with intricate carving.", price: "20 MAD", category: "Activity", image: "" },
          { name: "Riad Fes", description: "Vibrant Relais & Châteaux property mixing contemporary and classic styles.", price: "1800 MAD", category: "Hotel", image: "" },
          { name: "Cafe Clock Fes", description: "A quirky local café serving camel burgers, spiced coffee, and storytelling.", price: "90 MAD", category: "Restaurant", image: "" }
        ];
      } else {
        places = [
          { name: "The Medina Marketplace", description: "A dazzling maze of spices, leather, textiles, and warm hospitality.", price: "Free", category: "Activity", image: "" },
          { name: "Traditional Moroccan Riad", description: "Charming traditional lodging centering an elegant pool and orange trees.", price: "850 MAD", category: "Hotel", image: "" },
          { name: "Medina Rooftop Restaurant", description: "Authentic slow-cooked saffron, lemon and olives tagine served under Moroccan stars.", price: "120 MAD", category: "Restaurant", image: "" }
        ];
      }
      res.json(places);
    } catch (err) {
      console.error("City places generic error:", err);
      res.json([]);
    }
  });

  // City Details View
  app.post(["/api/ai/city-details", "/api/ai/city-details/"], async (req, res) => {
    try {
      const { cityName } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      
      if (apiKey) {
        try {
          const genAI = new GoogleGenAI({ apiKey });
          const prompt = `Provide detailed information about the city of ${cityName}, Morocco. Include keys: description, five 'highlights' (string array), four 'tags' (string array), and 'budget' level ($, $$, or $$$). Return JSON.`;
          
          const response = await genAI.models.generateContent({
            model: "gemini-3.5-flash",
            contents: prompt,
            config: {
              responseMimeType: "application/json"
            }
          });
          
          const result = JSON.parse(response.text);
          if (result.description) {
            return res.json(result);
          }
        } catch (apiErr) {
          // Silent fallback
        }
      }
      
      // Fallback
      const normalizedCity = (cityName || '').toLowerCase();
      let details = {
        description: `${cityName} is a spectacular Moroccan destination full of vibrant history, mesmerizing local crafts, and incredibly welcoming hospitality.`,
        highlights: [
          "Immerse yourself in centuries of living Moroccan culture",
          "Discover intricately patterned pottery and hand-woven carpets",
          "Sample legendary Moroccan mint tea and slow-cooked tagine",
          "Explore winding alleyways of historic car-free medinas",
          "Relax inside beautifully styled Courtyard Riads"
        ],
        tags: ["Culture", "History", "Local Crafts", "Traditional Hospitality"],
        budget: "$$"
      };
      
      if (normalizedCity.includes('marrakech')) {
        details.description = "Marrakech is a legendary ancient imperial city known for its pink-red ramparts, sprawling vibrant souks, and lively street performances.";
        details.highlights = [
          "Sip mint tea overlooking the energetic Jemaa el-Fnaa square",
          "Wander the striking Moroccan-Blue paths of Jardin Majorelle",
          "Marvel at the delicate cedarwood and mosaic plaster of Bahia Palace",
          "Haggle for authentic leather slippers and wool rugs in the souk",
          "Indulge in slow-simmered lamb and prune tagines"
        ];
        details.tags = ["Bustling", "Imperial", "Shopping", "Foodie"];
        details.budget = "$$";
      } else if (normalizedCity.includes('fes')) {
        details.description = "Fes is Morocco's oldest imperial city and its spiritual capital. It is home to Fes el-Bali, a vast car-free preservation of medieval life.";
        details.highlights = [
          "Step centuries back in the medieval maze of Fes el-Bali",
          "Observe artisans hand-dying leather at Chouara Tannery",
          "Admire the outstanding blue-and-gold tiles of Bab Boujloud gate",
          "See the heritage of Al-Qarawiyyin, founded in 859 AD",
          "Taste delicious camel burgers and spiced local Harira soup"
        ];
        details.tags = ["Ancient", "Spiritual", "Artisanal", "Unesco"];
        details.budget = "$";
      }
      
      res.json(details);
    } catch (err) {
      console.error("City details generic error:", err);
      res.status(500).json({ error: "Failed to load city details" });
    }
  });

  // Search Cities View
  app.post(["/api/ai/search-cities", "/api/ai/search-cities/"], async (req, res) => {
    try {
      const { query } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      
      if (apiKey) {
        try {
          const genAI = new GoogleGenAI({ apiKey });
          const prompt = `Find 3-5 cities in Morocco that match or are highly relevant to the search query: \"${query}\". For each city, provide: name, description, category, image (keep field empty as we have dynamic fallbacks), and coordinates (object with lat and lng number fields). Return JSON array of objects.`;
          
          const response = await genAI.models.generateContent({
            model: "gemini-3.5-flash",
            contents: prompt,
            config: {
              responseMimeType: "application/json"
            }
          });
          
          const result = JSON.parse(response.text);
          if (Array.isArray(result)) {
            return res.json(result);
          }
        } catch (apiErr) {
          // Silent fallback
        }
      }
      
      // Fallback
      const normalizedQuery = (query || '').toLowerCase();
      const allCities = [
        { name: "Marrakech", description: "Morocco's vibrant Red City, famous for bustling souks, palaces, and Sahara gateway tours.", category: "Imperial Heritage", image: "", coordinates: { lat: 31.6295, lng: -7.9811 } },
        { name: "Fes", description: "Morocco's cultural and spiritual center, holding the world's largest medieval car-free city.", category: "Spiritual Heritage", image: "", coordinates: { lat: 34.0181, lng: -5.0078 } },
        { name: "Chefchaouen", description: "The famous Blue Pearl of Morocco, nestled photogenically in the scenic Rif Mountains.", category: "Mountain Retreat", image: "", coordinates: { lat: 35.1688, lng: -5.2636 } },
        { name: "Essaouira", description: "A relaxed coastal fortified city with a golden sand beach and lively arts and music scene.", category: "Coastal Retreat", image: "", coordinates: { lat: 31.5085, lng: -9.7595 } },
        { name: "Casablanca", description: "The modern Atlantic business heart, featuring the spectacular seaside Hassan II Mosque.", category: "Modern Metropolis", image: "", coordinates: { lat: 33.5731, lng: -7.5898 } },
        { name: "Rabat", description: "The capital city, presenting a serene pairing of modern government boulevards and ancient ruins.", category: "Coastal Capital", image: "", coordinates: { lat: 34.0209, lng: -6.8416 } }
      ];
      
      const filtered = allCities.filter(c => 
        c.name.toLowerCase().includes(normalizedQuery) || 
        c.description.toLowerCase().includes(normalizedQuery) ||
        c.category.toLowerCase().includes(normalizedQuery)
      );
      
      res.json(filtered.length > 0 ? filtered : allCities.slice(0, 3));
    } catch (err) {
      console.error("Search cities generic error:", err);
      res.json([]);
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
  // MSJ-365: this Express server only has MOCK auth (no password check). It must
  // never hand out a privileged role: everyone gets the default self-register role
  // from iac/access/policy.json. Admin access requires the real Django backend.
  app.post(["/api/auth/login", "/api/auth/login/"], (req, res) => {
    const { username, password } = req.body;
    res.json({
      token: "mock-token-" + Date.now(),
      user: {
        id: "1",
        username: username || "guest",
        email: username || "guest@moroccoaitour.com",
        role: MOCK_AUTH_ROLE,
        avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=guest",
        favorites: []
      }
    });
  });

  app.post(["/api/auth/register", "/api/auth/register/"], (req, res) => {
    // The role sent by the client is ignored on purpose (privilege escalation).
    const { username, email, name } = req.body;
    res.json({
      token: "mock-token-" + Date.now(),
      user: {
        id: "user-" + Date.now(),
        username: username || "user",
        email: email || "user@moroccoaitour.com",
        name: name || "New User",
        role: MOCK_AUTH_ROLE,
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

  // Dashboard Stats
  app.get(["/api/dashboard/stats", "/api/dashboard/stats/"], (req, res) => {
    const totalSpend = store.expenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 12450);
    const activeBookings = store.bookings.length || 3;
    const complianceScore = 94;
    const loyaltyPoints = 5420 + (store.bookings.length * 500);

    res.json({
      totalSpend,
      activeBookings,
      complianceScore,
      loyaltyPoints
    });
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
