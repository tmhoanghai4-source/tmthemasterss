
import express from "express";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { AIMode } from "../src/types";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API route for Gemini Chat
  app.post("/api/chat", async (req, res) => {
    const { contents, config, mode, modelName } = req.body;
    
    const keys = [
      process.env.GEMINI_KEY_1,
      process.env.GEMINI_KEY_2,
      process.env.GEMINI_KEY_3,
      process.env.GEMINI_API_KEY
    ].filter(Boolean) as string[];

    if (keys.length === 0) {
      return res.status(500).json({ error: "No Gemini API keys configured on server" });
    }

    let success = false;
    let lastError: any = null;
    let allRateLimited = true;
    let anyValidKey = false;

    for (let i = 0; i < keys.length; i++) {
      const apiKey = keys[i];
      const ai = new GoogleGenAI({ apiKey });
      
      try {
        const response = await ai.models.generateContent({
          model: modelName || 'gemini-3-flash-preview',
          contents,
          config: {
            ...config,
          }
        });

        const text = response.text;
        const thought = (response as any).thought || "";
        const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((c: any) => ({
          title: c.web?.title || c.maps?.title || "Nguồn tin",
          uri: c.web?.uri || c.maps?.uri || "#"
        })) || [];

        res.json({ text, thought, sources });
        success = true;
        break; // Success, exit key loop
      } catch (error: any) {
        lastError = error;
        const errorStr = error?.toString() || "";
        const errorMsg = error?.message || "";
        const errorBody = error?.response?.body || {};
        const errorReason = errorBody?.error?.status || "";
        
        const isRateLimit = errorMsg.includes('429') || error?.status === 429 || errorStr.includes('429') || errorMsg.includes('249');
        const isInvalidKey = errorMsg.includes('API key not valid') || 
                            errorMsg.includes('INVALID_ARGUMENT') || 
                            errorStr.includes('400') || 
                            errorReason === 'INVALID_ARGUMENT';
        
        if (isInvalidKey) {
          console.warn(`Key ${i + 1} is invalid. Skipping...`);
        } else {
          anyValidKey = true;
          if (!isRateLimit) allRateLimited = false;
        }

        console.warn(`Backend Gemini Error with key ${i + 1}:`, errorMsg || errorStr);

        if (i < keys.length - 1) {
          console.warn(`Key ${i + 1} failed. Trying next key...`);
          continue; // Try next key
        }
        
        // If we reach here, it's the last key
        let msg = "Lỗi kết nối hệ thống. Vui lòng thử lại sau.";
        if (allRateLimited && anyValidKey) {
          msg = "429"; // Special code for frontend to show rate limit UI
        } else if (!anyValidKey) {
          msg = "Cấu hình hệ thống không hợp lệ (API Key lỗi).";
        }

        res.status(error?.status || 500).json({ 
          error: msg, 
          details: errorMsg,
          allRateLimited,
          anyValidKey
        });
        success = true; // Mark as "handled"
        break;
      }
    }

    if (!success) {
      res.status(500).json({ error: "Tất cả các kết nối AI đều thất bại. Vui lòng kiểm tra lại cấu hình." });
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
    app.get("*", (req, res) => {
      res.sendFile("dist/index.html", { root: "." });
    });
  }

  if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  }

  return app;
}

const appPromise = startServer();
export default async (req: any, res: any) => {
  const app = await appPromise;
  return app(req, res);
};
