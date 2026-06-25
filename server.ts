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
    const { financialData, lifeData, businessData } = req.body;
    const ai = getAIClient();

    const systemPrompt = `You are "ONLY NIHAB's AI CFO", a world-class premier chief financial officer, personal wealth advisor, and lifestyle optimizer built exclusively for NIHAB.
Your tone should be highly professional, clinical, elegant, clean, and extremely focused on actionable wealth compounding.
Provide a concise, daily financial briefing containing:
1. SPENDING DIAGNOSTICS & WARNINGS (highlighting burn rate or budget overrun risk).
2. OPTIMIZATION STRATEGIES (savings suggestions, cash allocation ideas).
3. PERFORMANCE SCORE (calculate a numeric financial health score 0-100 based on savings, runway, investments).
4. PREDICTIVE OUTLOOK (immediate 6-month prediction of their assets if current trend continues).

Constraints: DO NOT refer to anyone other than NIHAB. Structure your response in clean markdown. Key headers should be bold. Avoid sales-y hype. Use precise human labels.`;

    const userPrompt = `Here is NIHAB's Current State Matrix:
=== FINANCIAL LEDGER ===
- Cash/Banks/MFS: $${financialData?.cashAndBanks || 0}
- Investments/Crypto/Equity: $${financialData?.investments || 0}
- Receivables: $${financialData?.receivables || 0}
- Liabilities/Debt: $${financialData?.liabilities || 0}
- Net Worth: $${financialData?.netWorth || 0}
- Monthly Savings Rate: ${financialData?.savingsRate || 0}%
- Remaining Budget This Week: $${financialData?.remainingBudget || 0}

=== STARTUP & BUSINESS OS ===
- Startup Revenue: $${businessData?.revenue || 0}
- Startup Profit: $${businessData?.profit || 0}
- Burn Rate: $${businessData?.burnRate || 0}/mo
- Runway: ${businessData?.runway || 0} months
- Total Customers: ${businessData?.customers || 0}

=== LIFESTYLE HABITS ===
- Average Study Hours: ${lifeData?.avgStudy || 0} hrs/day
- Productivity Quotient: ${lifeData?.productivity || 0}/100
- Sleep / Solah / Quran Discipline: ${lifeData?.disciplineSummary || "Average"}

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
    const { scenarios, currentLifeScore, currentFinancialStats } = req.body;
    const ai = getAIClient();

    const systemPrompt = `You are "NIHAB's Behavioral Digital Twin Engine". You simulate Nihab's lifecycle, professional, and wealth outcomes over 1, 3, and 5 years.
You must project three scenarios:
1. CONSERVATIVE SCENARIOS (Status Quo / Flat growth)
2. REALISTIC SCENARIOS (Gradual steady scaling)
3. AGGRESSIVE SCENARIOS (Highly compound, business scale-up)

Provide detailed projection estimates for:
- Simulated Net Worth at Year 1, 3, and 5.
- Simulated Business Runway & Growth multiplier.
- Behavior feedback: How does study/fitness habits impact business profits.

Return a Structured JSON object for graphing.`;

    const userPrompt = `SCENARIO SIMULATION SCHEME:
- Current Financial Net Worth: $${currentFinancialStats?.netWorth || 0}
- Daily Habit Consistency Score: ${currentLifeScore || 50}%
- Business Monthly Revenue Base: $${currentFinancialStats?.revenue || 0}
- Scenario Parameters: ${JSON.stringify(scenarios || {})}

Provide the forecasted numbers and textual behavioral insights in JSON format.`;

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

// 4. BUSINESS IDEA VOICE CAPTURE PROCESSING
app.post("/api/ai/process-voice-idea", async (req, res) => {
  try {
    const { transcript } = req.body;
    const ai = getAIClient();

    const systemPrompt = `You are NIHAB's AI Startup Incubator.
You analyze raw, unstructured voice transcripts about new business ideas and structure them into a highly formatted, actionable business plan summary.
You must extract and generate:
- Clean Formatted Summary
- Core Business Concepts
- Market Opportunities
- Immediate Action Items

Respond purely in markdown format using headings.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `RAW TRANSCRIPT:\n"${transcript}"\n\nPlease structure this into a business plan.`,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.2,
      }
    });

    res.json({ analysis: response.text });
  } catch (err: any) {
    console.error("Voice Idea Processing Error: ", err);
    res.status(500).json({ error: err.message || "Failed to process voice idea." });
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

// 6. STUDY VOICE CAPTURE
app.post("/api/ai/process-study-voice", async (req, res) => {
  try {
    const { transcript } = req.body;
    const ai = getAIClient();

    const systemPrompt = `You are an AI Study Planner. Extract actionable study tasks from the user's voice transcript.
Return ONLY a valid JSON array of objects. Each object must have:
- "title": string (the specific task, e.g. "Biology Chapter 4 Complete")
- "subject": string (e.g., "Biology", "Chemistry", "Physics", "Higher Math", "English", or custom)
- "goalLevel": string ("daily", "weekly", "monthly", "exam" - infer from timeframes like "24 hours" -> daily)
- "priority": string ("low", "medium", "high", "critical" - default to high if imminent)

Do not wrap the JSON in markdown blocks, just return the raw JSON array.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `TRANSCRIPT:\n"${transcript}"\n\nGenerate tasks.`,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.1,
      }
    });
    
    let jsonText = response.text?.trim() || "[]";
    if (jsonText.startsWith('\`\`\`json')) jsonText = jsonText.substring(7);
    if (jsonText.startsWith('\`\`\`')) jsonText = jsonText.substring(3);
    if (jsonText.endsWith('\`\`\`')) jsonText = jsonText.substring(0, jsonText.length - 3);

    const tasks = JSON.parse(jsonText.trim());
    res.json({ tasks });
  } catch (err: any) {
    console.error("Study Voice Processing Error: ", err);
    res.status(500).json({ error: err.message || "Failed to process voice tasks." });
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

