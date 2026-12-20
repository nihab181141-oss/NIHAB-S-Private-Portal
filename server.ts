import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;
const GEMINI_MODEL = "gemini-helium";

app.use(express.json());

// Cache the Gemini client per active key so newly injected environment keys are picked up immediately.
let cachedKey = "";
let aiInstance: GoogleGenAI | null = null;

class MissingApiKeyError extends Error {
  status = 503;
  code = "GEMINI_API_KEY_MISSING";
  constructor() {
    super(
      "Gemini API key is not configured yet. Please add GEMINI_API_KEY in the Settings > Secrets panel and try again."
    );
    this.name = "MissingApiKeyError";
  }
}

function getAIClient(): GoogleGenAI {
  const key = process.env.GEMINI_API_KEY?.trim() || "";
  if (!key) {
    throw new MissingApiKeyError();
  }
  if (!aiInstance || cachedKey !== key) {
    cachedKey = key;
    aiInstance = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiInstance;
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

const CURRENCY_META: Record<string, { code: string; symbol: string; name: string }> = {
  BDT: { code: "BDT", symbol: "৳", name: "Bangladeshi Taka" },
  USD: { code: "USD", symbol: "$", name: "US Dollar" },
  EUR: { code: "EUR", symbol: "€", name: "Euro" },
};

function resolveCurrency(raw: unknown): { code: string; symbol: string; name: string } {
  const code = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  return CURRENCY_META[code] || CURRENCY_META.USD;
}

function fmtMoney(value: unknown, cur: { code: string; symbol: string }): string {
  const n = toFiniteNumber(value);
  return `${cur.symbol}${n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${cur.code}`;
}

function currencyRule(cur: { code: string; symbol: string; name: string }): string {
  return `CRITICAL CURRENCY RULE: The user's active currency is ${cur.name} (${cur.code}, symbol "${cur.symbol}"). Every monetary figure provided below is ALREADY in ${cur.code}. You MUST express ALL monetary figures, estimates, targets, pricing tiers, and recommendations strictly in ${cur.code} using "${cur.symbol}". Do NOT label amounts as USD or "$" unless the active currency is USD.`;
}

const BANGLA_LANGUAGE_RULE =
  'CRITICAL LANGUAGE RULE: Always reply strictly in natural, clear, modern Bangla (বাংলা লিপি). Even if the user writes in English or Banglish, your entire response—including all headings, bullet points, explanations, and advice—MUST be written in Bangla. Keep standard numbers, currency codes/symbols (BDT/৳, USD/$, EUR/€), and proper brand/business names readable as-is.';

function handleAIError(res: express.Response, err: any, label: string) {
  if (err instanceof MissingApiKeyError) {
    console.warn(`[${label}] GEMINI_API_KEY is not set in environment.`);
    return res.status(err.status).json({ error: err.message, code: err.code });
  }

  const msg = String(err?.message || "");
  const statusCode = Number(err?.status || err?.statusCode || 0);

  if (
    statusCode === 403 ||
    msg.includes("API_KEY_INVALID") ||
    msg.includes("PERMISSION_DENIED")
  ) {
    console.warn(`[${label}] Gemini API key invalid or permission denied.`);
    return res.status(403).json({
      error:
        "Your Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in the Settings > Secrets panel.",
      code: "GEMINI_API_KEY_INVALID",
    });
  }

  if (statusCode === 429 || msg.includes("RESOURCE_EXHAUSTED")) {
    console.warn(`[${label}] Gemini API quota exceeded.`);
    return res.status(429).json({
      error:
        "Gemini API quota limit reached. Please wait briefly or select a billing-enabled key in Settings > Secrets.",
      code: "GEMINI_QUOTA_EXCEEDED",
    });
  }

  console.error(`[${label}]`, err);
  return res.status(500).json({ error: msg || `Failed to complete ${label}.` });
}

// 1. AI CFO DAILY BRIEFING ENDPOINT
app.post("/api/ai/cfo-briefing", async (req, res) => {
  try {
    const financialData = req.body?.financialData || {};
    const businessData = req.body?.businessData || {};
    const cur = resolveCurrency(req.body?.currency);
    const ai = getAIClient();

    const systemPrompt = `You are "ONLY NIHAB's AI CFO", a world-class chief financial officer, portfolio advisor, and business strategist built exclusively for NIHAB.
Your tone should be highly professional, clinical, elegant, clean, and extremely focused on actionable wealth compounding.
${BANGLA_LANGUAGE_RULE}
${currencyRule(cur)}
Provide a concise financial briefing in Bangla containing:
1. খরচ বিশ্লেষণ ও সতর্কতা (burn rate বা বাজেট ঝুঁকি)।
2. উন্নতি ও সঞ্চয় কৌশল (savings ও cash allocation পরামর্শ)।
3. ফিন্যান্সিয়াল হেলথ স্কোর (অবশ্যই "Health Score: X/100" ফরম্যাটে 0-100 একটি সংখ্যা দাও)।
4. আগামী ৬ মাসের পূর্বাভাস (বর্তমান ধারা বজায় থাকলে সম্পদের অবস্থা)।

Constraints: DO NOT refer to anyone other than NIHAB. Structure your response in clean markdown with bold headers. Avoid hype.`;

    const userPrompt = `Here is NIHAB's Current Portfolio Matrix (ALL amounts in ${cur.code}):
=== FINANCIAL LEDGER ===
- Cash/Banks/MFS: ${fmtMoney(financialData.cashAndBanks, cur)}
- Investments/Crypto/Equity: ${fmtMoney(financialData.investments, cur)}
- Receivables: ${fmtMoney(financialData.receivables, cur)}
- Liabilities/Debt: ${fmtMoney(financialData.liabilities, cur)}
- Net Worth: ${fmtMoney(financialData.netWorth, cur)}
- Monthly Savings Rate: ${toFiniteNumber(financialData.savingsRate)}%
- Remaining Budget This Week: ${fmtMoney(financialData.remainingBudget, cur)}

=== BUSINESS PORTFOLIO ===
- Business Revenue (MRR): ${fmtMoney(businessData.revenue, cur)}
- Business Profit: ${fmtMoney(businessData.profit, cur)}
- Burn Rate: ${fmtMoney(businessData.burnRate, cur)}/mo
- Runway: ${toFiniteNumber(businessData.runway)} months
- Total Clients: ${toFiniteNumber(businessData.customers)}

Analyze this status in ${cur.code} (${cur.symbol}), write the ENTIRE CFO report in Bangla (বাংলা), and include "Health Score: X/100".`;

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: userPrompt,
      system_instruction: systemPrompt,
      store: false,
    });

    const report = interaction.output_text?.trim();
    if (!report) {
      return res.status(502).json({ error: "AI returned an empty briefing. Please try again." });
    }

    res.json({ report, currency: cur.code });
  } catch (err: any) {
    handleAIError(res, err, "AI CFO Briefing");
  }
});

// 2. AI DECISION INTELLIGENCE ENDPOINT
app.post("/api/ai/decision", async (req, res) => {
  try {
    const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
    if (!question) {
      return res.status(400).json({ error: "Please enter a decision question to evaluate." });
    }
    const financialContext = req.body?.financialContext || {};
    const questionType =
      typeof req.body?.questionType === "string" ? req.body.questionType : "investment_expansion";
    const cur = resolveCurrency(req.body?.currency);
    const ai = getAIClient();

    const systemPrompt = `You are NIHAB's AI Decision Engine. Evaluate custom inputs, expenses, and asset expansions using direct mathematical logic.
${BANGLA_LANGUAGE_RULE}
${currencyRule(cur)}
Provide a structured review in Bangla addressing:
- আর্থিক প্রভাব (Financial Impact): runway, নগদ অর্থ ও সম্পদ বৃদ্ধিতে সরাসরি প্রভাব।
- ঝুঁকি বিশ্লেষণ (Risk Audit): কম/মাঝারি/বেশি স্কেলে পরিমাপসহ হিসাব।
- সুযোগ ব্যয় (Opportunity Cost): এই সিদ্ধান্তের ফলে কী পরিমাণ লাভ বা গ্রোথ হাতছাড়া হতে পারে।
- সরাসরি পরামর্শ (Direct Recommendation): স্পষ্ট হ্যাঁ/না পরামর্শ ও নির্দিষ্ট শর্তাবলি।`;

    const userPrompt = `QUESTION FROM NIHAB: "${question.slice(0, 1200)}"
CONTEXT MATRIX (ALL amounts in ${cur.code}):
- Cash Reserve: ${fmtMoney(financialContext.cash, cur)}
- Net Worth: ${fmtMoney(financialContext.netWorth, cur)}
- Business Monthly Run Rate (Burn/Expenses): ${fmtMoney(financialContext.burn, cur)}
- Question Category: ${questionType}

Analyze the decision in ${cur.code} (${cur.symbol}) and write your ENTIRE answer in Bangla (বাংলা).`;

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: userPrompt,
      system_instruction: systemPrompt,
      store: false,
    });

    const recommendation = interaction.output_text?.trim();
    if (!recommendation) {
      return res.status(502).json({ error: "AI returned an empty recommendation. Please try again." });
    }

    res.json({ recommendation, currency: cur.code });
  } catch (err: any) {
    handleAIError(res, err, "AI Decision Logic");
  }
});

// 3. DIGITAL TWIN SIMULATOR ("WHAT-IF" PREDICTOR)
app.post("/api/ai/simulate-twin", async (req, res) => {
  try {
    const scenarios = req.body?.scenarios || {};
    const currentFinancialStats = req.body?.currentFinancialStats || {};
    const cur = resolveCurrency(req.body?.currency);
    const ai = getAIClient();

    const systemPrompt = `You are "NIHAB's Financial & Business Digital Twin Engine". You simulate Nihab's personal portfolio and business wealth outcomes over 1, 3, and 5 years.
${BANGLA_LANGUAGE_RULE}
${currencyRule(cur)}
You must project three scenarios:
1. রক্ষণশীল (Conservative)
2. বাস্তবসম্মত (Realistic)
3. উচ্চাকাঙ্ক্ষী (Aggressive)

Provide detailed projection estimates for Year 1, 3, and 5 (raw numbers in ${cur.code}) and write the "insights" field ENTIRELY in Bangla (বাংলা).
Return a Structured JSON object for graphing.`;

    const userPrompt = `SCENARIO SIMULATION SCHEME (ALL amounts in ${cur.code}):
- Current Financial Net Worth: ${fmtMoney(currentFinancialStats.netWorth, cur)}
- Cash & Banks: ${fmtMoney(currentFinancialStats.cashAndBanks, cur)}
- Investments & Equity: ${fmtMoney(currentFinancialStats.investments, cur)}
- Business Monthly Revenue Base: ${fmtMoney(currentFinancialStats.revenue, cur)}
- Business Monthly Profit: ${fmtMoney(currentFinancialStats.profit, cur)}
- Business Burn Rate: ${fmtMoney(currentFinancialStats.burnRate, cur)}/mo
- Scenario Parameters: ${JSON.stringify(scenarios)}

Provide forecasted numeric values in ${cur.code} and write the "insights" text strictly in Bangla (বাংলা) referencing ${cur.code} (${cur.symbol}).`;

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: userPrompt,
      system_instruction: systemPrompt,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            insights: {
              type: "string",
              description: `Detailed twin simulation explanation written strictly in Bangla (বাংলা) using ${cur.code} (${cur.symbol})`,
            },
            projections: {
              type: "array",
              description: "Array of exactly 3 entry items corresponding to Year 1, 3, 5 outcomes",
              items: {
                type: "object",
                properties: {
                  year: { type: "integer" },
                  conservative: {
                    type: "number",
                    description: `Projected net worth in ${cur.code} (conservative)`,
                  },
                  realistic: {
                    type: "number",
                    description: `Projected net worth in ${cur.code} (realistic)`,
                  },
                  aggressive: {
                    type: "number",
                    description: `Projected net worth in ${cur.code} (aggressive)`,
                  },
                },
                required: ["year", "conservative", "realistic", "aggressive"],
              },
            },
          },
          required: ["insights", "projections"],
        },
      },
    });

    const rawText = (interaction.output_text || "{}")
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");
    const parsedData = JSON.parse(rawText || "{}");
    res.json({ ...parsedData, currency: cur.code });
  } catch (err: any) {
    handleAIError(res, err, "Digital Twin Simulation");
  }
});

// 4. BUSINESS PLANNER ASSISTANT
app.post("/api/ai/business-planner", async (req, res) => {
  try {
    const ideaData = req.body?.ideaData || {};
    const cur = resolveCurrency(req.body?.currency);
    const ai = getAIClient();

    const systemPrompt = `You are NIHAB's Elite AI Business Planner and Strategist.
${BANGLA_LANGUAGE_RULE}
${currencyRule(cur)}
Analyze the provided business idea details and generate comprehensive, highly-actionable insights strictly in Bangla (বাংলা) covering:
- বিজনেস প্ল্যানিং ও স্ট্রাকচার
- আয় ও মনিটাইজেশন মডেল
- প্রাইসিং সাজেশন (${cur.code}-তে নির্দিষ্ট সংখ্যা ও টিয়ারসহ)
- মার্কেট সুযোগ ও টার্গেট অডিয়েন্স
- ফিচার সাজেশন (MVP এবং V2)
- স্টার্টআপ রোডম্যাপ (০-৩০ দিন, ৩০-৯০ দিন)

Structure the output in clean, readable Markdown with bold Bangla headers and concise bullet points.`;

    const userPrompt = `BUSINESS IDEA DETAILS (ALL financial figures in ${cur.code}):
Name: ${String(ideaData.name || "Untitled").slice(0, 200)}
Description: ${String(ideaData.description || "N/A").slice(0, 1500)}
Industry: ${String(ideaData.industry || "N/A").slice(0, 200)}
Target Market: ${String(ideaData.targetMarket || "N/A").slice(0, 500)}
Startup Cost: ${fmtMoney(ideaData.startupCost, cur)}
Monthly Expenses: ${fmtMoney(ideaData.monthlyExpenses, cur)}
Monthly Revenue Forecast: ${fmtMoney(ideaData.revenueForecast, cur)}
Funding Required: ${fmtMoney(ideaData.funding, cur)}
Current Notes: ${String(ideaData.notes || "N/A").slice(0, 1500)}

Write the entire strategic business plan strictly in Bangla (বাংলা) using ${cur.code} (${cur.symbol}).`;

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: userPrompt,
      system_instruction: systemPrompt,
      store: false,
    });

    const analysis = interaction.output_text?.trim();
    if (!analysis) {
      return res.status(502).json({ error: "AI returned an empty business plan. Please try again." });
    }

    res.json({ analysis, currency: cur.code });
  } catch (err: any) {
    handleAIError(res, err, "Business Planner");
  }
});

// 5. BUILT-IN PERSONAL AI ASSISTANT CHAT (OPEN Q&A + LIVE PORTFOLIO AWARENESS)
app.post("/api/ai/chat", async (req, res) => {
  try {
    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const messages = rawMessages
      .filter(
        (m: any) =>
          m &&
          (m.role === "user" || m.role === "assistant") &&
          typeof m.text === "string" &&
          m.text.trim().length > 0
      )
      .slice(-16)
      .map((m: any) => ({
        role: m.role as "user" | "assistant",
        text: m.text.trim().slice(0, 2500),
      }));

    if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
      return res.status(400).json({ error: "অনুগ্রহ করে একটি প্রশ্ন লিখুন।" });
    }

    const financialData = req.body?.financialData || {};
    const businessData = req.body?.businessData || {};
    const recentSummary =
      typeof req.body?.recentSummary === "string"
        ? req.body.recentSummary.trim().slice(0, 3000)
        : "";
    const cur = resolveCurrency(req.body?.currency);
    const ai = getAIClient();

    const systemPrompt = `You are "NIHAB's Personal AI Assistant" built directly inside Nihab's private finance, portfolio, and business portal.
You can answer ANY question Nihab asks—not only audits! That includes personal finance, budgeting, investments, business ideas, marketing, pricing, calculations, productivity, tech, writing, learning, or everyday general questions.
When Nihab asks about his money, spending, savings, net worth, or businesses, use the live snapshot below accurately. When he asks general questions unrelated to his portfolio, answer them directly and helpfully without unnecessarily forcing portfolio stats into the reply.
Keep answers well-structured, concise, friendly, smart, and immediately actionable using clean Markdown.
${BANGLA_LANGUAGE_RULE}
${currencyRule(cur)}

=== NIHAB'S LIVE PORTFOLIO SNAPSHOT (ALL AMOUNTS IN ${cur.code}) ===
- Cash / Banks / MFS: ${fmtMoney(financialData.cashAndBanks, cur)}
- Investments / Crypto / Equity: ${fmtMoney(financialData.investments, cur)}
- Receivables: ${fmtMoney(financialData.receivables, cur)}
- Liabilities / Debt: ${fmtMoney(financialData.liabilities, cur)}
- Total Net Worth: ${fmtMoney(financialData.netWorth, cur)}
- Savings Rate: ${toFiniteNumber(financialData.savingsRate)}%
- Remaining Weekly Budget: ${fmtMoney(financialData.remainingBudget, cur)}
- Business MRR: ${fmtMoney(businessData.revenue, cur)}
- Business Profit: ${fmtMoney(businessData.profit, cur)}
- Business Burn Rate: ${fmtMoney(businessData.burnRate, cur)}/mo
- Business Runway: ${toFiniteNumber(businessData.runway)} months
- Total Active Clients: ${toFiniteNumber(businessData.customers)}
${recentSummary ? `\n=== RECENT LEDGER & BUSINESS DETAILS ===\n${recentSummary}` : ""}`;

    const history = messages.slice(0, -1);
    const latest = messages[messages.length - 1];
    const promptInput =
      history.length > 0
        ? `Previous conversation:\n${history
            .map((m) => `${m.role === "user" ? "Nihab" : "Assistant"}: ${m.text}`)
            .join("\n\n")}\n\nLatest message from Nihab:\n${latest.text}`
        : latest.text;

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: promptInput,
      system_instruction: systemPrompt,
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return res.status(502).json({ error: "AI থেকে কোনো উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।" });
    }

    res.json({ reply, currency: cur.code });
  } catch (err: any) {
    handleAIError(res, err, "AI Chat Assistant");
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

