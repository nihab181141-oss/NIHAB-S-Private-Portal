/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { db, OperationType, handleFirestoreError } from "../firebase";
import { collection, doc, setDoc, onSnapshot, query, orderBy, limit } from "firebase/firestore";
import { AIDecisionLog } from "../types";
import { 
  PlusCircle, 
  RefreshCw, 
  Cpu, 
  HelpCircle, 
  TrendingUp, 
  AlertTriangle, 
  Sliders, 
  FileText,
  BadgeAlert,
  ListRestart,
  Heart,
  ChevronRight,
  TrendingDown
} from "lucide-react";
import { motion } from "motion/react";

interface CFOAdvisorProps {
  userId: string;
  financialContext: {
    cashAndBanks: number;
    investments: number;
    receivables: number;
    liabilities: number;
    netWorth: number;
    savingsRate: number;
    remainingBudget: number;
  };
  lifeContext: {
    avgStudy: number;
    productivity: number;
    disciplineSummary: string;
  };
  businessContext: {
    revenue: number;
    profit: number;
    burnRate: number;
    runway: number;
    customers: number;
  };
}

// Simple fast custom regex markdown formatter component to render server markdown perfectly in React v19
interface SimpleMarkdownProps {
  text: string;
}

function SimpleMarkdown({ text }: SimpleMarkdownProps) {
  if (!text) return null;

  // Split lines
  const lines = text.split("\n");
  
  return (
    <div className="space-y-2.5 text-neutral-600 dark:text-neutral-300 font-sans text-sm leading-relaxed text-left">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        
        // Headers
        if (trimmed.startsWith("###")) {
          return (
            <h4 key={idx} className="text-sm font-bold font-sans uppercase tracking-wider text-neutral-800 dark:text-neutral-200 mt-4 mb-2">
              {trimmed.replace("###", "").trim()}
            </h4>
          );
        }
        if (trimmed.startsWith("##")) {
          return (
            <h3 key={idx} className="text-base font-bold text-neutral-900 dark:text-white border-b border-neutral-100 dark:border-neutral-850 pb-1.5 mt-5 mb-2.5">
              {trimmed.replace("##", "").trim()}
            </h3>
          );
        }
        if (trimmed.startsWith("#")) {
          return (
            <h2 key={idx} className="text-lg font-extrabold text-neutral-950 dark:text-white mt-6 mb-3 font-sans">
              {trimmed.replace("#", "").trim()}
            </h2>
          );
        }

        // Bullets
        if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
          const content = trimmed.substring(1).trim();
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-2 text-neutral-600 dark:text-neutral-300">
              <span className="text-neutral-400 dark:text-neutral-500 mt-1 shrink-0">•</span>
              <span>{parseInlineFormatting(content)}</span>
            </div>
          );
        }

        // Numbered list
        const numMatch = trimmed.match(/^(\d+)\.\s(.*)/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-2 text-neutral-600 dark:text-neutral-300">
              <span className="font-mono text-neutral-500 font-semibold shrink-0">{numMatch[1]}.</span>
              <span>{parseInlineFormatting(numMatch[2])}</span>
            </div>
          );
        }

        // Standard paragraph
        if (trimmed) {
          return <p key={idx}>{parseInlineFormatting(trimmed)}</p>;
        }

        return <div key={idx} className="h-2" />;
      })}
    </div>
  );
}

function parseInlineFormatting(text: string) {
  // Simple regex to parse **bold** and `code` formatting
  const boldRegex = /\*\*(.*?)\*\*/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = boldRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }
    parts.push(<strong key={match.index} className="text-neutral-900 dark:text-white font-extrabold">{match[1]}</strong>);
    lastIndex = boldRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

export default function CFOAdvisor({ 
  userId, 
  financialContext, 
  lifeContext, 
  businessContext 
}: CFOAdvisorProps) {
  const [activeTab, setActiveTab] = useState<"cfo" | "decision" | "twin">("cfo");
  const [decisionLogs, setDecisionLogs] = useState<AIDecisionLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  // AI CFO State
  const [cfoBriefing, setCfoBriefing] = useState<string>("");
  const [generatingCfo, setGeneratingCfo] = useState(false);
  const [financialHealthScore, setFinancialHealthScore] = useState<number | null>(null);

  // Decision state
  const [decisionQuestion, setDecisionQuestion] = useState("");
  const [decisionAnswer, setDecisionAnswer] = useState("");
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [questionType, setQuestionType] = useState("investment_expansion");

  // Digital Twin state
  const [twinInsights, setTwinInsights] = useState("");
  const [twinProjections, setTwinProjections] = useState<any[]>([]);
  const [twinLoading, setTwinLoading] = useState(false);
  const [scalingFactor, setScalingFactor] = useState("mrr_double");

  const collPath = `users/${userId}/aidecisions`;

  // Sync decision historical logs
  useEffect(() => {
    setLoadingHistory(true);
    const q = query(
      collection(db, "users", userId, "aidecisions"), 
      orderBy("timestamp", "desc"), 
      limit(20)
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: AIDecisionLog[] = [];
      snapshot.forEach((docSnap) => {
        items.push({ id: docSnap.id, ...docSnap.data() } as AIDecisionLog);
      });
      setDecisionLogs(items);
      setLoadingHistory(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, collPath);
    });

    return () => unsubscribe();
  }, [userId]);

  // Auto-populate latest briefing, decision, and simulation on load
  useEffect(() => {
    if (decisionLogs.length > 0) {
      const latestBriefing = decisionLogs.find(l => l.type === "cfo_briefing");
      if (latestBriefing && !cfoBriefing) {
        setCfoBriefing(latestBriefing.answer);
        const scoreMatch = latestBriefing.answer.match(/Health Score:\s*(\d+)/i) || 
                           latestBriefing.answer.match(/Performance Score:\s*(\d+)/i) || 
                           latestBriefing.answer.match(/Score:\s*(\d+)/i);
        if (scoreMatch && scoreMatch[1]) {
          setFinancialHealthScore(parseInt(scoreMatch[1]));
        }
      }

      const latestDecision = decisionLogs.find(l => l.type === "decision");
      if (latestDecision && !decisionAnswer) {
        setDecisionAnswer(latestDecision.answer);
      }

      const latestTwin = decisionLogs.find(l => l.type === "what_if");
      if (latestTwin && !twinInsights) {
        setTwinInsights(latestTwin.answer.split("=== JSON")[0]);
        try {
          const jsonPart = latestTwin.answer.split("=== JSON GRAPH DATAFEED ===\n")[1];
          if (jsonPart) setTwinProjections(JSON.parse(jsonPart));
        } catch (e) {}
      }
    }
  }, [decisionLogs]);

  // Run AI CFO algorithm
  const generateCFODiagnostics = async () => {
    setGeneratingCfo(true);
    setCfoBriefing("");
    setFinancialHealthScore(null);
    try {
      const res = await fetch("/api/ai/cfo-briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          financialData: financialContext,
          lifeData: lifeContext,
          businessData: businessContext
        })
      });
      
      const data = await res.json();
      if (res.ok) {
        setCfoBriefing(data.report);
        
        // Extract calculated score if present in response
        const scoreMatch = data.report.match(/Health Score:\s*(\d+)/i) || data.report.match(/Performance Score:\s*(\d+)/i) || data.report.match(/Score:\s*(\d+)/i);
        if (scoreMatch && scoreMatch[1]) {
          setFinancialHealthScore(parseInt(scoreMatch[1]));
        } else {
          // Fallback algorithm run based on liquid cash safety multiple
          const isLiquid = financialContext.cashAndBanks > (businessContext.burnRate * 6);
          const score = Math.round(
            (financialContext.savingsRate * 0.4) + 
            (isLiquid ? 40 : 20) + 
            (businessContext.runway >= 12 ? 20 : 10)
          );
          setFinancialHealthScore(Math.min(100, Math.max(10, score)));
        }

        // Persistent save to AI Consult logs
        const id = "cfo_" + Date.now();
        await setDoc(doc(db, "users", userId, "aidecisions", id), {
          id,
          question: "System CFO Automated Diagnostics Briefing",
          answer: data.report,
          type: "cfo_briefing",
          timestamp: new Date().toISOString()
        });
      } else {
        throw new Error(data.error || "System CFO diagnostics failure.");
      }
    } catch (err: any) {
      console.error(err);
      setCfoBriefing(`DEPLOY ERROR: ${err.message || "Failed to trigger AI advisor connection."}`);
    } finally {
      setGeneratingCfo(false);
    }
  };

  // Run Decision Intelligence
  const submitDecisionEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionQuestion.trim()) return;

    setDecisionLoading(true);
    setDecisionAnswer("");
    try {
      const res = await fetch("/api/ai/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: decisionQuestion,
          financialContext: {
            cash: financialContext.cashAndBanks,
            netWorth: financialContext.netWorth,
            burn: businessContext.burnRate
          },
          questionType
        })
      });

      const data = await res.json();
      if (res.ok) {
        setDecisionAnswer(data.recommendation);

        // Persistent save to Firestore history logs
        const id = "decision_" + Date.now();
        await setDoc(doc(db, "users", userId, "aidecisions", id), {
          id,
          question: decisionQuestion,
          answer: data.recommendation,
          type: "decision",
          timestamp: new Date().toISOString()
        });
        setDecisionQuestion("");
      } else {
        throw new Error(data.error || "Simulated feedback failed.");
      }
    } catch (err: any) {
      console.error(err);
      setDecisionAnswer(`DEPLOY ERROR: ${err.message || "Connection refused."}`);
    } finally {
      setDecisionLoading(false);
    }
  };

  // Run Digital Twin projection Simulation
  const triggerDigitalTwinSimulation = async () => {
    setTwinLoading(true);
    setTwinInsights("");
    setTwinProjections([]);
    try {
      const res = await fetch("/api/ai/digital-twin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scalingFactor,
          context: {
            financial: financialContext,
            life: lifeContext,
            business: businessContext
          }
        })
      });

      const data = await res.json();
      if (res.ok) {
        setTwinInsights(data.insights);
        if (data.projections) {
          setTwinProjections(data.projections);
        }

        // Combine to one Firestore log
        const id = "twin_" + Date.now();
        const combinedText = `${data.insights}\n=== JSON GRAPH DATAFEED ===\n${JSON.stringify(data.projections || [])}`;
        await setDoc(doc(db, "users", userId, "aidecisions", id), {
          id,
          question: `Digital Twin Scaling: ${scalingFactor.replace(/_/g, " ")}`,
          answer: combinedText,
          type: "what_if",
          timestamp: new Date().toISOString()
        });
      } else {
        throw new Error(data.error || "Simulation error.");
      }
    } catch (err: any) {
      console.error(err);
      setTwinInsights(`DEPLOY ERROR: ${err.message || "Could not spin up simulation container."}`);
    } finally {
      setTwinLoading(false);
    }
  };

  return (
    <div id="cfo-intelligence-pane" className="grid grid-cols-1 lg:grid-cols-3 gap-8 text-neutral-800 dark:text-neutral-200 font-sans text-left animate-fade-in max-w-5xl mx-auto pb-12">
      
      {/* Middle Workspace: AI Engine tabs */}
      <div className="lg:col-span-2 space-y-8">
        
        {/* Navigation Selector Tabs */}
        <div className="flex border-b border-neutral-150 dark:border-neutral-850 gap-6">
          <button
            onClick={() => setActiveTab("cfo")}
            className={`pb-2.5 text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer relative ${
              activeTab === "cfo" 
                ? "text-neutral-900 dark:text-white" 
                : "text-neutral-400 dark:text-neutral-500 hover:text-neutral-600"
            }`}
          >
            AI CFO Diagnostic
            {activeTab === "cfo" && <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-neutral-900 dark:bg-white" />}
          </button>
          
          <button
            onClick={() => setActiveTab("decision")}
            className={`pb-2.5 text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer relative ${
              activeTab === "decision" 
                ? "text-neutral-900 dark:text-white" 
                : "text-neutral-400 dark:text-neutral-500 hover:text-neutral-600"
            }`}
          >
            Decision Matrix
            {activeTab === "decision" && <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-neutral-900 dark:bg-white" />}
          </button>

          <button
            onClick={() => setActiveTab("twin")}
            className={`pb-2.5 text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer relative ${
              activeTab === "twin" 
                ? "text-neutral-900 dark:text-white" 
                : "text-neutral-400 dark:text-neutral-500 hover:text-neutral-600"
            }`}
          >
            Digital Twin Simulation
            {activeTab === "twin" && <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-neutral-900 dark:bg-white" />}
          </button>
        </div>

        {/* TAB 1: AI CFO BRIEFING */}
        {activeTab === "cfo" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_12px_rgb(0,0,0,0.01)] text-left">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-white font-sans">Automated CFO Capital Audit</h3>
                  <p className="text-[10px] text-neutral-400 dark:text-neutral-500 font-mono mt-0.5">RUNS DIAGNOSTICS AGAINST NET WORTH + LIFE METRICS + BUSINESS MRR</p>
                </div>
                <button
                  onClick={generateCFODiagnostics}
                  disabled={generatingCfo}
                  className="bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-white font-semibold text-xs py-2 px-4 rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 transition-all border border-transparent dark:border-neutral-700/50"
                >
                  <RefreshCw className={`shrink-0 ${generatingCfo ? "animate-spin" : ""}`} size={12} />
                  <span>{generatingCfo ? "Analyzing Assets..." : "Trigger Audit"}</span>
                </button>
              </div>

              {generatingCfo && (
                <div className="py-20 flex flex-col items-center justify-center space-y-3.5 text-neutral-400">
                  <RefreshCw className="animate-spin text-neutral-400" size={24} />
                  <span className="text-[10px] text-neutral-450 dark:text-neutral-505 font-mono text-center max-w-xs leading-normal">
                    CFO ENUMERATING TAX LOGS, BURN-RATES AND PRODUCTIVITY PATTERNS...
                  </span>
                </div>
              )}

              {!generatingCfo && !cfoBriefing && (
                <div className="py-20 text-center space-y-4">
                  <BadgeAlert size={32} className="text-neutral-300 dark:text-neutral-700 mx-auto" />
                  <div className="max-w-xs mx-auto">
                    <h3 className="text-xs font-semibold uppercase tracking-wider font-mono mb-1 text-neutral-550 dark:text-neutral-400">Audit Not Triggered</h3>
                    <p className="text-xs text-neutral-400 dark:text-neutral-500">
                      Let your AI CFO analyze active capital allocation profiles by triggering an audit above.
                    </p>
                  </div>
                </div>
              )}

              {cfoBriefing && !generatingCfo && (
                <div className="space-y-6">
                  {financialHealthScore !== null && (
                    <div className="bg-neutral-50 dark:bg-neutral-950/20 border border-neutral-150 dark:border-neutral-850 rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-500 uppercase block">Calculated Master Health Index</span>
                        <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 block mt-1">{financialHealthScore} / 100</span>
                      </div>
                      {/* Ring score loader */}
                      <div className="w-12 h-12 rounded-full border-2 border-neutral-200 dark:border-neutral-800 flex items-center justify-center relative overflow-hidden bg-white dark:bg-neutral-900 shrink-0">
                        <div className="absolute inset-0 bg-emerald-500/10" style={{ height: `${financialHealthScore}%`, top: `${100 - financialHealthScore}%` }} />
                        <span className="text-xs font-bold font-mono text-emerald-700 dark:text-emerald-400 relative z-10">{financialHealthScore}%</span>
                      </div>
                    </div>
                  )}

                  <div className="p-5 bg-neutral-50 dark:bg-neutral-950/10 rounded-2xl border border-neutral-150 dark:border-neutral-850 max-h-[500px] overflow-y-auto custom-scrollbar">
                    <SimpleMarkdown text={cfoBriefing} />
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* TAB 2: AI DECISION ENGINE */}
        {activeTab === "decision" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Input Form card */}
            <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_12px_rgb(0,0,0,0.01)] text-left">
              <h2 className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-white border-b border-neutral-100 dark:border-neutral-850 pb-3 mb-4 font-sans">
                Consult Financial Decision
              </h2>

              <form onSubmit={submitDecisionEvaluation} className="space-y-4 text-xs font-sans">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">Decision Category</label>
                  <select
                    value={questionType}
                    onChange={(e) => setQuestionType(e.target.value)}
                    className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-white rounded-xl py-3 px-3 text-xs focus:border-neutral-400 outline-none cursor-pointer font-semibold"
                  >
                    <option value="investment_expansion">Investments (Crypto, Stock allotments, Property purchase)</option>
                    <option value="expense_audit">Liability Outlay (SaaS subscriptions, dev tools, workspace hardware)</option>
                    <option value="business_scaling">Business Scaling (Hiring, outsourcing, expansion marketing)</option>
                    <option value="luxury_lifestyle_spend">Lifestyle Spending (Vehicles, travel overlays, premium items)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">Your Question / Scenario</label>
                  <textarea
                    required
                    value={decisionQuestion}
                    onChange={(e) => setDecisionQuestion(e.target.value)}
                    placeholder="e.g., Should I buy the MacBook Pro M3 Max for $4,500, or allocate it to BNB crypto node instead? Evaluate runway impact."
                    rows={3}
                    className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl py-3 px-3.5 text-neutral-800 dark:text-white focus:border-neutral-400 outline-none text-xs font-medium"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={decisionLoading}
                    className="bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-white font-semibold py-2.5 px-6 rounded-xl uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 transition-all border border-transparent dark:border-neutral-700/50"
                  >
                    {decisionLoading ? (
                      <>
                        <RefreshCw className="animate-spin text-white" size={12} />
                        <span>Simulating Impact...</span>
                      </>
                    ) : (
                      <>
                        <span>Audit Opportunity Cost</span>
                        <ChevronRight size={13} className="text-white" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Response Card */}
            {decisionAnswer && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_12px_rgb(0,0,0,0.01)] text-left"
              >
                <div className="flex items-center gap-1.5 border-b border-neutral-100 dark:border-neutral-850 pb-3 mb-4 text-neutral-800 dark:text-neutral-200">
                  <Cpu size={14} className="text-neutral-450" />
                  <span className="text-[10px] font-mono uppercase tracking-wider font-bold">AI Decision Analysis response</span>
                </div>
                <div className="p-5 bg-neutral-50 dark:bg-neutral-950/10 rounded-2xl border border-neutral-150 dark:border-neutral-850 max-h-[400px] overflow-y-auto custom-scrollbar">
                  <SimpleMarkdown text={decisionAnswer} />
                </div>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* TAB 3: DIGITAL TWIN SIMULATOR */}
        {activeTab === "twin" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Simulation controls */}
            <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_12px_rgb(0,0,0,0.01)] text-left">
              <h2 className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-white border-b border-neutral-100 dark:border-neutral-850 pb-3 mb-4 font-sans">
                Digital Twin Scenario Architect
              </h2>

              <div className="space-y-4 text-xs font-sans">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">What If Multiplier Scenario</label>
                  <select
                    value={scalingFactor}
                    onChange={(e) => setScalingFactor(e.target.value)}
                    className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-850 dark:text-white rounded-xl py-3 px-3 text-xs focus:border-neutral-400 outline-none cursor-pointer font-semibold"
                  >
                    <option value="mrr_double">If business double monthly recurring revenues next year</option>
                    <option value="mrr_flat_expenses_halved">If revenues remain flat but operating expenses halved</option>
                    <option value="study_gym_streak">If study streaks and workout metrics hit 95% consistency</option>
                    <option value="aggressive_crypto_scaleup">If crypto outlay yields 3x capital amplification</option>
                  </select>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={triggerDigitalTwinSimulation}
                    disabled={twinLoading}
                    className="bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-white font-semibold py-2.5 px-6 rounded-xl uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 transition-all border border-transparent dark:border-neutral-700/50"
                  >
                    {twinLoading ? (
                      <>
                        <RefreshCw className="animate-spin text-white" size={12} />
                        <span>Running Projections...</span>
                      </>
                    ) : (
                      <>
                        <span>Scale Growth Trajectories</span>
                        <ChevronRight size={13} className="text-white" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Render Trajectory Projections and Graphs */}
            {(twinInsights || twinProjections.length > 0) && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 space-y-6 shadow-[0_4px_12px_rgb(0,0,0,0.01)] text-left"
              >
                {/* SVG Line Graph */}
                {twinProjections.length > 0 && (
                  <div>
                    <h3 className="text-[10px] font-mono uppercase tracking-widest text-neutral-400 dark:text-neutral-500 mb-4 text-left font-bold">Compound Asset Projections (1, 3, 5 Years)</h3>
                    
                    <div className="w-full h-48 bg-neutral-50 dark:bg-neutral-950/10 rounded-2xl border border-neutral-150 dark:border-neutral-850 p-4 relative flex items-end justify-between overflow-hidden gap-1.5">
                      {/* Scenario graph bars overlay */}
                      {twinProjections.map((proj, idx) => {
                        const maxValue = Math.max(...twinProjections.map(p => Math.max(p.conservative, p.realistic, p.aggressive)));
                        const consHeight = (proj.conservative / maxValue) * 100;
                        const realHeight = (proj.realistic / maxValue) * 100;
                        const aggHeight = (proj.aggressive / maxValue) * 100;

                        return (
                          <div key={idx} className="flex-1 flex flex-col justify-end items-center h-full relative z-10">
                            {/* Graphic bars side-by-side inside year column */}
                            <div className="w-full flex items-end justify-center h-32 gap-1.5">
                              {/* Conservative bar */}
                              <div 
                                style={{ height: `${consHeight}%` }} 
                                className="w-3 rounded-t-sm bg-neutral-300 dark:bg-neutral-700 hover:bg-neutral-400 dark:hover:bg-neutral-600 transition-all pointer-events-auto" 
                                title={`Year ${proj.year} Cons: $${proj.conservative.toLocaleString()}`}
                              />
                              {/* Realistic bar */}
                              <div 
                                style={{ height: `${realHeight}%` }} 
                                className="w-3 rounded-t-sm bg-neutral-400 dark:bg-neutral-500 hover:bg-neutral-500 dark:hover:bg-neutral-400 transition-all pointer-events-auto" 
                                title={`Year ${proj.year} Real: $${proj.realistic.toLocaleString()}`}
                              />
                              {/* Aggressive bar */}
                              <div 
                                style={{ height: `${aggHeight}%` }} 
                                className="w-3 rounded-t-sm bg-emerald-500 hover:bg-emerald-600 transition-all pointer-events-auto" 
                                title={`Year ${proj.year} Agg: $${proj.aggressive.toLocaleString()}`}
                              />
                            </div>
                            <span className="text-[10px] font-mono text-neutral-550 mt-2 font-bold">Year {proj.year}</span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Projections chart metrics checklist */}
                    <div className="flex justify-center flex-wrap gap-4 mt-4 text-[10px] font-mono text-neutral-400 dark:text-neutral-500">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-sm bg-neutral-300 dark:bg-neutral-700" />
                        <span>Conservative</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-sm bg-neutral-400 dark:bg-neutral-500" />
                        <span>Realistic</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                        <span>Aggressive Scaling</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Textual insights */}
                {twinInsights && (
                  <div>
                    <h3 className="text-[10px] font-mono uppercase tracking-widest text-neutral-400 dark:text-neutral-505 mb-3 text-left font-bold">Behavioral Twin Forecast Review</h3>
                    <div className="p-5 bg-neutral-50 dark:bg-neutral-950/10 rounded-2xl border border-neutral-150 dark:border-neutral-850 max-h-[300px] overflow-y-auto custom-scrollbar">
                      <SimpleMarkdown text={twinInsights} />
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </motion.div>
        )}
      </div>

      {/* Consultations Records History list sidebar */}
      <div>
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-5 md:p-6 sticky top-6 shadow-[0_4px_12px_rgb(0,0,0,0.01)] text-left">
          <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-850 pb-3.5 mb-4">
            <span className="font-semibold text-xs font-sans tracking-widest uppercase text-neutral-400 dark:text-neutral-505">Consultation Archives</span>
            <ListRestart size={13} className="text-neutral-400 dark:text-neutral-500" />
          </div>

          {loadingHistory ? (
            <div className="py-10 flex flex-col items-center justify-center space-y-2">
              <RefreshCw className="animate-spin text-neutral-400" size={16} />
              <span className="text-[10px] text-neutral-400 font-mono">LOADING CONSULTATIONS...</span>
            </div>
          ) : decisionLogs.length === 0 ? (
            <div className="py-10 text-center text-[10px] text-neutral-400 dark:text-neutral-505 font-mono">
              NO RECENT INTERACTION LOGS REGISTERED.
            </div>
          ) : (
            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1 custom-scrollbar text-xs">
              {decisionLogs.map((log) => (
                <div 
                  key={log.id} 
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
                      } catch (e) {}
                    }
                  }}
                  className="bg-neutral-50 hover:bg-neutral-100/75 dark:bg-neutral-950/10 dark:hover:bg-neutral-950/30 border border-neutral-200/80 dark:border-neutral-850 p-3.5 rounded-2xl transition-all cursor-pointer block text-left"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-[8px] font-sans font-bold uppercase py-0.5 px-1.5 rounded-md ${
                      log.type === "cfo_briefing" 
                        ? "bg-purple-50 dark:bg-purple-950/15 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-950/30" 
                        : log.type === "decision" 
                          ? "bg-sky-50 dark:bg-sky-950/15 text-sky-600 dark:text-sky-400 border border-sky-100 dark:border-sky-950/30" 
                          : "bg-emerald-50 dark:bg-emerald-950/15 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-950/30"
                    }`}>
                      {log.type.replace("_", " ")}
                    </span>
                    <span className="text-[9px] font-mono text-neutral-400 dark:text-neutral-505">{new Date(log.timestamp).toLocaleDateString()}</span>
                  </div>

                  <p className="text-[11px] font-bold text-neutral-800 dark:text-neutral-200 line-clamp-2 leading-snug">
                    "{log.question}"
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
