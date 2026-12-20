/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { AIDecisionLog, FinancialTransaction, BusinessLog } from "../types";
import {
  subscribeCollection,
  saveCollectionItem,
} from "../services/localStore";
import { useCurrency } from "../context/CurrencyContext";
import { formatMoney, getCurrency, convertAmount } from "../utils/currency";
import {
  RefreshCw,
  Cpu,
  ListRestart,
  ChevronRight,
  Sparkles,
  Scale,
  TrendingUp,
  AlertCircle,
  MessageSquare,
  Send,
  Trash2,
} from "lucide-react";

interface CFOAdvisorProps {
  financialContext: {
    cashAndBanks: number;
    investments: number;
    receivables: number;
    liabilities: number;
    netWorth: number;
    savingsRate: number;
    remainingBudget: number;
  };
  businessContext: {
    revenue: number;
    profit: number;
    burnRate: number;
    runway: number;
    customers: number;
  };
  transactions?: FinancialTransaction[];
  businessLogs?: BusinessLog[];
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}

const CHAT_STORAGE_KEY = "nihab_ai_chat_history_v1";

const STARTER_PROMPTS = [
  "আমার বর্তমান আর্থিক অবস্থা কেমন?",
  "কোথায় খরচ কমালে সেভিংস বাড়বে?",
  "আমার বিজনেস গ্রো করার ৩টা আইডিয়া দাও",
  "একটা ভালো মাসিক বাজেট প্ল্যান করে দাও",
];

function SimpleMarkdown({ text }: { text: string }) {
  if (!text) return null;
  const lines = text.split("\n");

  return (
    <div className="space-y-2.5 text-ink-secondary text-sm leading-relaxed text-left">
      {lines.map((line, idx) => {
        const trimmed = line.trim();

        if (trimmed.startsWith("###")) {
          return (
            <h4 key={idx} className="text-sm font-semibold text-ink mt-4 mb-1.5">
              {trimmed.replace("###", "").trim()}
            </h4>
          );
        }
        if (trimmed.startsWith("##")) {
          return (
            <h3
              key={idx}
              className="text-base font-semibold text-ink border-b border-divider pb-1.5 mt-5 mb-2"
            >
              {trimmed.replace("##", "").trim()}
            </h3>
          );
        }
        if (trimmed.startsWith("#")) {
          return (
            <h2 key={idx} className="text-lg font-semibold text-ink mt-5 mb-2.5">
              {trimmed.replace("#", "").trim()}
            </h2>
          );
        }
        if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
          const content = trimmed.substring(1).trim();
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-2">
              <span className="text-ink-muted mt-0.5 shrink-0">•</span>
              <span>{parseInlineFormatting(content)}</span>
            </div>
          );
        }
        const numMatch = trimmed.match(/^(\d+)\.\s(.*)/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-2">
              <span className="font-mono text-xs text-ink-muted font-semibold mt-0.5 shrink-0">
                {numMatch[1]}.
              </span>
              <span>{parseInlineFormatting(numMatch[2])}</span>
            </div>
          );
        }
        if (trimmed) {
          return <p key={idx}>{parseInlineFormatting(trimmed)}</p>;
        }
        return <div key={idx} className="h-1.5" />;
      })}
    </div>
  );
}

function parseInlineFormatting(text: string) {
  const boldRegex = /\*\*(.*?)\*\*/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = boldRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }
    parts.push(
      <strong key={match.index} className="text-ink font-semibold">
        {match[1]}
      </strong>
    );
    lastIndex = boldRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

export default function CFOAdvisor({
  financialContext,
  businessContext,
  transactions = [],
  businessLogs = [],
}: CFOAdvisorProps) {
  const { primaryCurrency, rates } = useCurrency();
  const activeCurrency = getCurrency(primaryCurrency);
  const [activeTab, setActiveTab] = useState<"chat" | "cfo" | "decision" | "twin">("chat");
  const [decisionLogs, setDecisionLogs] = useState<AIDecisionLog[]>([]);

  // Built-in AI Chat State (persisted locally for continuity)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    try {
      const raw = localStorage.getItem(CHAT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.slice(-40);
      }
    } catch {
      // ignore invalid cache
    }
    return [];
  });
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(chatMessages.slice(-40)));
    } catch {
      // ignore quota errors
    }
  }, [chatMessages]);

  useEffect(() => {
    if (activeTab === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [chatMessages.length, chatLoading, activeTab]);

  // AI CFO State
  const [cfoBriefing, setCfoBriefing] = useState<string>("");
  const [cfoError, setCfoError] = useState<string | null>(null);
  const [generatingCfo, setGeneratingCfo] = useState(false);
  const [financialHealthScore, setFinancialHealthScore] = useState<number | null>(null);

  // Decision state
  const [decisionQuestion, setDecisionQuestion] = useState("");
  const [decisionAnswer, setDecisionAnswer] = useState("");
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [questionType, setQuestionType] = useState("investment_expansion");

  // Digital Twin state
  const [twinInsights, setTwinInsights] = useState("");
  const [twinError, setTwinError] = useState<string | null>(null);
  const [twinProjections, setTwinProjections] = useState<any[]>([]);
  const [twinLoading, setTwinLoading] = useState(false);
  const [scalingFactor, setScalingFactor] = useState("mrr_double");

  useEffect(() => {
    const unsub = subscribeCollection("aidecisions", (items) => {
      setDecisionLogs(items.slice(0, 20));
    });
    return () => unsub();
  }, []);

  // Auto-populate latest briefing, decision, and simulation on load
  useEffect(() => {
    if (decisionLogs.length > 0) {
      const latestBriefing = decisionLogs.find((l) => l.type === "cfo_briefing");
      if (latestBriefing && !cfoBriefing) {
        setCfoBriefing(latestBriefing.answer);
        const scoreMatch =
          latestBriefing.answer.match(/Health Score:\s*(\d+)/i) ||
          latestBriefing.answer.match(/Performance Score:\s*(\d+)/i) ||
          latestBriefing.answer.match(/Score:\s*(\d+)/i);
        if (scoreMatch && scoreMatch[1]) {
          setFinancialHealthScore(parseInt(scoreMatch[1]));
        }
      }

      const latestDecision = decisionLogs.find((l) => l.type === "decision");
      if (latestDecision && !decisionAnswer) {
        setDecisionAnswer(latestDecision.answer);
      }

      const latestTwin = decisionLogs.find((l) => l.type === "what_if");
      if (latestTwin && !twinInsights) {
        setTwinInsights(latestTwin.answer.split("=== JSON")[0]);
        try {
          const jsonPart = latestTwin.answer.split("=== JSON GRAPH DATAFEED ===\n")[1];
          if (jsonPart) setTwinProjections(JSON.parse(jsonPart));
        } catch {
          // ignore malformed stored projection
        }
      }
    }
  }, [decisionLogs]);

  const buildRecentSummary = () => {
    const lines: string[] = [];
    const txAmt = (t: FinancialTransaction) =>
      t.originalAmount !== undefined && t.originalCurrency
        ? convertAmount(t.originalAmount, t.originalCurrency, primaryCurrency, rates)
        : t.amount;

    // Expense breakdown by category
    const expenseByCat = new Map<string, number>();
    let totalInc = 0;
    let totalExp = 0;
    transactions.forEach((t) => {
      const amt = txAmt(t);
      if (t.type === "income") {
        totalInc += amt;
      } else {
        totalExp += amt;
        const cat = t.category || "Uncategorized";
        expenseByCat.set(cat, (expenseByCat.get(cat) || 0) + amt);
      }
    });

    if (transactions.length > 0) {
      lines.push(
        `Total recorded income: ${formatMoney(totalInc, primaryCurrency)}, Total recorded expenses: ${formatMoney(totalExp, primaryCurrency)}`
      );
      const topCats = Array.from(expenseByCat.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6);
      if (topCats.length > 0) {
        lines.push(
          `Top expense categories: ${topCats
            .map(([cat, sum]) => `${cat} (${formatMoney(sum, primaryCurrency)})`)
            .join(", ")}`
        );
      }
      const recentTx = transactions.slice(0, 8);
      lines.push("Recent transactions:");
      recentTx.forEach((t) => {
        lines.push(
          `- ${t.date || ""} | ${t.type === "income" ? "Income" : "Expense"} | ${t.category || "General"} | ${formatMoney(txAmt(t), primaryCurrency)} | ${t.description || t.notes || ""}`
        );
      });
    }

    // Latest business log per venture
    if (businessLogs.length > 0) {
      const latestByBiz = new Map<string, BusinessLog>();
      businessLogs.forEach((log) => {
        const key = log.businessId || log.businessName || "__default__";
        const existing = latestByBiz.get(key);
        if (!existing || log.date > existing.date) {
          latestByBiz.set(key, log);
        }
      });
      lines.push("Businesses:");
      latestByBiz.forEach((log) => {
        const getField = (f: "revenue" | "profit" | "burnRate") => {
          const origAmt = log.originalAmounts?.[f];
          const origCur = log.originalCurrencies?.[f];
          if (origAmt !== undefined && origCur) {
            return convertAmount(origAmt, origCur, primaryCurrency, rates);
          }
          return log[f] || 0;
        };
        lines.push(
          `- ${log.businessName || "Venture"} (${log.date}): Revenue ${formatMoney(
            getField("revenue"),
            primaryCurrency
          )}, Profit ${formatMoney(getField("profit"), primaryCurrency)}, Burn ${formatMoney(
            getField("burnRate"),
            primaryCurrency
          )}, Clients ${log.customers || 0}, Runway ${log.runway || 0} mo`
        );
      });
    }

    return lines.join("\n").slice(0, 2900);
  };

  const sendChatMessage = async (textOverride?: string) => {
    const content = (textOverride ?? chatInput).trim();
    if (!content || chatLoading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text: content,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    if (!textOverride) setChatInput("");
    setChatError(null);
    setChatLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency: primaryCurrency,
          messages: nextHistory.slice(-16).map((m) => ({ role: m.role, text: m.text })),
          financialData: financialContext,
          businessData: businessContext,
          recentSummary: buildRecentSummary(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.reply) {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: "assistant",
            text: data.reply,
            timestamp: new Date().toISOString(),
          },
        ]);
      } else {
        setChatError(data.error || "AI থেকে উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।");
      }
    } catch (err: any) {
      setChatError(err?.message || "কানেকশন সমস্যার কারণে উত্তর পাওয়া যায়নি।");
    } finally {
      setChatLoading(false);
    }
  };

  const clearChatHistory = () => {
    setChatMessages([]);
    setChatError(null);
    try {
      localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const generateCFODiagnostics = async () => {
    setGeneratingCfo(true);
    setCfoError(null);
    try {
      const res = await fetch("/api/ai/cfo-briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency: primaryCurrency,
          financialData: financialContext,
          businessData: businessContext,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.report) {
        setCfoBriefing(data.report);

        const scoreMatch =
          data.report.match(/Health Score:\s*(\d+)/i) ||
          data.report.match(/Performance Score:\s*(\d+)/i) ||
          data.report.match(/Score:\s*(\d+)/i);
        if (scoreMatch && scoreMatch[1]) {
          setFinancialHealthScore(parseInt(scoreMatch[1]));
        } else {
          const isLiquid = financialContext.cashAndBanks > businessContext.burnRate * 6;
          const score = Math.round(
            financialContext.savingsRate * 0.4 +
              (isLiquid ? 40 : 20) +
              (businessContext.runway >= 12 ? 20 : 10)
          );
          setFinancialHealthScore(Math.min(100, Math.max(10, score)));
        }

        const id = "cfo_" + Date.now();
        saveCollectionItem("aidecisions", {
          id,
          question: "System CFO Automated Diagnostics Briefing",
          answer: data.report,
          type: "cfo_briefing",
          timestamp: new Date().toISOString(),
        });
      } else {
        setCfoError(data.error || "Unable to run CFO diagnostics right now.");
      }
    } catch (err: any) {
      setCfoError(err?.message || "Connection error while running CFO diagnostics.");
    } finally {
      setGeneratingCfo(false);
    }
  };

  const submitDecisionEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionQuestion.trim()) return;

    setDecisionLoading(true);
    setDecisionError(null);
    try {
      const res = await fetch("/api/ai/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency: primaryCurrency,
          question: decisionQuestion,
          financialContext: {
            cash: financialContext.cashAndBanks,
            netWorth: financialContext.netWorth,
            burn: businessContext.burnRate,
          },
          questionType,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.recommendation) {
        setDecisionAnswer(data.recommendation);

        const id = "decision_" + Date.now();
        saveCollectionItem("aidecisions", {
          id,
          question: decisionQuestion,
          answer: data.recommendation,
          type: "decision",
          timestamp: new Date().toISOString(),
        });
        setDecisionQuestion("");
      } else {
        setDecisionError(data.error || "Unable to evaluate decision right now.");
      }
    } catch (err: any) {
      setDecisionError(err?.message || "Connection error while evaluating decision.");
    } finally {
      setDecisionLoading(false);
    }
  };

  const triggerDigitalTwinSimulation = async () => {
    setTwinLoading(true);
    setTwinError(null);
    try {
      const res = await fetch("/api/ai/simulate-twin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency: primaryCurrency,
          scenarios: { scalingFactor },
          currentFinancialStats: {
            netWorth: financialContext.netWorth,
            cashAndBanks: financialContext.cashAndBanks,
            investments: financialContext.investments,
            revenue: businessContext.revenue,
            profit: businessContext.profit,
            burnRate: businessContext.burnRate,
            runway: businessContext.runway,
          },
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.insights || data.projections)) {
        setTwinInsights(data.insights || "");
        if (data.projections) {
          setTwinProjections(data.projections);
        }

        const id = "twin_" + Date.now();
        const combinedText = `${data.insights || ""}\n=== JSON GRAPH DATAFEED ===\n${JSON.stringify(
          data.projections || []
        )}`;
        saveCollectionItem("aidecisions", {
          id,
          question: `Digital Twin Scaling: ${scalingFactor.replace(/_/g, " ")}`,
          answer: combinedText,
          type: "what_if",
          timestamp: new Date().toISOString(),
        });
      } else {
        setTwinError(data.error || "Unable to run simulation right now.");
      }
    } catch (err: any) {
      setTwinError(err?.message || "Connection error while running simulation.");
    } finally {
      setTwinLoading(false);
    }
  };

  const maxTwinValue =
    twinProjections.length > 0
      ? Math.max(
          1,
          ...twinProjections.map((p) =>
            Math.max(p.conservative || 0, p.realistic || 0, p.aggressive || 0)
          )
        )
      : 1;

  return (
    <div id="cfo-intelligence-pane" className="space-y-5 sm:space-y-6 w-full pb-8 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.85rem,5.2vw,2.35rem)] font-bold tracking-[-0.032em] leading-[1.06] text-ink">
            AI CFO Advisor
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            যে কোনো প্রশ্ন করুন—সব উত্তর পাবেন{" "}
            <strong className="text-ink font-semibold">বাংলায়</strong> ও{" "}
            <strong className="text-ink font-semibold">
              {activeCurrency.code} ({activeCurrency.symbol})
            </strong>{" "}
            হিসাবে।
          </p>
        </div>

        {/* Segmented Tab Control */}
        <div className="inline-flex bg-sage-soft p-1 rounded-2xl w-full sm:w-auto self-start overflow-x-auto max-w-full no-scrollbar">
          {[
            { id: "chat" as const, label: "AI Chat", icon: MessageSquare },
            { id: "cfo" as const, label: "CFO Audit", icon: Sparkles },
            { id: "decision" as const, label: "Decisions", icon: Scale },
            { id: "twin" as const, label: "Digital Twin", icon: TrendingUp },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-ink text-card"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <tab.icon size={13} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main AI Workspace */}
        <div className="lg:col-span-2 space-y-5 min-w-0">
          {/* TAB 0: BUILT-IN OPEN AI CHAT ASSISTANT */}
          {activeTab === "chat" && (
            <div className="os-card-white p-4 sm:p-6 flex flex-col min-h-[520px] max-h-[74vh] min-w-0 overflow-hidden">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-divider shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-sage flex items-center justify-center text-ink shrink-0">
                    <Sparkles size={17} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[16px] font-semibold text-ink truncate">
                      Nihab's AI Assistant
                    </h2>
                    <p className="text-[11.5px] text-ink-secondary truncate">
                      বাংলায় উত্তর দেয় · অর্থনীতি, বিজনেস বা যে কোনো বিষয়ে জিজ্ঞেস করুন
                    </p>
                  </div>
                </div>
                {chatMessages.length > 0 && (
                  <button
                    type="button"
                    onClick={clearChatHistory}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sage-soft hover:bg-sage text-ink-secondary hover:text-ink text-xs font-medium transition-colors cursor-pointer shrink-0"
                    title="নতুন চ্যাট শুরু করুন"
                  >
                    <Trash2 size={13} />
                    <span>নতুন চ্যাট</span>
                  </button>
                )}
              </div>

              {/* Messages Stream */}
              <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1 custom-scrollbar">
                {chatMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-8 px-2 space-y-5">
                    <div className="space-y-1.5 max-w-md">
                      <h3 className="text-[16px] font-semibold text-ink">
                        কীভাবে সাহায্য করতে পারি, নিহাব?
                      </h3>
                      <p className="text-xs text-ink-secondary leading-relaxed">
                        শুধু অডিট নয়—আয়-ব্যয়, বাজেট, ইনভেস্টমেন্ট, বিজনেস আইডিয়া, হিসাব কিংবা যে কোনো সাধারণ প্রশ্ন সরাসরি লিখুন।
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-lg">
                      {STARTER_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => sendChatMessage(prompt)}
                          className="os-row-sage px-3.5 py-3 text-left text-xs font-medium text-ink cursor-pointer leading-snug"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  chatMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm break-words ${
                          msg.role === "user"
                            ? "bg-ink text-card rounded-br-md"
                            : "bg-input text-ink rounded-bl-md"
                        }`}
                      >
                        {msg.role === "user" ? (
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                        ) : (
                          <SimpleMarkdown text={msg.text} />
                        )}
                      </div>
                    </div>
                  ))
                )}

                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-input text-ink-secondary rounded-2xl rounded-bl-md px-4 py-3 text-xs font-medium flex items-center gap-2">
                      <RefreshCw size={13} className="animate-spin text-ink" />
                      <span>বাংলায় উত্তর লিখছে...</span>
                    </div>
                  </div>
                )}

                {chatError && !chatLoading && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-negative-bg text-negative text-xs font-medium leading-relaxed">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{chatError}</span>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              {/* Chat Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendChatMessage();
                }}
                className="pt-3 border-t border-divider flex items-end gap-2 shrink-0"
              >
                <textarea
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendChatMessage();
                    }
                  }}
                  placeholder="বাংলা, Banglish বা English-এ যা খুশি জিজ্ঞেস করুন..."
                  rows={1}
                  className="os-input flex-1 py-3 px-4 text-sm resize-none min-h-[46px] max-h-32 leading-snug"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  aria-label="Send message"
                  className="os-btn-primary w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Send size={17} />
                </button>
              </form>
            </div>
          )}

          {/* TAB 1: CFO AUDIT */}
          {activeTab === "cfo" && (
            <div className="os-card-white p-4 sm:p-6 space-y-5 sm:space-y-6 min-w-0 overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-[17px] font-semibold text-ink">
                    Automated CFO Capital Audit
                  </h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Analyzes net worth, savings rate, investments, and business MRR.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={generateCFODiagnostics}
                  disabled={generatingCfo}
                  className="os-btn-primary px-5 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
                >
                  <RefreshCw size={14} className={generatingCfo ? "animate-spin" : ""} />
                  <span>{generatingCfo ? "Analyzing..." : "Trigger Audit"}</span>
                </button>
              </div>

              {cfoError && !generatingCfo && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-negative-bg text-negative text-xs font-medium leading-relaxed">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{cfoError}</span>
                </div>
              )}

              {generatingCfo && (
                <div className="os-card-sage-soft py-14 px-6 flex flex-col items-center justify-center text-center space-y-3">
                  <RefreshCw className="animate-spin text-ink" size={22} />
                  <p className="text-sm font-medium text-ink">
                    Reviewing cash reserves, investments, and business burn rate...
                  </p>
                </div>
              )}

              {!generatingCfo && !cfoBriefing && (
                <div className="os-card-sage-soft py-14 px-6 text-center space-y-2">
                  <Cpu size={28} className="text-ink-muted mx-auto mb-1" />
                  <h3 className="text-sm font-semibold text-ink">No audit generated yet</h3>
                  <p className="text-xs text-ink-secondary max-w-sm mx-auto">
                    Trigger an audit above to receive a tailored review of your financial portfolio and business allocation.
                  </p>
                </div>
              )}

              {cfoBriefing && !generatingCfo && (
                <div className="space-y-5">
                  {financialHealthScore !== null && (
                    <div className="os-card-sage p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4 min-w-0 overflow-hidden">
                      <div>
                        <span className="text-xs font-medium text-ink-secondary block">
                          Master Health Index
                        </span>
                        <span className="os-kpi text-[clamp(1.75rem,5.2vw,2.15rem)] text-ink mt-0.5 block">
                          {financialHealthScore}
                          <span className="text-sm text-ink-muted font-normal"> / 100</span>
                        </span>
                      </div>
                      <div className="w-full min-[380px]:w-28 h-2.5 bg-track rounded-full overflow-hidden">
                        <div
                          className="h-full bg-ink rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, financialHealthScore))}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="bg-input p-4 sm:p-5 rounded-2xl max-h-[500px] overflow-y-auto overflow-x-auto break-words custom-scrollbar">
                    <SimpleMarkdown text={cfoBriefing} />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DECISION MATRIX */}
          {activeTab === "decision" && (
            <div className="space-y-5">
              <div className="os-card-white p-6 space-y-5">
                <div>
                  <h2 className="text-[17px] font-semibold text-ink">
                    Consult Financial Decision
                  </h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Evaluate opportunity cost and runway impact before committing capital.
                  </p>
                </div>

                <form onSubmit={submitDecisionEvaluation} className="space-y-4 text-sm">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-ink-secondary">
                      Decision Category
                    </label>
                    <select
                      value={questionType}
                      onChange={(e) => setQuestionType(e.target.value)}
                      className="os-input w-full py-2.5 px-3.5 text-sm font-medium cursor-pointer"
                    >
                      <option value="investment_expansion">
                        Investments (Crypto, stocks, property allocation)
                      </option>
                      <option value="expense_audit">
                        Liability Outlay (Subscriptions, tools, hardware)
                      </option>
                      <option value="business_scaling">
                        Business Scaling (Hiring, outsourcing, marketing)
                      </option>
                      <option value="luxury_lifestyle_spend">
                        Lifestyle Spending (Vehicles, travel, upgrades)
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-ink-secondary">
                      Question or Scenario
                    </label>
                    <textarea
                      required
                      value={decisionQuestion}
                      onChange={(e) => setDecisionQuestion(e.target.value)}
                      placeholder={`e.g., Should I upgrade my workstation for ${activeCurrency.symbol}${
                        primaryCurrency === "BDT" ? "150,000" : "3,500"
                      } or keep the cash in liquid reserves?`}
                      rows={3}
                      className="os-input w-full py-3 px-3.5 text-sm resize-y"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={decisionLoading}
                      className="os-btn-primary px-5 py-2.5 text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {decisionLoading ? (
                        <>
                          <RefreshCw size={14} className="animate-spin" />
                          <span>Evaluating...</span>
                        </>
                      ) : (
                        <>
                          <span>Audit Opportunity Cost</span>
                          <ChevronRight size={15} />
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {decisionError && !decisionLoading && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-negative-bg text-negative text-xs font-medium leading-relaxed">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{decisionError}</span>
                  </div>
                )}
              </div>

              {decisionAnswer && (
                <div className="os-card-white p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Cpu size={16} className="text-ink" />
                    <h3 className="text-[15px] font-semibold text-ink">
                      Decision Recommendation
                    </h3>
                  </div>
                  <div className="bg-input p-5 rounded-2xl max-h-[420px] overflow-y-auto custom-scrollbar">
                    <SimpleMarkdown text={decisionAnswer} />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DIGITAL TWIN */}
          {activeTab === "twin" && (
            <div className="space-y-5">
              <div className="os-card-white p-6 space-y-5">
                <div>
                  <h2 className="text-[17px] font-semibold text-ink">
                    Digital Twin Scenario Architect
                  </h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Simulate 1, 3, and 5-year compounding outcomes from today's baseline.
                  </p>
                </div>

                <div className="space-y-4 text-sm">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-ink-secondary">
                      What-If Multiplier Scenario
                    </label>
                    <select
                      value={scalingFactor}
                      onChange={(e) => setScalingFactor(e.target.value)}
                      className="os-input w-full py-2.5 px-3.5 text-sm font-medium cursor-pointer"
                    >
                      <option value="mrr_double">
                        Business doubles monthly recurring revenue next year
                      </option>
                      <option value="mrr_flat_expenses_halved">
                        Revenues remain flat while operating expenses are halved
                      </option>
                      <option value="aggressive_crypto_scaleup">
                        Investment allocation achieves 3x capital amplification
                      </option>
                      <option value="reinvest_profits">
                        All monthly business profits are reinvested into growth
                      </option>
                    </select>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={triggerDigitalTwinSimulation}
                      disabled={twinLoading}
                      className="os-btn-primary px-5 py-2.5 text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {twinLoading ? (
                        <>
                          <RefreshCw size={14} className="animate-spin" />
                          <span>Running Projections...</span>
                        </>
                      ) : (
                        <>
                          <span>Scale Growth Trajectories</span>
                          <ChevronRight size={15} />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {twinError && !twinLoading && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-negative-bg text-negative text-xs font-medium leading-relaxed">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{twinError}</span>
                  </div>
                )}
              </div>

              {(twinInsights || twinProjections.length > 0) && (
                <div className="os-card-white p-6 space-y-6">
                  {twinProjections.length > 0 && (
                    <div className="space-y-4">
                      <h3 className="text-[15px] font-semibold text-ink">
                        Compound Asset Projections (1, 3, 5 Years)
                      </h3>

                      {/* Signature rounded capsule bar tracks */}
                      <div className="os-card-sage p-3.5 sm:p-5 flex items-end justify-around gap-2 sm:gap-4 h-44 sm:h-52">
                        {twinProjections.map((proj, idx) => {
                          const consHeight = Math.max(
                            6,
                            ((proj.conservative || 0) / maxTwinValue) * 100
                          );
                          const realHeight = Math.max(
                            6,
                            ((proj.realistic || 0) / maxTwinValue) * 100
                          );
                          const aggHeight = Math.max(
                            6,
                            ((proj.aggressive || 0) / maxTwinValue) * 100
                          );

                          return (
                            <div
                              key={idx}
                              className="flex-1 min-w-0 flex flex-col items-center gap-2 h-full"
                            >
                              <div className="w-full flex items-end justify-center gap-1.5 sm:gap-2 flex-1">
                                <div
                                  className="w-2.5 sm:w-4 h-full bg-track rounded-full overflow-hidden flex items-end"
                                  title={`Year ${proj.year} Conservative: ${formatMoney(
                                    proj.conservative || 0,
                                    primaryCurrency
                                  )}`}
                                >
                                  <div
                                    className="w-full bg-ink-muted rounded-full transition-all duration-500"
                                    style={{ height: `${consHeight}%` }}
                                  />
                                </div>
                                <div
                                  className="w-2.5 sm:w-4 h-full bg-track rounded-full overflow-hidden flex items-end"
                                  title={`Year ${proj.year} Realistic: ${formatMoney(
                                    proj.realistic || 0,
                                    primaryCurrency
                                  )}`}
                                >
                                  <div
                                    className="w-full bg-ink-secondary rounded-full transition-all duration-500"
                                    style={{ height: `${realHeight}%` }}
                                  />
                                </div>
                                <div
                                  className="w-2.5 sm:w-4 h-full bg-track rounded-full overflow-hidden flex items-end"
                                  title={`Year ${proj.year} Aggressive: ${formatMoney(
                                    proj.aggressive || 0,
                                    primaryCurrency
                                  )}`}
                                >
                                  <div
                                    className="w-full bg-ink rounded-full transition-all duration-500"
                                    style={{ height: `${aggHeight}%` }}
                                  />
                                </div>
                              </div>
                              <span className="text-[11px] sm:text-xs font-medium text-ink-secondary tabular-nums whitespace-nowrap">
                                Year {proj.year}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex justify-center flex-wrap gap-5 text-xs text-ink-secondary">
                        <span className="inline-flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-ink-muted" />
                          Conservative
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-ink-secondary" />
                          Realistic
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-ink" />
                          Aggressive
                        </span>
                      </div>
                    </div>
                  )}

                  {twinInsights && (
                    <div className="space-y-3">
                      <h3 className="text-[15px] font-semibold text-ink">
                        Portfolio Forecast Review
                      </h3>
                      <div className="bg-input p-5 rounded-2xl max-h-[320px] overflow-y-auto custom-scrollbar">
                        <SimpleMarkdown text={twinInsights} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Consultation Archives */}
        <div>
          <div className="os-card-white p-5 sm:p-6 lg:sticky lg:top-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold text-ink">Archives</h2>
                <span className="text-xs font-semibold bg-ink text-card px-2 py-0.5 rounded-full tabular-nums">
                  {decisionLogs.length}
                </span>
              </div>
              <ListRestart size={16} className="text-ink-muted" />
            </div>

            {decisionLogs.length === 0 ? (
              <p className="py-10 text-center text-xs text-ink-muted">
                No consultations saved yet.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar">
                {decisionLogs.map((log) => (
                  <button
                    key={log.id}
                    type="button"
                    onClick={() => {
                      if (log.type === "cfo_briefing") {
                        setActiveTab("cfo");
                        setCfoBriefing(log.answer);
                      } else if (log.type === "decision") {
                        setActiveTab("decision");
                        setDecisionAnswer(log.answer);
                      } else if (log.type === "what_if") {
                        setActiveTab("twin");
                        setTwinInsights(log.answer.split("=== JSON")[0]);
                        try {
                          const jsonPart = log.answer.split("=== JSON GRAPH DATAFEED ===\n")[1];
                          if (jsonPart) setTwinProjections(JSON.parse(jsonPart));
                        } catch {
                          // ignore malformed JSON
                        }
                      }
                    }}
                    className="os-row-sage w-full p-3.5 text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-semibold bg-card text-ink px-2 py-0.5 rounded-full capitalize">
                        {log.type.replace("_", " ")}
                      </span>
                      <span className="text-[11px] text-ink-muted tabular-nums">
                        {new Date(log.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-ink line-clamp-2 leading-snug">
                      {log.question}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
