/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { BusinessIdea } from "../types";
import { subscribeCollection, saveCollectionItem } from "../services/localStore";
import {
  Briefcase,
  Plus,
  Check,
  Target,
  Layout,
  Rocket,
  ArrowUpRight,
} from "lucide-react";
import BusinessIdeaWorkspace from "./BusinessIdeaWorkspace";
import { useCurrency } from "../context/CurrencyContext";
import { formatMoney } from "../utils/currency";

const STATUS_FILTERS: { id: string; label: string }[] = [
  { id: "all", label: "All" },
  { id: "idea", label: "Idea" },
  { id: "researching", label: "Research" },
  { id: "building", label: "Building" },
  { id: "launching", label: "Launch" },
  { id: "active", label: "Active" },
];

export default function BusinessIdeasLab() {
  const { primaryCurrency } = useCurrency();
  const [ideas, setIdeas] = useState<BusinessIdea[]>([]);
  const [newIdeaName, setNewIdeaName] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeCollection("businessIdeas", (items) => {
      setIdeas(items);
    });
    return () => unsub();
  }, []);

  const addIdea = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIdeaName.trim()) return;
    const id = "idea_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
    const newIdea: BusinessIdea = {
      id,
      name: newIdeaName.trim(),
      description: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: "idea",
    };
    saveCollectionItem("businessIdeas", newIdea);
    setNewIdeaName("");
    setSelectedIdeaId(id);
  };

  if (selectedIdeaId) {
    return (
      <BusinessIdeaWorkspace
        ideaId={selectedIdeaId}
        onBack={() => setSelectedIdeaId(null)}
      />
    );
  }

  const filteredIdeas =
    statusFilter === "all" ? ideas : ideas.filter((i) => i.status === statusFilter);

  const activeCount = ideas.filter((i) => i.status === "active").length;
  const totalForecast = ideas.reduce((sum, i) => sum + (i.revenueForecast || 0), 0);

  return (
    <div className="space-y-5 sm:space-y-6 w-full pb-8 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.85rem,5.2vw,2.35rem)] font-bold tracking-[-0.032em] leading-[1.06] text-ink">
            Ventures
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Organize your businesses, projects, budgets, and revenue forecasts.
          </p>
        </div>
        <span className="text-xs font-semibold bg-ink text-card px-3 py-1.5 rounded-full self-start tabular-nums">
          {ideas.length} {ideas.length === 1 ? "venture" : "ventures"}
        </span>
      </div>

      {/* Portfolio Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="os-card-white p-4 sm:p-5 min-w-0 overflow-hidden">
          <span className="text-xs font-medium text-ink-secondary block">Total Ventures</span>
          <span className="os-kpi text-[clamp(1.45rem,4.6vw,2rem)] text-ink mt-2 block">
            {ideas.length}
          </span>
        </div>
        <div className="os-card-sage p-4 sm:p-5 min-w-0 overflow-hidden">
          <span className="text-xs font-medium text-ink-secondary block">Active Live</span>
          <span className="os-kpi text-[clamp(1.45rem,4.6vw,2rem)] text-ink mt-2 block">
            {activeCount}
          </span>
        </div>
        <div className="os-card-sage p-4 sm:p-5 col-span-2 sm:col-span-1 min-w-0 overflow-hidden">
          <span className="text-xs font-medium text-ink-secondary block">Forecasted Rev/Mo</span>
          <span className="os-kpi text-[clamp(1.45rem,4.6vw,2rem)] text-ink mt-2 block break-words">
            {formatMoney(totalForecast, primaryCurrency)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Main */}
        <div className="lg:col-span-2 space-y-5 min-w-0">
          {/* Add Venture Input Bar */}
          <form
            onSubmit={addIdea}
            className="os-card-white p-2 sm:p-2.5 flex items-center gap-2 min-w-0"
          >
            <div className="flex-1 min-w-0 relative flex items-center">
              <Plus className="absolute left-3.5 text-ink-muted pointer-events-none" size={18} />
              <input
                type="text"
                value={newIdeaName}
                onChange={(e) => setNewIdeaName(e.target.value)}
                placeholder="Add a new business or venture name..."
                className="w-full min-w-0 py-3 pl-10 pr-3 rounded-2xl bg-input text-ink text-sm font-medium placeholder:text-ink-muted outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!newIdeaName.trim()}
              className="os-btn-primary px-4 sm:px-5 h-11 rounded-2xl text-xs sm:text-sm font-semibold shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Add Venture
            </button>
          </form>

          {/* Status Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 max-w-full">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  statusFilter === f.id
                    ? "bg-ink text-card"
                    : "bg-sage-soft text-ink-secondary hover:bg-sage hover:text-ink"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Ventures Grid */}
          <div className="space-y-3">
            {filteredIdeas.length === 0 ? (
              <div className="os-card-white p-10 sm:p-12 text-center flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-sage-soft flex items-center justify-center text-ink-secondary mb-4">
                  <Rocket size={26} />
                </div>
                <p className="text-base font-semibold text-ink">
                  {ideas.length === 0 ? "No ventures added yet" : "No ventures in this stage"}
                </p>
                <p className="text-sm text-ink-muted mt-1 max-w-xs">
                  {ideas.length === 0
                    ? "Type a business or project name above to open its dedicated portfolio workspace."
                    : "Switch the filter above or create a new venture."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredIdeas.map((idea) => (
                  <button
                    key={idea.id}
                    type="button"
                    onClick={() => setSelectedIdeaId(idea.id)}
                    className="os-card-white p-4 sm:p-6 text-left flex flex-col gap-4 hover:shadow-md transition-shadow cursor-pointer group min-w-0 overflow-hidden"
                  >
                    <div className="flex items-start justify-between gap-3 w-full">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[16px] sm:text-[17px] font-semibold text-ink leading-snug line-clamp-2 break-words">
                          {idea.name}
                        </h3>
                        <p className="text-xs text-ink-secondary mt-1.5 line-clamp-2 leading-relaxed break-words">
                          {idea.description ||
                            "Open workspace to structure market, finances, and strategy."}
                        </p>
                      </div>
                      <span className="os-btn-circle w-9 h-9 shrink-0">
                        <ArrowUpRight size={16} />
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mt-auto pt-3 border-t border-divider w-full flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-sage-soft text-ink px-2.5 py-1 rounded-full capitalize">
                        <Target size={11} />
                        {idea.status}
                      </span>
                      {idea.revenueModel && (
                        <span className="text-[11px] font-semibold bg-positive-bg text-positive px-2.5 py-1 rounded-full break-words">
                          {idea.revenueModel}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Info Card */}
        <div>
          <div className="os-card-sage p-4 sm:p-6 space-y-5 lg:sticky lg:top-6">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-card flex items-center justify-center text-ink">
                <Briefcase size={20} />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold text-ink">Venture Portfolio</h2>
                <p className="text-xs text-ink-secondary">Structured management</p>
              </div>
            </div>

            <p className="text-sm text-ink-secondary leading-relaxed">
              Manage every business under one roof. Track stage progress, startup budgets, revenue projections, and strategy notes cleanly.
            </p>

            <ul className="space-y-3 text-sm text-ink">
              {[
                { label: "Core identity & positioning", icon: Layout },
                { label: "Market & revenue model", icon: Target },
                { label: "Startup budget & profit forecast", icon: Check },
                { label: "AI strategy planner notes", icon: Briefcase },
              ].map((item) => (
                <li key={item.label} className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-card flex items-center justify-center shrink-0">
                    <Check size={13} className="text-ink" />
                  </span>
                  <span className="font-medium text-[13px]">{item.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
