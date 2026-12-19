/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { LifeLog } from "../types";
import {
  subscribeCollection,
  saveCollectionItem,
  deleteCollectionItem,
} from "../services/localStore";
import {
  BookOpen,
  Dumbbell,
  Moon,
  Sparkles,
  CheckCircle2,
  Trash2,
  Calendar,
  Heart,
  TrendingUp,
  Sliders,
  Plus,
  RotateCcw,
} from "lucide-react";

const COMMON_HABITS = [
  "Awake for Tahajjud",
  "Morning Adhkar Done",
  "No Sugar Core Day",
  "Deep Work Session",
  "Networking/SaaS Outreach",
  "Family Connection",
  "Cold Shower Protocol",
];

// Formula to calculate the dynamic daily Life Score (0-100)
export function computeDailyLifeScore(log: Partial<LifeLog>): number {
  let score = 0;

  // 1. Study Hours (25% weight) - Target: 4+ hours for full marks
  const study = log.studyHours || 0;
  score += Math.min(25, (study / 4) * 25);

  // 2. Gym (15% weight)
  if (log.gym) score += 15;

  // 3. Sleep (15% weight) - Target: 7-8 hours
  const sleep = log.sleepHours || 0;
  if (sleep >= 7 && sleep <= 9) score += 15;
  else if (sleep === 6 || sleep === 10) score += 10;
  else if (sleep > 0) score += 5;

  // 4. Solah/Prayers (25% weight) - Target: 5 congregation/regular prayers
  const prayers = log.prayersCount || 0;
  score += Math.min(25, (prayers / 5) * 25);

  // 5. Quran pages (10% weight) - Target: 10 pages
  const quran = log.quranPages || 0;
  score += Math.min(10, (quran / 10) * 10);

  // 6. Productivity Score direct adjustment (10% weight)
  const prod = log.productivityScore || 0;
  score += (prod / 100) * 10;

  return Math.round(score);
}

export default function LifeOS() {
  const [logs, setLogs] = useState<LifeLog[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);

  // Form parameters
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [studyHours, setStudyHours] = useState("");
  const [gym, setGym] = useState(false);
  const [sleepHours, setSleepHours] = useState("");
  const [prayersCount, setPrayersCount] = useState("5");
  const [quranPages, setQuranPages] = useState("");
  const [productivityScore, setProductivityScore] = useState("70");
  const [customHabits, setCustomHabits] = useState<string[]>([]);
  const [habitText, setHabitText] = useState("");

  useEffect(() => {
    const unsub = subscribeCollection("lifelogs", (items) => {
      setLogs(items.slice(0, 60));
    });
    return () => unsub();
  }, []);

  const activeLog = logs[0] || null;

  // Compute stats
  const averageLifeScore =
    logs.length > 0
      ? Math.round(logs.reduce((sum, l) => sum + (l.lifeScore || 0), 0) / logs.length)
      : 0;

  const consistencyScore =
    logs.length > 0
      ? Math.round((logs.filter((l) => (l.lifeScore || 0) >= 70).length / logs.length) * 100)
      : 0;

  const averageStudyHrs =
    logs.length > 0
      ? (logs.reduce((sum, l) => sum + (l.studyHours || 0), 0) / logs.length).toFixed(1)
      : "0.0";

  const expectedScore = computeDailyLifeScore({
    studyHours: parseFloat(studyHours) || 0,
    gym,
    sleepHours: parseFloat(sleepHours) || 0,
    prayersCount: parseInt(prayersCount) || 0,
    quranPages: parseInt(quranPages) || 0,
    productivityScore: parseInt(productivityScore) || 0,
  });

  // Recent 7-day capsule chart data (oldest -> newest)
  const chartLogs = [...logs].slice(0, 7).reverse();

  const handleSaveLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;

    const partialLog: Partial<LifeLog> = {
      studyHours: parseFloat(studyHours) || 0,
      gym,
      sleepHours: parseFloat(sleepHours) || 0,
      prayersCount: parseInt(prayersCount) || 0,
      quranPages: parseInt(quranPages) || 0,
      productivityScore: parseInt(productivityScore) || 0,
    };

    const fullLog: LifeLog = {
      id: date,
      date,
      studyHours: partialLog.studyHours!,
      gym: partialLog.gym!,
      sleepHours: partialLog.sleepHours!,
      prayersCount: partialLog.prayersCount!,
      quranPages: partialLog.quranPages!,
      productivityScore: partialLog.productivityScore!,
      dailyHabits: customHabits,
      lifeScore: computeDailyLifeScore(partialLog),
      updatedAt: new Date().toISOString(),
    };

    saveCollectionItem("lifelogs", fullLog);
    setStudyHours("");
    setGym(false);
    setSleepHours("");
    setQuranPages("");
    setCustomHabits([]);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2600);
  };

  const handleDeleteLog = (logId: string) => {
    if (!window.confirm("Permanently delete this daily Life OS log entry?")) return;
    deleteCollectionItem("lifelogs", logId);
  };

  const populateFields = (log: LifeLog) => {
    setDate(log.date);
    setStudyHours(log.studyHours.toString());
    setGym(log.gym);
    setSleepHours(log.sleepHours.toString());
    setPrayersCount(log.prayersCount.toString());
    setQuranPages(log.quranPages.toString());
    setProductivityScore(log.productivityScore.toString());
    setCustomHabits(log.dailyHabits || []);
  };

  const toggleFormHabit = (habit: string) => {
    if (customHabits.includes(habit)) {
      setCustomHabits(customHabits.filter((h) => h !== habit));
    } else {
      setCustomHabits([...customHabits, habit]);
    }
  };

  const addCustomHabitText = () => {
    const trimmed = habitText.trim();
    if (trimmed && !customHabits.includes(trimmed)) {
      setCustomHabits([...customHabits, trimmed]);
      setHabitText("");
    }
  };

  return (
    <div id="life-os-workspace" className="space-y-6 text-left max-w-6xl mx-auto pb-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-[30px] sm:text-[34px] font-semibold tracking-[-0.03em] leading-[1.08] text-ink">
            Life & Habits
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Daily prayers, study velocity, fitness, sleep, and rituals.
          </p>
        </div>
        {savedNotice && (
          <div className="inline-flex items-center gap-2 text-xs font-medium text-positive bg-positive-bg px-3.5 py-2 rounded-2xl self-start">
            <CheckCircle2 size={14} />
            <span>Daily snapshot saved</span>
          </div>
        )}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="os-card-white p-6 flex flex-col justify-between min-h-[136px]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-ink-secondary flex items-center gap-2">
              <Sparkles size={15} className="text-ink" />
              Life Score
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 mt-4">
            <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink tabular-nums">
              {averageLifeScore}
            </span>
            <span className="text-sm text-ink-muted tabular-nums">/100 avg</span>
          </div>
          <p className="text-xs text-ink-muted mt-2">Spiritual & focus compounding</p>
        </div>

        <div className="os-card-sage p-6 flex flex-col justify-between min-h-[136px]">
          <span className="text-sm font-medium text-ink-secondary flex items-center gap-2">
            <TrendingUp size={15} className="text-ink" />
            Consistency
          </span>
          <div className="flex items-baseline gap-1.5 mt-4">
            <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink tabular-nums">
              {consistencyScore}%
            </span>
          </div>
          <p className="text-xs text-ink-muted mt-2">Days meeting 70+ target</p>
        </div>

        <div className="os-card-sage p-6 flex flex-col justify-between min-h-[136px]">
          <span className="text-sm font-medium text-ink-secondary flex items-center gap-2">
            <BookOpen size={15} className="text-ink" />
            Mean Study
          </span>
          <div className="flex items-baseline gap-1.5 mt-4">
            <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink tabular-nums">
              {averageStudyHrs}
            </span>
            <span className="text-sm text-ink-muted">hrs/day</span>
          </div>
          <p className="text-xs text-ink-muted mt-2">Deep work daily average</p>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Signature Capsule Bar Chart for Recent Score History */}
          {chartLogs.length > 0 && (
            <div className="os-card-sage p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <Heart size={16} className="text-ink" />
                  <h2 className="text-[15px] font-semibold text-ink">Recent Rhythm</h2>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-semibold text-ink tabular-nums">
                    {averageLifeScore}%
                  </span>
                  <span className="text-xs text-ink-muted">avg</span>
                </div>
              </div>
              <div className="flex items-end justify-between gap-2.5 sm:gap-4 h-36 px-1">
                {chartLogs.map((entry) => {
                  const pct = Math.max(4, Math.min(100, entry.lifeScore || 0));
                  const label = new Date(`${entry.date}T00:00:00`).toLocaleDateString(undefined, {
                    weekday: "short",
                  });
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => populateFields(entry)}
                      className="flex-1 flex flex-col items-center gap-2 h-full group cursor-pointer"
                      title={`${entry.date}: ${entry.lifeScore}%`}
                    >
                      <div className="w-full max-w-[26px] flex-1 bg-track rounded-full overflow-hidden flex items-end">
                        <div
                          className="w-full bg-ink rounded-full transition-all duration-500 group-hover:opacity-80"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-ink-secondary">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Today Snapshot */}
          {activeLog && (
            <div className="os-card-white p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-[17px] font-semibold text-ink">Latest Daily Snapshot</h2>
                  <p className="text-xs text-ink-muted mt-0.5 tabular-nums">{activeLog.date}</p>
                </div>
                <span className="text-sm font-semibold text-ink bg-sage-soft px-3.5 py-1.5 rounded-full tabular-nums">
                  {activeLog.lifeScore}% score
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="os-card-sage-soft p-4">
                  <span className="text-xs text-ink-secondary block">Study Focus</span>
                  <span className="text-base font-semibold text-ink mt-1 block tabular-nums">
                    {activeLog.studyHours} hrs
                  </span>
                </div>
                <div className="os-card-sage-soft p-4">
                  <span className="text-xs text-ink-secondary block">Gym Workout</span>
                  <span className="text-base font-semibold text-ink mt-1 flex items-center gap-1.5">
                    <Dumbbell size={15} className={activeLog.gym ? "text-positive" : "text-ink-muted"} />
                    {activeLog.gym ? "Completed" : "Rest Day"}
                  </span>
                </div>
                <div className="os-card-sage-soft p-4">
                  <span className="text-xs text-ink-secondary block">Sleep Pattern</span>
                  <span className="text-base font-semibold text-ink mt-1 flex items-center gap-1.5 tabular-nums">
                    <Moon size={15} className="text-ink-secondary" />
                    {activeLog.sleepHours} hrs
                  </span>
                </div>
                <div className="os-card-sage-soft p-4">
                  <span className="text-xs text-ink-secondary block">Solah Prayers</span>
                  <span className="text-base font-semibold text-ink mt-1 block tabular-nums">
                    {activeLog.prayersCount} / 5
                  </span>
                </div>
                <div className="os-card-sage-soft p-4">
                  <span className="text-xs text-ink-secondary block">Quran Pages</span>
                  <span className="text-base font-semibold text-ink mt-1 block tabular-nums">
                    {activeLog.quranPages} pages
                  </span>
                </div>
                <div className="os-card-sage-soft p-4">
                  <span className="text-xs text-ink-secondary block">Productivity</span>
                  <span className="text-base font-semibold text-ink mt-1 block tabular-nums">
                    {activeLog.productivityScore} / 100
                  </span>
                </div>
              </div>

              {activeLog.dailyHabits && activeLog.dailyHabits.length > 0 && (
                <div className="mt-5 pt-4 border-t border-divider">
                  <span className="text-xs font-medium text-ink-secondary block mb-2.5">
                    Logged Rituals
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {activeLog.dailyHabits.map((habit, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink bg-sage-soft px-3 py-1.5 rounded-full"
                      >
                        <CheckCircle2 size={13} className="text-positive" />
                        {habit}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Historic Logs */}
          <div className="os-card-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h2 className="text-[17px] font-semibold text-ink">Historic Logs</h2>
                <span className="text-xs font-semibold bg-ink text-card px-2 py-0.5 rounded-full tabular-nums">
                  {logs.length}
                </span>
              </div>
              <Calendar size={16} className="text-ink-muted" />
            </div>

            {logs.length === 0 ? (
              <div className="py-12 text-center text-sm text-ink-muted">
                No daily habit snapshots stored yet. Log your first day on the right.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="os-row-sage px-4 py-3.5 flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-ink tabular-nums">
                          {log.date}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                            log.lifeScore >= 80
                              ? "bg-positive-bg text-positive"
                              : log.lifeScore >= 50
                              ? "bg-card text-ink-secondary"
                              : "bg-warning-bg text-warning"
                          }`}
                        >
                          {log.lifeScore}%
                        </span>
                      </div>
                      <p className="text-xs text-ink-secondary mt-0.5 truncate tabular-nums">
                        Prayers {log.prayersCount}/5 · Study {log.studyHours}h · Sleep{" "}
                        {log.sleepHours}h · Quran {log.quranPages}p
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => populateFields(log)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-ink bg-card hover:bg-sage px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer"
                        title="Load into form"
                      >
                        <RotateCcw size={12} />
                        <span className="hidden sm:inline">Restore</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteLog(log.id)}
                        className="p-1.5 text-ink-muted hover:text-negative hover:bg-negative-bg rounded-xl transition-colors cursor-pointer"
                        title="Delete log"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Form Card */}
        <div>
          <div className="os-card-white p-6 lg:sticky lg:top-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-[17px] font-semibold text-ink">Log Daily Habits</h2>
              <Sliders size={16} className="text-ink-muted" />
            </div>

            <form onSubmit={handleSaveLog} className="space-y-4 text-sm">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink-secondary">Date</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="os-input w-full py-2.5 px-3.5 text-sm font-medium tabular-nums"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-secondary">
                    Study (hrs)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={studyHours}
                    onChange={(e) => setStudyHours(e.target.value)}
                    placeholder="4.5"
                    className="os-input w-full py-2.5 px-3 text-sm font-medium tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-secondary">
                    Sleep (hrs)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={sleepHours}
                    onChange={(e) => setSleepHours(e.target.value)}
                    placeholder="7.5"
                    className="os-input w-full py-2.5 px-3 text-sm font-medium tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-secondary">
                    Solah Prayers
                  </label>
                  <select
                    value={prayersCount}
                    onChange={(e) => setPrayersCount(e.target.value)}
                    className="os-input w-full py-2.5 px-3 text-sm font-medium cursor-pointer"
                  >
                    <option value="5">5 / 5 prayers</option>
                    <option value="4">4 / 5 prayers</option>
                    <option value="3">3 / 5 prayers</option>
                    <option value="2">2 / 5 prayers</option>
                    <option value="1">1 / 5 prayers</option>
                    <option value="0">0 / 5 prayers</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-secondary">
                    Quran (pages)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={quranPages}
                    onChange={(e) => setQuranPages(e.target.value)}
                    placeholder="10"
                    className="os-input w-full py-2.5 px-3 text-sm font-medium tabular-nums"
                  />
                </div>
              </div>

              {/* Gym toggle */}
              <div className="flex items-center justify-between bg-input rounded-2xl px-4 py-3">
                <span className="text-xs font-medium text-ink flex items-center gap-2">
                  <Dumbbell size={14} />
                  Gym Workout Completed
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={gym}
                  onClick={() => setGym(!gym)}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                    gym ? "bg-ink" : "bg-track"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-card transition-transform ${
                      gym ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Productivity slider */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-ink-secondary">Productivity Index</span>
                  <span className="text-ink font-semibold tabular-nums">
                    {productivityScore}/100
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={productivityScore}
                  onChange={(e) => setProductivityScore(e.target.value)}
                  className="w-full accent-ink bg-track h-1.5 rounded-full cursor-pointer"
                />
              </div>

              {/* Ritual chips */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-ink-secondary">
                  Daily Rituals
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_HABITS.map((habit) => {
                    const checked = customHabits.includes(habit);
                    return (
                      <button
                        key={habit}
                        type="button"
                        onClick={() => toggleFormHabit(habit)}
                        className={`text-xs font-medium py-1.5 px-2.5 rounded-xl transition-colors cursor-pointer ${
                          checked
                            ? "bg-ink text-card"
                            : "bg-input text-ink-secondary hover:bg-sage"
                        }`}
                      >
                        {habit}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Extra custom habit tag */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink-secondary">
                  Add Custom Habit
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={habitText}
                    onChange={(e) => setHabitText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomHabitText();
                      }
                    }}
                    placeholder="e.g. Evening Walk"
                    className="os-input flex-1 py-2 px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={addCustomHabitText}
                    className="os-btn-primary px-3 py-2 flex items-center justify-center cursor-pointer"
                    title="Add habit"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              {/* Preview calculated score */}
              <div className="os-card-sage-soft px-4 py-3 flex items-center justify-between text-xs">
                <span className="text-ink-secondary font-medium">Expected Score</span>
                <span className="text-base font-semibold text-ink tabular-nums">
                  {expectedScore}%
                </span>
              </div>

              <button
                type="submit"
                className="os-btn-primary w-full py-3 px-4 text-sm font-semibold cursor-pointer"
              >
                Save Daily Habits
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
