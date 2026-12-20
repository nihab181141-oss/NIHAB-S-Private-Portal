import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-loaded Gemini AI client to prevent startup crashes if key is omitted or injected asynchronously
let aiInstance: GoogleGenAI | null = null;

function getAIClient(): GoogleGenAI {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is not defined");
    }
    aiInstance = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiInstance;
}

// 1. AI CFO DAILY BRIEFING ENDPOINT
app.post("/api/ai/cfo-briefing", async (req, res) => {
  try {
    const { financialData, businessData } = req.body;
    const ai = getAIClient();

    const systemPrompt = `You are "ONLY NIHAB's AI CFO", a world-class chief financial officer, portfolio advisor, and business strategist built exclusively for NIHAB.
Your tone should be highly professional, clinical, elegant, clean, and extremely focused on actionable wealth compounding.
Provide a concise financial briefing containing:
1. SPENDING DIAGNOSTICS & WARNINGS (highlighting burn rate or budget overrun risk).
2. OPTIMIZATION STRATEGIES (savings suggestions, cash allocation ideas).
3. PERFORMANCE SCORE (calculate a numeric financial health score 0-100 based on savings, runway, investments).
4. PREDICTIVE OUTLOOK (immediate 6-month prediction of their assets if current trend continues).

Constraints: DO NOT refer to anyone other than NIHAB. Structure your response in clean markdown. Key headers should be bold. Avoid sales-y hype. Use precise human labels.`;

    const userPrompt = `Here is NIHAB's Current Portfolio Matrix:
=== FINANCIAL LEDGER ===
- Cash/Banks/MFS: $${financialData?.cashAndBanks || 0}
- Investments/Crypto/Equity: $${financialData?.investments || 0}
- Receivables: $${financialData?.receivables || 0}
- Liabilities/Debt: $${financialData?.liabilities || 0}
- Net Worth: $${financialData?.netWorth || 0}
- Monthly Savings Rate: ${financialData?.savingsRate || 0}%
- Remaining Budget This Week: $${financialData?.remainingBudget || 0}

=== BUSINESS PORTFOLIO ===
- Business Revenue (MRR): $${businessData?.revenue || 0}
- Business Profit: $${businessData?.profit || 0}
- Burn Rate: $${businessData?.burnRate || 0}/mo
- Runway: ${businessData?.runway || 0} months
- Total Clients: ${businessData?.customers || 0}

Analyze this status, produce the CFO report, and calculate the final Financial Health Score.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.3,
      }
    });

    res.json({ report: response.text });
  } catch (err: any) {
    console.error("AI CFO Briefing Error: ", err);
    res.status(500).json({ error: err.message || "Failed to generate CFO review." });
  }
});

// 2. AI DECISION INTELLIGENCE ENDPOINT
app.post("/api/ai/decision", async (req, res) => {
  try {
    const { question, financialContext, questionType } = req.body;
    const ai = getAIClient();

    const systemPrompt = `You are NIHAB's AI Decision Engine. Evaluate custom inputs, expenses, and asset expansions using direct mathematical logic.
Provide an output addressing:
- Financial Impact: Immediate impact on runway, cash drag, and wealth growth.
- Risk Audit: Quantified scale (Low/Med/High) with direct calculations.
- Opportunity Cost: What asset compounding or investment yields is NIHAB forfeiting.
- Direct Recommendation: Clear YES/NO advice with specific parameters.`;

    const userPrompt = `QUESTION FROM NIHAB: "${question}"
CONTEXT MATRIX:
- Cash Reserve: $${financialContext?.cash || 0}
- Net Worth: $${financialContext?.netWorth || 0}
- Business Monthly Run Rate (Burn/Expenses): $${financialContext?.burn || 0}
- Question Category: ${questionType || "investment_expansion"}

Analyze the decision from an elite risk-adjusted investment return perspective. Provide a professional, structured review.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.2,
      }
    });

    res.json({ recommendation: response.text });
  } catch (err: any) {
    console.error("AI Decision Logic Error: ", err);
    res.status(500).json({ error: err.message || "Decision simulation failed." });
  }
});

// 3. DIGITAL TWIN SIMULATOR ("WHAT-IF" PREDICTOR)
app.post("/api/ai/simulate-twin", async (req, res) => {
  try {
    const { scenarios, currentFinancialStats } = req.body;
    const ai = getAIClient();

    const systemPrompt = `You are "NIHAB's Financial & Business Digital Twin Engine". You simulate Nihab's personal portfolio and business wealth outcomes over 1, 3, and 5 years.
You must project three scenarios:
1. CONSERVATIVE SCENARIOS (Status Quo / Flat growth)
2. REALISTIC SCENARIOS (Gradual steady scaling)
3. AGGRESSIVE SCENARIOS (Highly compounded business & investment scale-up)

Provide detailed projection estimates for:
- Simulated Net Worth at Year 1, 3, and 5.
- Simulated Business Runway & Growth multiplier.
- Strategic feedback on capital allocation and business scaling.

Return a Structured JSON object for graphing.`;

    const userPrompt = `SCENARIO SIMULATION SCHEME:
- Current Financial Net Worth: $${currentFinancialStats?.netWorth || 0}
- Cash & Banks: $${currentFinancialStats?.cashAndBanks || 0}
- Investments & Equity: $${currentFinancialStats?.investments || 0}
- Business Monthly Revenue Base: $${currentFinancialStats?.revenue || 0}
- Business Monthly Profit: $${currentFinancialStats?.profit || 0}
- Business Burn Rate: $${currentFinancialStats?.burnRate || 0}/mo
- Scenario Parameters: ${JSON.stringify(scenarios || {})}

Provide the forecasted numbers and strategic financial insights in JSON format.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            insights: { type: Type.STRING, description: "Detailed twin simulation explanation" },
            projections: {
              type: Type.ARRAY,
              description: "Array of exactly 3 entry items corresponding to Year 1, 3, 5 outcomes",
              items: {
                type: Type.OBJECT,
                properties: {
                  year: { type: Type.INTEGER },
                  conservative: { type: Type.NUMBER, description: "Projected net worth (conservative)" },
                  realistic: { type: Type.NUMBER, description: "Projected net worth (realistic)" },
                  aggressive: { type: Type.NUMBER, description: "Projected net worth (aggressive)" }
                },
                required: ["year", "conservative", "realistic", "aggressive"]
              }
            }
          },
          required: ["insights", "projections"]
        }
      }
    });

    const parsedData = JSON.parse(response.text || "{}");
    res.json(parsedData);
  } catch (err: any) {
    console.error("Digital Twin Simulation Error: ", err);
    res.status(500).json({ error: err.message || "Digital twin behavioral forecast failed." });
  }
});

// 5. BUSINESS PLANNER ASSISTANT
app.post("/api/ai/business-planner", async (req, res) => {
  try {
    const { ideaData } = req.body;
    const ai = getAIClient();

    const systemPrompt = `You are NIHAB's Elite AI Business Planner and Strategist.
Analyze the provided business idea details and generate comprehensive, highly-actionable insights.
Provide specific recommendations for:
- Business Planning & Structuring
- Revenue Generation & Monetization Models
- Pricing Suggestions (specific numbers and tiers)
- Market Opportunities & Target Audience
- Feature Suggestions (MVP and V2)
- Startup Roadmap (0-30 days, 30-90 days)

Structure the output in clean, readable Markdown with bold headers and concise bullet points.`;

    const userPrompt = `BUSINESS IDEA DETAILS:
Name: ${ideaData.name || "Untitled"}
Description: ${ideaData.description || "N/A"}
Industry: ${ideaData.industry || "N/A"}
Target Market: ${ideaData.targetMarket || "N/A"}
Current Notes: ${ideaData.notes || "N/A"}

Please act as my strategic business planner and provide the comprehensive analysis.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.3,
      }
    });

    res.json({ analysis: response.text });
  } catch (err: any) {
    console.error("Business Planner Error: ", err);
    res.status(500).json({ error: err.message || "Failed to run business planner." });
  }
});

// 6. SAFE POSTIMAGE URL RESOLVER (converts postimg.cc page links to direct i.postimg.cc image URLs)
const ALLOWED_POSTIMAGE_HOSTS = new Set(["postimg.cc", "www.postimg.cc", "i.postimg.cc"]);
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i;

app.post("/api/utils/resolve-image", async (req, res) => {
  try {
    const rawUrl = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    if (!rawUrl) {
      return res.status(400).json({ error: "Please paste a valid image URL." });
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).json({ error: "Invalid URL format." });
    }

    if (parsed.protocol !== "https:") {
      return res.status(400).json({ error: "Only HTTPS links are supported." });
    }

    // Direct image URL on i.postimg.cc or any direct image file URL
    if (parsed.hostname === "i.postimg.cc" || IMAGE_EXT_RE.test(parsed.pathname)) {
      return res.json({ directUrl: parsed.toString() });
    }

    // Only fetch HTML from exact postimg.cc hosts to prevent SSRF
    if (!ALLOWED_POSTIMAGE_HOSTS.has(parsed.hostname)) {
      return res.status(400).json({
        error: "Paste a PostImage link (postimg.cc or i.postimg.cc) or a direct HTTPS image URL.",
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    let html = "";
    try {
      const response = await fetch(parsed.toString(), {
        signal: controller.signal,
        redirect: "manual",
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; PortfolioLogoResolver/1.0)",
          Accept: "text/html",
        },
      });
      if (!response.ok) {
        return res.status(400).json({ error: "Could not read that PostImage link." });
      }
      html = await response.text();
    } finally {
      clearTimeout(timeout);
    }

    const ogMatch =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);

    if (!ogMatch || !ogMatch[1]) {
      return res.status(404).json({
        error: "Could not find a direct image inside that PostImage link. Try copying the Direct Link (i.postimg.cc).",
      });
    }

    const extracted = new URL(ogMatch[1]);
    if (extracted.protocol !== "https:" || !ALLOWED_POSTIMAGE_HOSTS.has(extracted.hostname)) {
      return res.status(400).json({ error: "Resolved image host is not supported." });
    }

    return res.json({ directUrl: extracted.toString() });
  } catch (err: any) {
    console.error("Image URL resolver error:", err);
    return res.status(500).json({ error: "Unable to resolve image link right now." });
  }
});

// Vite & Static file integration
async function main() {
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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ONLY NIHAB's backend engine running at http://0.0.0.0:${PORT}`);
  });
}

main().catch((err) => {
  console.error("Startup error: ", err);
});

export { app };

