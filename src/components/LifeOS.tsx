/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { db, OperationType, handleFirestoreError } from "../firebase";
import { collection, doc, setDoc, deleteDoc, onSnapshot, query, orderBy, limit } from "firebase/firestore";
import { LifeLog } from "../types";
import { 
  BookOpen, 
  Dumbbell, 
  Moon, 
  Sparkles, 
  CheckCircle2, 
  Trash2, 
  RefreshCw, 
  Calendar,
  Heart,
  TrendingUp,
  Sliders,
  Plus
} from "lucide-react";
import { motion } from "motion/react";

interface LifeOSProps {
  userId: string;
}

const COMMON_HABITS = [
  "Awake for Tahajjud",
  "Morning Adhkar Done",
  "No Sugar Core Day",
  "Deep Work Session",
  "Networking/SaaS Outreach",
  "Family Connection",
  "Cold Shower Protocol"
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

export default function LifeOS({ userId }: LifeOSProps) {
  const [logs, setLogs] = useState<LifeLog[]>([]);
  const [loading, setLoading] = useState(true);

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

  const collPath = `users/${userId}/lifelogs`;

  // Real-time synchronization
  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, "users", userId, "lifelogs"), orderBy("date", "desc"), limit(60));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: LifeLog[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as LifeLog);
      });
      setLogs(items);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, collPath);
    });

    return () => unsubscribe();
  }, [userId]);

  const activeLog = logs[0] || null;

  // Compute stats
  const averageLifeScore = logs.length > 0
    ? Math.round(logs.reduce((sum, l) => sum + (l.lifeScore || 0), 0) / logs.length)
    : 0;

  // Calculate consistency score (percentage of logs where lifeScore is >= 75)
  const consistencyScore = logs.length > 0
    ? Math.round((logs.filter(l => (l.lifeScore || 0) >= 70).length / logs.length) * 100)
    : 0;

  const averageStudyHrs = logs.length > 0
    ? (logs.reduce((sum, l) => sum + (l.studyHours || 0), 0) / logs.length).toFixed(1)
    : "0.0";

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;

    // Daily snapshot uses YYYY-MM-DD format as document ID
    const id = date;
    const docRef = doc(db, "users", userId, "lifelogs", id);

    const partialLog: Partial<LifeLog> = {
      studyHours: parseFloat(studyHours) || 0,
      gym,
      sleepHours: parseFloat(sleepHours) || 0,
      prayersCount: parseInt(prayersCount) || 0,
      quranPages: parseInt(quranPages) || 0,
      productivityScore: parseInt(productivityScore) || 0,
    };

    const calculatedScore = computeDailyLifeScore(partialLog);

    const fullLog: LifeLog = {
      id,
      date,
      studyHours: partialLog.studyHours!,
      gym: partialLog.gym!,
      sleepHours: partialLog.sleepHours!,
      prayersCount: partialLog.prayersCount!,
      quranPages: partialLog.quranPages!,
      productivityScore: partialLog.productivityScore!,
      dailyHabits: customHabits,
      lifeScore: calculatedScore,
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(docRef, fullLog);
      // Reset some inputs but keep the date for reference
      setStudyHours("");
      setGym(false);
      setSleepHours("");
      setQuranPages("");
      setCustomHabits([]);
    } catch (err: any) {
      console.error(err);
      handleFirestoreError(err, OperationType.WRITE, `users/${userId}/lifelogs/${id}`);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    if (!window.confirm("Verify: Permanently delete this daily Life OS log entry?")) return;
    try {
      await deleteDoc(doc(db, "users", userId, "lifelogs", logId));
    } catch (err: any) {
      console.error(err);
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}/lifelogs/${logId}`);
    }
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
      setCustomHabits(customHabits.filter(h => h !== habit));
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
    <div id="life-os-workspace" className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-neutral-800 font-sans text-left">
      {/* KPI Performance banners */}
      <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Average Life Score Card */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_8px_30px_rgb(0,0,0,0.012)]">
          <div>
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest block font-sans">Compounded Life Score</span>
            <span className="text-3xl font-extrabold text-emerald-600 mt-2 block">{averageLifeScore}/100</span>
          </div>
          <div className="flex items-center gap-1 text-xs font-medium text-emerald-500">
            <Sparkles size={14} />
            <span>Spiritual & health compounding</span>
          </div>
        </div>

        {/* Consistency Quotient */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_8px_30px_rgb(0,0,0,0.012)]">
          <div>
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest block font-sans">Consistency Quotient</span>
            <span className="text-3xl font-extrabold text-neutral-900 mt-2 block">{consistencyScore}%</span>
          </div>
          <div className="flex items-center gap-1 text-xs font-medium text-neutral-500">
            <TrendingUp size={14} />
            <span>Habit discipline frequency</span>
          </div>
        </div>

        {/* Daily Study Velocity */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_8px_30px_rgb(0,0,0,0.012)]">
          <div>
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest block font-sans">Mean Study Velocity</span>
            <span className="text-3xl font-extrabold text-amber-600 mt-2 block">{averageStudyHrs} hrs/day</span>
          </div>
          <div className="flex items-center gap-1 text-xs font-medium text-amber-500">
            <BookOpen size={14} />
            <span>High priority compound focus</span>
          </div>
        </div>
      </div>

      {/* Main Historical Diary Log */}
      <div className="lg:col-span-2 space-y-6">
        {/* Live Daily review panel if exists */}
        {activeLog && (
          <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3 mb-4">
              <div className="flex items-center gap-1.5">
                <Heart size={15} className="text-red-500" />
                <span className="text-xs font-mono uppercase tracking-wider font-bold text-neutral-400">TODAY'S LIFE OS SNAPSHOT</span>
              </div>
              <span className="text-xs font-bold text-emerald-600">Score: {activeLog.lifeScore}%</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-150">
                <span className="text-neutral-450 block">Focus/Study Hours</span>
                <span className="text-sm font-semibold mt-1 block text-neutral-850">{activeLog.studyHours} hours</span>
              </div>
              <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-150">
                <span className="text-neutral-450 block">Gym Session</span>
                <span className="text-sm font-semibold mt-1 block flex items-center gap-1.5 text-neutral-850">
                  <Dumbbell size={13} className={activeLog.gym ? "text-emerald-500" : "text-neutral-400"} />
                  {activeLog.gym ? "Completed" : "Rest Period"}
                </span>
              </div>
              <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-150">
                <span className="text-neutral-450 block">Sleep Pattern</span>
                <span className="text-sm font-semibold mt-1 block flex items-center gap-1.5 text-neutral-850">
                  <Moon size={13} className="text-indigo-500" />
                  {activeLog.sleepHours} hours
                </span>
              </div>
              <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-150">
                <span className="text-neutral-450 block">Solah & Prayers</span>
                <span className="text-sm font-semibold mt-1 block text-neutral-850">{activeLog.prayersCount} / 5 Logged</span>
              </div>
              <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-150">
                <span className="text-neutral-450 block">Quran Core Reading</span>
                <span className="text-sm font-semibold mt-1 block text-neutral-850">{activeLog.quranPages} pages</span>
              </div>
              <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-150">
                <span className="text-neutral-455 block">Productivity Score</span>
                <span className="text-sm font-semibold mt-1 block text-neutral-850">{activeLog.productivityScore} / 100</span>
              </div>
            </div>

            {activeLog.dailyHabits && activeLog.dailyHabits.length > 0 && (
              <div className="mt-4 border-t border-neutral-100 pt-4">
                <span className="text-[10px] font-mono text-neutral-450 uppercase tracking-widest block mb-2">Logged Habits Checklist</span>
                <div className="flex flex-wrap gap-2">
                  {activeLog.dailyHabits.map((habit, idx) => (
                    <span key={idx} className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-55 border border-emerald-100 py-1 px-3 rounded-xl font-mono">
                      <CheckCircle2 size={12} />
                      {habit}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* List of historic days */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5 mb-4">
            <span className="font-extrabold text-xs font-sans tracking-widest uppercase text-neutral-400">Historic Life OS logs</span>
            <Calendar size={15} className="text-neutral-400" />
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-2">
              <RefreshCw className="animate-spin text-neutral-400" size={20} />
              <span className="text-xs text-neutral-400 font-mono">LOADING DISCIPLINE STATS...</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="py-16 text-center text-xs text-neutral-400 font-mono">
              NO HABIT LOG SNAPSHOTS STORED YET.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {logs.map((log) => (
                <div key={log.id} className="py-4 flex items-center justify-between hover:bg-neutral-50 px-2 rounded-2xl transition-colors group">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono text-neutral-400">{log.date}</span>
                    <div>
                      <span className="text-sm font-semibold text-neutral-850 block">Daily Performance Score</span>
                      <span className="text-[11px] font-sans text-neutral-450 block mt-0.5">Prayers: {log.prayersCount} • Focus: {log.studyHours}h • Quran: {log.quranPages}p</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className={`text-[10px] font-sans font-bold py-1 px-3 rounded-lg border uppercase tracking-wider ${
                      log.lifeScore >= 80 
                        ? "bg-emerald-50 border-emerald-100 text-emerald-600" 
                        : log.lifeScore >= 50 
                          ? "bg-sky-50 border-sky-100 text-sky-600" 
                          : "bg-neutral-100 border-neutral-200 text-neutral-500"
                    }`}>
                      {log.lifeScore}% Base
                    </span>
                    <button
                      onClick={() => populateFields(log)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-sans border border-neutral-200 bg-white px-2.5 py-1 rounded-xl hover:border-neutral-400 text-neutral-600 font-medium cursor-pointer shadow-sm"
                    >
                      RESTORE
                    </button>
                    <button
                      onClick={() => handleDeleteLog(log.id)}
                      className="text-neutral-400 hover:text-red-500 p-1.5 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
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

      {/* Diary Entry Form */}
      <div>
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 sticky top-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5 mb-4">
            <span className="font-extrabold text-xs font-sans tracking-widest uppercase text-neutral-400 font-semibold">Insert Habits Snapshot</span>
            <Sliders size={14} className="text-neutral-400" />
          </div>

          <form onSubmit={handleSaveLog} className="space-y-4 text-xs font-sans">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-sans font-semibold uppercase text-neutral-400 tracking-wider">Calendar Timestamp</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-white border border-neutral-200 rounded-xl py-2 px-3 text-neutral-800 focus:border-neutral-400 outline-none font-sans"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Study Hours</label>
                <input
                  type="number"
                  step="0.5"
                  value={studyHours}
                  onChange={(e) => setStudyHours(e.target.value)}
                  placeholder="e.g. 4.5"
                  className="w-full bg-white border border-neutral-200 rounded-xl py-1.5 px-2.5 text-neutral-800 text-xs font-semibold outline-none focus:border-neutral-400"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Sleep (Hrs)</label>
                <input
                  type="number"
                  step="0.5"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(e.target.value)}
                  placeholder="e.g. 7"
                  className="w-full bg-white border border-neutral-200 rounded-xl py-1.5 px-2.5 text-neutral-800 text-xs font-semibold outline-none focus:border-neutral-400"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Logged Solah</label>
                <select
                  value={prayersCount}
                  onChange={(e) => setPrayersCount(e.target.value)}
                  className="w-full bg-white border border-neutral-200 text-neutral-800 rounded-xl py-1.5 px-2.5 focus:border-neutral-400 outline-none font-sans cursor-pointer text-xs font-semibold"
                >
                  <option value="5">5 (Strict Cong.)</option>
                  <option value="4">4 / 5 prayers</option>
                  <option value="3">3 / 5 prayers</option>
                  <option value="2">2 / 5 prayers</option>
                  <option value="1">1 / 5 prayers</option>
                  <option value="0">0 (Missed Day)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium font-sans">Quran (Pages)</label>
                <input
                  type="number"
                  value={quranPages}
                  onChange={(e) => setQuranPages(e.target.value)}
                  placeholder="e.g. 10"
                  className="w-full bg-white border border-neutral-200 rounded-xl py-1.5 px-2.5 text-neutral-800 text-xs font-semibold outline-none focus:border-neutral-400"
                />
              </div>
            </div>

            {/* Gym checkbox toggle */}
            <div className="flex items-center justify-between bg-neutral-50 border border-neutral-150 rounded-xl p-3 shadow-sm">
              <span className="font-sans text-[10px] text-neutral-450 uppercase tracking-widest font-bold">Gym Workout Met</span>
              <button
                type="button"
                onClick={() => setGym(!gym)}
                className={`w-12 h-6.5 rounded-full p-1 transition-colors outline-none cursor-pointer ${gym ? "bg-emerald-500" : "bg-neutral-300"}`}
              >
                <div className={`w-4.5 h-4.5 rounded-full bg-white transition-all shadow-sm ${gym ? "translate-x-5.5" : "translate-x-0"}`} />
              </button>
            </div>

            {/* Productivity slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[10px] font-mono uppercase text-neutral-400 tracking-wider">
                <span>Productivity Index</span>
                <span className="text-emerald-600 font-semibold">{productivityScore}/100</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={productivityScore}
                onChange={(e) => setProductivityScore(e.target.value)}
                className="w-full accent-[#828282] bg-neutral-100 h-1.5 rounded-lg outline-none cursor-pointer"
              />
            </div>

            {/* Common Habits selection checklist */}
            <div className="space-y-2">
              <label className="block text-[10px] font-sans font-semibold uppercase text-neutral-400 tracking-wider">Specific Rituals Met</label>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_HABITS.map((habit) => {
                  const isChecked = customHabits.includes(habit);
                  return (
                    <button
                      key={habit}
                      type="button"
                      onClick={() => toggleFormHabit(habit)}
                      className={`text-[9.5px] font-sans font-semibold py-1 px-3 rounded-lg border transition-all cursor-pointer ${
                        isChecked 
                          ? "bg-emerald-50 border-emerald-150 text-emerald-600" 
                          : "bg-white border-neutral-200 text-neutral-600 hover:border-neutral-400"
                      }`}
                    >
                      {habit}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Add Custom Habit */}
            <div className="space-y-1.5 pt-2">
              <label className="block text-[10px] font-sans font-semibold uppercase text-neutral-400 tracking-wider">Attach custom habit tag</label>
              <div className="flex gap-1.5 font-sans">
                <input
                  type="text"
                  value={habitText}
                  onChange={(e) => setHabitText(e.target.value)}
                  placeholder="e.g. Deep Meditation"
                  className="flex-1 bg-white border border-neutral-200 rounded-xl py-1.5 px-3 text-neutral-800 placeholder-neutral-400 outline-none text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={addCustomHabitText}
                  className="bg-[#828282] hover:bg-[#6c6c6c] border border-transparent p-2 rounded-xl text-white font-bold cursor-pointer shrink-0 transition-colors"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* Form calculated review info */}
            <div className="bg-neutral-50 rounded-2xl p-3 border border-neutral-150 text-[10px] font-mono text-neutral-450">
              Expected dynamic score yielded will equal{" "}
              <strong className="text-emerald-600 font-bold">
                {computeDailyLifeScore({
                  studyHours: parseFloat(studyHours) || 0,
                  gym,
                  sleepHours: parseFloat(sleepHours) || 0,
                  prayersCount: parseInt(prayersCount) || 0,
                  quranPages: parseInt(quranPages) || 0,
                  productivityScore: parseInt(productivityScore) || 0,
                })}%
              </strong>
            </div>

            <button
              type="submit"
              className="w-full bg-[#828282] hover:bg-[#6c6c6c] text-white font-bold py-3 px-4 rounded-xl text-center uppercase tracking-wider block shadow-sm cursor-pointer transition-colors mt-6"
            >
              Document Core Habits
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
