import express from "express";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { TRUTH_CARDS } from "./src/data/truthCards";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Initialize Gemini SDK with custom User-Agent for tracking
  const getGeminiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      console.warn("GEMINI_API_KEY is not configured or still placeholder.");
      return null;
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  };

  // API: AI-driven Specificity Suggestion
  app.post("/api/suggest-specificity", async (req, res) => {
    try {
      const { prayerTopic, mood } = req.body;
      if (!prayerTopic) {
        return res.status(400).json({ error: "prayerTopic is required" });
      }

      const ai = getGeminiClient();
      if (!ai) {
        // Return a refined fallback suggestion if no key is configured yet
        const refinedFallback = `Holy Lord, I lay my worries about '${prayerTopic}' before You today. Guide my steps, grant me calmness, and increase my faith in Your perfect timing. I stand strong in Your promise. Amen.`;
        const scriptureFallback = "Philippians 4:6 - 'Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God.'";
        return res.json({
          content: refinedFallback,
          scripture: scriptureFallback,
          isFallback: true,
          tips: "Configure your Gemini API key in Secrets to unlock raw, personalized prophetic prayers of power."
        });
      }

      // Call Gemini using 'gemini-3.5-flash'
      const prompt = `You are a biblical, mature, and peaceful Prayer Guide companion for the PrayerLife app.
A user wrote a short prayer request or topic: "${prayerTopic}".
Their current heart vibe/mood is: "${mood || "Heartfelt"}".
Provide a specific, comforting, and hope-filled personalized prayer centered on Scripture, and suggest 1 encouraging Bible scripture passage.
Make it feel deeply personal, peaceful, and warm. Avoid clinical, aggressive, hype-driven, mystical, or spiritually presumptive language.

Please return your response in JSON format matching this schema:
{
  "prayer": "The actual warm, comforting, and biblically-focused prayer text",
  "scripture": "Scripture citation and text (e.g., Romans 8:31 - ...)",
  "vibeTip": "A 1-sentence gentle encouragement tip (e.g., Trust in His perfect timing.)"
}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });

      const responseText = response.text || "";
      const parsed = JSON.parse(responseText.trim());
      return res.json({
        content: parsed.prayer,
        scripture: parsed.scripture,
        isFallback: false,
        tips: parsed.vibeTip
      });

    } catch (error) {
      console.error("Gemini API Error:", error);
      res.status(500).json({
        error: "Failed to generate suggestions",
        details: error instanceof Error ? error.message : String(error),
        isFallback: true,
        content: "Lord, I lift up my heart regarding my request. Strengthen my spirit and remind me that You hear every whisper. Amen.",
        scripture: "Isaiah 40:31 - 'But those who hope in the Lord will renew their strength.'"
      });
    }
  });

  // API: Daily Inspiration generator (returns from curated Truth to Stand On library)
  app.post("/api/inspiration", async (req, res) => {
    try {
      const selected = TRUTH_CARDS[Math.floor(Math.random() * TRUTH_CARDS.length)];
      return res.json({
        quote: selected.quote,
        verse: selected.verse,
        prayerFocus: selected.prayerFocus,
        theme: selected.theme,
        id: selected.id
      });
    } catch (err) {
      const fallback = TRUTH_CARDS[0];
      return res.json({
        quote: fallback.quote,
        verse: fallback.verse,
        prayerFocus: fallback.prayerFocus,
        theme: fallback.theme,
        id: fallback.id
      });
    }
  });

  // In-memory persistent user data cloud cache
  const userDataStore = new Map<string, { profile: any; prayers: any[] }>();

  app.get("/api/user-data/:uid", (req, res) => {
    const { uid } = req.params;
    const data = userDataStore.get(uid);
    if (!data) {
      return res.status(404).json({ error: "User not found" });
    }
    return res.json(data);
  });

  app.post("/api/user-data/:uid", (req, res) => {
    const { uid } = req.params;
    const { profile, prayers } = req.body;
    const existing = userDataStore.get(uid) || { profile: null, prayers: [] };
    const updated = {
      profile: profile ? { ...existing.profile, ...profile } : existing.profile,
      prayers: prayers !== undefined ? prayers : existing.prayers
    };
    userDataStore.set(uid, updated);
    return res.json({ success: true, savedPrayers: updated.prayers?.length || 0 });
  });

  // Configure Vite or Static Serve
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Start Listener
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[PrayerLife] Full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

// Start active server
startServer().catch((err) => {
  console.error("Failed to start fullstack server", err);
});
