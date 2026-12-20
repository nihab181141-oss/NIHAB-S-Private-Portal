/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { BusinessIdea } from "../types";
import {
  subscribeCollection,
  patchCollectionItem,
  deleteCollectionItem,
} from "../services/localStore";
import { useCurrency } from "../context/CurrencyContext";
import { formatMoney, getCurrency } from "../utils/currency";
import {
  ArrowLeft,
  Save,
  Trash2,
  Edit3,
  Cpu,
  Layout,
  DollarSign,
  Target,
  CheckSquare,
  Sparkles,
  Box,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import Markdown from "react-markdown";

interface WorkspaceProps {
  ideaId: string;
  onBack: () => void;
}

export default function BusinessIdeaWorkspace({ ideaId, onBack }: WorkspaceProps) {
  const { primaryCurrency } = useCurrency();
  const activeCurrency = getCurrency(primaryCurrency);
  const [idea, setIdea] = useState<BusinessIdea | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [editData, setEditData] = useState<Partial<BusinessIdea>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [notesPreviewMode, setNotesPreviewMode] = useState(true);

  useEffect(() => {
    const unsub = subscribeCollection("businessIdeas", (items) => {
      const found = items.find((item) => item.id === ideaId) || null;
      setIdea(found);
      if (found) {
        setEditData((prev) => (prev.id === found.id ? { ...found, ...prev } : found));
      }
      setLoading(false);
    });
    return () => unsub();
  }, [ideaId]);

  const handleSave = () => {
    if (!idea) return;
    setIsSaving(true);
    patchCollectionItem("businessIdeas", ideaId, {
      ...editData,
      updatedAt: new Date().toISOString(),
    });
    setTimeout(() => {
      setIsSaving(false);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    }, 150);
  };

  const handleDelete = () => {
    if (!window.confirm("Delete this business idea permanently?")) return;
    deleteCollectionItem("businessIdeas", ideaId);
    onBack();
  };

  const handleFieldChange = (field: keyof BusinessIdea, value: any) => {
    setEditData((prev) => ({ ...prev, [field]: value }));
  };

  const handleGenerateAIPlan = async () => {
    setIsGeneratingAI(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/business-planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ideaData: editData, currency: primaryCurrency }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.analysis) {
        handleFieldChange("aiSummary", data.analysis);
        patchCollectionItem("businessIdeas", ideaId, {
          aiSummary: data.analysis,
          updatedAt: new Date().toISOString(),
        });
      } else {
        setAiError(data.error || "Unable to generate AI strategy analysis right now.");
      }
    } catch (err: any) {
      setAiError(err?.message || "Connection error while generating strategy analysis.");
    } finally {
      setIsGeneratingAI(false);
    }
  };

  if (loading) {
    return (
      <div className="os-card-white p-10 text-center text-sm text-ink-secondary">
        Loading workspace...
      </div>
    );
  }

  if (!idea) {
    return (
      <div className="os-card-white p-10 text-center space-y-3">
        <p className="text-sm text-negative font-medium">Project not found.</p>
        <button
          type="button"
          onClick={onBack}
          className="os-btn-primary px-4 py-2 text-sm font-semibold cursor-pointer"
        >
          Back to Lab
        </button>
      </div>
    );
  }

  const InputField = ({
    label,
    value,
    onChange,
    placeholder = "",
    multiline = false,
  }: {
    label: string;
    value?: string;
    onChange: (val: string) => void;
    placeholder?: string;
    multiline?: boolean;
  }) => (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-ink-secondary block">{label}</label>
      {multiline ? (
        <textarea
          rows={3}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="os-input w-full p-3.5 text-sm resize-y"
        />
      ) : (
        <input
          type="text"
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="os-input w-full p-3.5 text-sm font-medium"
        />
      )}
    </div>
  );

  const projectedProfit = (editData.revenueForecast || 0) - (editData.monthlyExpenses || 0);

  return (
    <div className="space-y-5 w-full pb-8 text-left">
      {/* Header Bar */}
      <div className="os-card-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 min-w-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-full bg-sage-soft hover:bg-sage text-ink flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            title="Back to Ideas Lab"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="text-[clamp(1.15rem,4vw,1.5rem)] font-semibold text-ink truncate">
              {editData.name || "Untitled Project"}
            </h1>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-[11px] font-medium text-ink-muted capitalize">
                {editData.status || "idea"} stage
              </span>
              {savedNotice && (
                <span className="text-[11px] font-semibold text-positive">· Saved</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 justify-end">
          <button
            type="button"
            onClick={handleDelete}
            className="w-10 h-10 rounded-full flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-bg transition-colors cursor-pointer"
            title="Delete project"
          >
            <Trash2 size={18} />
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="os-btn-primary px-4 sm:px-5 py-2.5 text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save size={16} />
            <span>{isSaving ? "Saving..." : "Save"}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Sidebar Tabs */}
        <aside className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 max-w-full min-w-0">
          {[
            { id: "overview", label: "Overview", icon: Box },
            { id: "board", label: "Notes", icon: Edit3 },
            { id: "finance", label: "Budget", icon: DollarSign },
            { id: "tasks", label: "Tasks", icon: CheckSquare },
            { id: "ai", label: "AI Analysis", icon: Sparkles },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? "bg-ink text-card"
                    : "bg-sage-soft text-ink-secondary hover:bg-sage hover:text-ink"
                }`}
              >
                <tab.icon size={16} />
                {tab.label}
              </button>
            );
          })}
        </aside>

        {/* Workspace Content */}
        <div className="lg:col-span-3 space-y-5 min-w-0">
          {activeTab === "overview" && (
            <>
              <div className="os-card-white p-4 sm:p-6 space-y-5 min-w-0">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <h2 className="text-[17px] font-semibold text-ink flex items-center gap-2">
                    <Target size={18} />
                    Core Identity
                  </h2>
                  <select
                    value={editData.status || "idea"}
                    onChange={(e) => handleFieldChange("status", e.target.value)}
                    className="os-input py-1.5 px-3 text-xs font-semibold capitalize cursor-pointer"
                  >
                    {["idea", "researching", "building", "testing", "launching", "active"].map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <InputField
                    label="Project Name"
                    value={editData.name}
                    onChange={(v) => handleFieldChange("name", v)}
                  />
                  <InputField
                    label="Elevator Pitch"
                    value={editData.description}
                    onChange={(v) => handleFieldChange("description", v)}
                    multiline
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <InputField
                      label="Mission"
                      value={editData.mission}
                      onChange={(v) => handleFieldChange("mission", v)}
                      multiline
                    />
                    <InputField
                      label="Vision"
                      value={editData.vision}
                      onChange={(v) => handleFieldChange("vision", v)}
                      multiline
                    />
                  </div>
                </div>
              </div>

              <div className="os-card-white p-6 space-y-5">
                <h2 className="text-[17px] font-semibold text-ink flex items-center gap-2">
                  <Layout size={18} />
                  Market & Product
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <InputField
                    label="Industry"
                    value={editData.industry}
                    onChange={(v) => handleFieldChange("industry", v)}
                  />
                  <InputField
                    label="Target Market"
                    value={editData.targetMarket}
                    onChange={(v) => handleFieldChange("targetMarket", v)}
                  />
                  <InputField
                    label="Product / Service"
                    value={editData.product}
                    onChange={(v) => handleFieldChange("product", v)}
                  />
                  <InputField
                    label="Revenue Model"
                    value={editData.revenueModel}
                    onChange={(v) => handleFieldChange("revenueModel", v)}
                    placeholder="e.g. SaaS, Subscription"
                  />
                  <div className="md:col-span-2">
                    <InputField
                      label="Competitive Advantages"
                      value={editData.competitiveAdvantages}
                      onChange={(v) => handleFieldChange("competitiveAdvantages", v)}
                      multiline
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === "finance" && (
            <div className="space-y-5">
              <div className="os-card-sage p-4 sm:p-6 flex items-center justify-between gap-3 flex-wrap min-w-0 overflow-hidden">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink-secondary">
                    Projected Monthly Profit
                  </p>
                  <p
                    className={`text-[clamp(1.5rem,5vw,1.875rem)] font-semibold mt-1 tabular-nums break-words ${
                      projectedProfit >= 0 ? "text-ink" : "text-negative"
                    }`}
                  >
                    {formatMoney(projectedProfit, primaryCurrency)}
                  </p>
                </div>
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-card flex items-center justify-center text-ink shrink-0">
                  <TrendingUp size={22} />
                </div>
              </div>

              <div className="os-card-white p-4 sm:p-6 space-y-5">
                <h2 className="text-[17px] font-semibold text-ink flex items-center gap-2">
                  <DollarSign size={18} />
                  Financial Planning ({activeCurrency.code})
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink-secondary block">
                      Startup Cost ({activeCurrency.symbol})
                    </label>
                    <input
                      type="number"
                      value={editData.startupCost ?? ""}
                      onChange={(e) =>
                        handleFieldChange(
                          "startupCost",
                          e.target.value ? parseFloat(e.target.value) : 0
                        )
                      }
                      className="os-input w-full p-3.5 text-sm font-medium tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink-secondary block">
                      Monthly Expenses ({activeCurrency.symbol})
                    </label>
                    <input
                      type="number"
                      value={editData.monthlyExpenses ?? ""}
                      onChange={(e) =>
                        handleFieldChange(
                          "monthlyExpenses",
                          e.target.value ? parseFloat(e.target.value) : 0
                        )
                      }
                      className="os-input w-full p-3.5 text-sm font-medium tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink-secondary block">
                      Revenue Forecast (Monthly {activeCurrency.symbol})
                    </label>
                    <input
                      type="number"
                      value={editData.revenueForecast ?? ""}
                      onChange={(e) =>
                        handleFieldChange(
                          "revenueForecast",
                          e.target.value ? parseFloat(e.target.value) : 0
                        )
                      }
                      className="os-input w-full p-3.5 text-sm font-medium tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink-secondary block">
                      Funding Required ({activeCurrency.symbol})
                    </label>
                    <input
                      type="number"
                      value={editData.funding ?? ""}
                      onChange={(e) =>
                        handleFieldChange(
                          "funding",
                          e.target.value ? parseFloat(e.target.value) : 0
                        )
                      }
                      className="os-input w-full p-3.5 text-sm font-medium tabular-nums"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "board" && (
            <div className="os-card-white p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-[17px] font-semibold text-ink">Notes & Transcripts</h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Supports Markdown formatting.
                  </p>
                </div>
                <div className="inline-flex bg-input p-1 rounded-2xl self-start">
                  <button
                    type="button"
                    onClick={() => setNotesPreviewMode(false)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                      !notesPreviewMode ? "bg-ink text-card" : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    Edit Raw
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotesPreviewMode(true)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                      notesPreviewMode ? "bg-ink text-card" : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    Preview
                  </button>
                </div>
              </div>

              {notesPreviewMode ? (
                <div className="bg-input p-4 sm:p-6 rounded-2xl min-h-[280px] sm:min-h-[360px] os-markdown overflow-x-auto break-words">
                  {editData.notes ? (
                    <Markdown>{editData.notes}</Markdown>
                  ) : (
                    <p className="text-ink-muted italic text-sm">
                      No notes or transcripts added yet.
                    </p>
                  )}
                </div>
              ) : (
                <textarea
                  rows={18}
                  value={editData.notes || ""}
                  onChange={(e) => handleFieldChange("notes", e.target.value)}
                  className="os-input w-full p-5 text-sm font-mono resize-y"
                  placeholder="Write your notes, links, and rough ideas in Markdown..."
                />
              )}
            </div>
          )}

          {activeTab === "tasks" && (
            <div className="os-card-white p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-sage-soft text-ink flex items-center justify-center mx-auto">
                <CheckSquare size={22} />
              </div>
              <h2 className="text-[17px] font-semibold text-ink">Execution Pipeline</h2>
              <p className="text-sm text-ink-secondary max-w-md mx-auto">
                Track project-specific milestones and future tasks right alongside your strategy notes.
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-sage-soft text-ink-secondary px-3.5 py-1.5 rounded-full">
                <Sparkles size={13} />
                Coming soon in next update
              </span>
            </div>
          )}

          {activeTab === "ai" && (
            <div className="os-card-white p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-sage-soft flex items-center justify-center text-ink">
                    <Cpu size={18} />
                  </div>
                  <div>
                    <h2 className="text-[17px] font-semibold text-ink">AI Strategy Analyst</h2>
                    <p className="text-xs text-ink-secondary">
                      Synthesize workspace data into an actionable plan.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAIPlan}
                  disabled={isGeneratingAI}
                  className="os-btn-primary px-5 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
                >
                  <Sparkles size={15} />
                  <span>
                    {isGeneratingAI
                      ? "Analyzing..."
                      : editData.aiSummary
                      ? "Regenerate"
                      : "Analyze Project"}
                  </span>
                </button>
              </div>

              {aiError && !isGeneratingAI && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-negative-bg text-negative text-xs font-medium leading-relaxed">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{aiError}</span>
                </div>
              )}

              {editData.aiSummary ? (
                <div className="bg-input p-4 sm:p-6 rounded-2xl os-markdown overflow-x-auto break-words">
                  <Markdown>{editData.aiSummary}</Markdown>
                </div>
              ) : (
                <div className="os-card-sage-soft p-10 text-center space-y-2">
                  <Cpu className="w-10 h-10 text-ink-muted mx-auto mb-2" />
                  <p className="text-sm font-semibold text-ink">No analysis generated yet</p>
                  <p className="text-xs text-ink-secondary max-w-md mx-auto">
                    Click Analyze Project to synthesize your overview, budget, and notes into a structured strategy.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
