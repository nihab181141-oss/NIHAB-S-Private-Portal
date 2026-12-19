/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { StudyTask } from "../types";
import {
  subscribeCollection,
  saveCollectionItem,
  patchCollectionItem,
  deleteCollectionItem,
} from "../services/localStore";
import {
  Mic,
  MicOff,
  Plus,
  Trash2,
  Target,
  Zap,
  BookMarked,
  RotateCcw,
  Timer,
  Check,
  AlertCircle,
  X,
} from "lucide-react";

export default function StudyCommandCenter() {
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [errorMsg, setErrorMsg] = useState("");

  // Voice State
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceSuccess, setVoiceSuccess] = useState(false);
  const recognitionRef = React.useRef<any>(null);
  const isListeningRef = React.useRef(false);
  const finalTranscriptRef = React.useRef("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  const [newTaskTitle, setNewTaskTitle] = useState("");

  useEffect(() => {
    const unsub = subscribeCollection("studyTasks", (items) => {
      setTasks(items);
    });
    return () => {
      unsub();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore cleanup errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  // Voice Timer
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isListening) {
      interval = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } else {
      setRecordingSeconds(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isListening]);

  // Focus Timer State
  const [timerMode, setTimerMode] = useState<"work" | "break">("work");
  const [workDuration, setWorkDuration] = useState(25);
  const [breakDuration, setBreakDuration] = useState(5);
  const [timeLeft, setTimeLeft] = useState(workDuration * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isTimerRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((t) => t - 1);
      }, 1000);
    } else if (isTimerRunning && timeLeft === 0) {
      if (timerMode === "work") {
        setTimerMode("break");
        setTimeLeft(breakDuration * 60);
      } else {
        setTimerMode("work");
        setTimeLeft(workDuration * 60);
      }
      setIsTimerRunning(false);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTimerRunning, timeLeft, timerMode, workDuration, breakDuration]);

  useEffect(() => {
    if (!isTimerRunning) {
      setTimeLeft(timerMode === "work" ? workDuration * 60 : breakDuration * 60);
    }
  }, [workDuration, breakDuration, timerMode, isTimerRunning]);

  const toggleTimer = () => setIsTimerRunning(!isTimerRunning);
  const resetTimer = () => {
    setIsTimerRunning(false);
    setTimeLeft(timerMode === "work" ? workDuration * 60 : breakDuration * 60);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const addTask = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const id = "task_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
    const newTask: StudyTask = {
      id,
      title: newTaskTitle.trim(),
      subject: "General",
      goalLevel: "daily",
      priority: "medium",
      status: "pending",
      dueDate: null,
      dueTime: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveCollectionItem("studyTasks", newTask);
    setNewTaskTitle("");
  };

  const toggleTaskStatus = (task: StudyTask) => {
    patchCollectionItem("studyTasks", task.id, {
      status: task.status === "completed" ? "pending" : "completed",
      updatedAt: new Date().toISOString(),
    });
  };

  const deleteTask = (taskId: string) => {
    if (!window.confirm("Delete this study task?")) return;
    deleteCollectionItem("studyTasks", taskId);
  };

  const startVoiceCapture = async () => {
    setTranscript("");
    setVoiceSuccess(false);
    setErrorMsg("");
    finalTranscriptRef.current = "";

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setErrorMsg(
        "Voice dictation is not supported in this browser. Please type your tasks instead."
      );
      inputRef.current?.focus();
      return;
    }

    // Check microphone permission cleanly before starting recognition
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (err: any) {
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setErrorMsg(
            "Microphone access is blocked. Allow microphone permission in your browser settings or type your task directly."
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setErrorMsg(
            "No microphone was detected on this device. Please type your task directly."
          );
        } else {
          setErrorMsg(
            "Could not access the microphone right now. Please type your task directly."
          );
        }
        inputRef.current?.focus();
        return;
      }
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = navigator.language || "en-US";

      let errored = false;

      recognition.onresult = (event: any) => {
        let interimTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscriptRef.current += event.results[i][0].transcript + " ";
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        setTranscript(finalTranscriptRef.current + interimTranscript);
      };

      recognition.onerror = (event: any) => {
        errored = true;
        isListeningRef.current = false;
        setIsListening(false);
        recognitionRef.current = null;

        const code = event?.error || "";
        if (code === "not-allowed" || code === "service-not-allowed") {
          setErrorMsg(
            "Microphone access is blocked. Allow microphone permission in your browser settings or type your task directly."
          );
          inputRef.current?.focus();
        } else if (code === "audio-capture") {
          setErrorMsg(
            "No microphone was detected on this device. Please type your task directly."
          );
          inputRef.current?.focus();
        } else if (code === "network") {
          setErrorMsg(
            "Voice recognition lost connection. Please check your internet or type your task."
          );
        } else if (code !== "aborted" && code !== "no-speech") {
          setErrorMsg(
            "Voice recognition stopped unexpectedly. Please try again or type your task."
          );
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        const wasListening = isListeningRef.current;
        isListeningRef.current = false;
        setIsListening(false);
        if (!errored && wasListening && finalTranscriptRef.current.trim()) {
          stopAndProcess(finalTranscriptRef.current);
        }
      };

      recognitionRef.current = recognition;
      isListeningRef.current = true;
      setIsListening(true);
      recognition.start();
    } catch {
      recognitionRef.current = null;
      isListeningRef.current = false;
      setIsListening(false);
      setErrorMsg(
        "Microphone access is unavailable in this window. Please type your task directly."
      );
      inputRef.current?.focus();
    }
  };

  const stopAndProcess = async (finalText?: string) => {
    const textToProcess = (finalText ?? (finalTranscriptRef.current || transcript)).trim();
    isListeningRef.current = false;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }

    setIsListening(false);
    finalTranscriptRef.current = "";
    if (!textToProcess) return;

    setIsProcessing(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/ai/process-study-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: textToProcess }),
      });
      const data = await res.json();

      if (data.tasks && Array.isArray(data.tasks)) {
        for (const generatedTask of data.tasks) {
          const id =
            "task_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
          const newTask: StudyTask = {
            id,
            title: generatedTask.title || "Untitled Task",
            subject: generatedTask.subject || "General",
            goalLevel: generatedTask.goalLevel || "daily",
            priority: generatedTask.priority || "medium",
            status: "pending",
            dueDate: null,
            dueTime: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          saveCollectionItem("studyTasks", newTask);
        }
      }
      setVoiceSuccess(true);
      setTimeout(() => setVoiceSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to process voice tasks:", err);
      setErrorMsg("Could not process voice tasks. Please try again.");
    } finally {
      setIsProcessing(false);
      setTranscript("");
    }
  };

  const completedCount = tasks.filter((t) => t.status === "completed").length;
  const pendingCount = tasks.length - completedCount;
  const progressPercentage =
    tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
  const focusScore =
    completedCount > 0 ? Math.min(100, Math.round(completedCount * 10 + progressPercentage / 2)) : 0;

  const getPriorityClasses = (priority: string) => {
    switch (priority) {
      case "critical":
        return "bg-negative-bg text-negative";
      case "high":
        return "bg-warning-bg text-warning";
      case "low":
        return "bg-sage-soft text-ink-secondary";
      default:
        return "bg-input text-ink-secondary";
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-8 text-left">
      {/* Page Header */}
      <div>
        <h1 className="text-[30px] sm:text-[34px] font-semibold tracking-[-0.03em] leading-[1.08] text-ink">
          Study OS
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Academic execution checklist, voice capture, and deep focus timer.
        </p>
      </div>

      {/* Analytics Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="os-card-white p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-ink-secondary">Progress</p>
          <p className="text-3xl font-semibold text-ink tabular-nums mt-2">
            {progressPercentage}%
          </p>
          <div className="w-full h-2 bg-track rounded-full overflow-hidden mt-3">
            <div
              className="h-full bg-ink rounded-full transition-all duration-500"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </div>

        <div className="os-card-sage p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-ink-secondary">Pending</p>
          <p className="text-3xl font-semibold text-ink tabular-nums mt-2">{pendingCount}</p>
          <p className="text-xs text-ink-muted mt-3">Tasks remaining</p>
        </div>

        <div className="os-card-sage p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-ink-secondary">Completed</p>
          <p className="text-3xl font-semibold text-ink tabular-nums mt-2">{completedCount}</p>
          <p className="text-xs text-ink-muted mt-3">Finished items</p>
        </div>

        <div className="os-card-white p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-ink-secondary flex items-center gap-1.5">
            <Zap size={13} className="text-ink" />
            Focus Score
          </p>
          <p className="text-3xl font-semibold text-ink tabular-nums mt-2">{focusScore}</p>
          <p className="text-xs text-ink-muted mt-3">Momentum index</p>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Capture & Task List */}
        <div className="lg:col-span-2 space-y-5">
          {/* Input Bar */}
          <div className="os-card-white p-2.5 flex items-center gap-2">
            <form onSubmit={addTask} className="flex-1 relative flex items-center">
              <Plus className="absolute left-3.5 text-ink-muted" size={18} />
              <input
                ref={inputRef}
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Type a study task or tap mic..."
                className="w-full py-3 pl-10 pr-3 rounded-2xl bg-input text-ink text-sm font-medium placeholder:text-ink-muted outline-none"
                disabled={isProcessing || isListening}
              />
            </form>

            <button
              type="button"
              onClick={() => (isListening ? stopAndProcess() : startVoiceCapture())}
              disabled={isProcessing}
              className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                isProcessing
                  ? "bg-sage text-ink-muted cursor-not-allowed"
                  : isListening
                  ? "bg-negative text-white"
                  : "os-btn-circle"
              }`}
              title="Dictate Study Tasks"
            >
              {isListening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
          </div>

          {errorMsg && (
            <div className="bg-warning-bg text-warning rounded-2xl px-4 py-3 flex items-start gap-2.5 text-sm font-medium">
              <AlertCircle size={17} className="shrink-0 mt-0.5" />
              <span className="flex-1">{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg("")}
                className="p-0.5 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
                aria-label="Dismiss notice"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {isListening && (
            <div className="os-card-white p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-negative-bg text-negative flex items-center justify-center mx-auto">
                <Mic size={22} />
              </div>
              <div>
                <h3 className="text-base font-semibold text-ink">Listening...</h3>
                <p className="text-xl font-semibold text-ink-secondary tabular-nums mt-0.5">
                  {formatTime(recordingSeconds)}
                </p>
              </div>
              <p className="text-sm text-ink-secondary italic max-w-md mx-auto">
                "{transcript || "Speak your study tasks..."}"
              </p>
              <button
                type="button"
                onClick={() => stopAndProcess()}
                className="os-btn-primary px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Stop & Process
              </button>
            </div>
          )}

          {isProcessing && (
            <div className="os-card-sage p-6 text-center space-y-2">
              <h3 className="text-sm font-semibold text-ink">Processing AI tasks...</h3>
              <p className="text-xs text-ink-secondary">
                Converting your voice note into structured checklist items.
              </p>
            </div>
          )}

          {voiceSuccess && (
            <div className="bg-positive-bg text-positive rounded-2xl p-4 flex items-center gap-2.5 text-sm font-medium">
              <Check size={18} />
              <span>Tasks extracted and added to your list.</span>
            </div>
          )}

          {/* Task List */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 px-1">
              <h2 className="text-[15px] font-semibold text-ink">Execution List</h2>
              <span className="text-xs font-semibold bg-ink text-card px-2 py-0.5 rounded-full tabular-nums">
                {pendingCount}
              </span>
            </div>

            {tasks.length === 0 ? (
              <div className="os-card-white p-12 text-center flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-sage-soft flex items-center justify-center text-ink-secondary mb-3">
                  <Target size={22} />
                </div>
                <p className="text-base font-semibold text-ink">Clear deck</p>
                <p className="text-sm text-ink-muted mt-1 max-w-xs">
                  Add a study task above or dictate items with the microphone.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {tasks.map((task) => {
                  const done = task.status === "completed";
                  return (
                    <div
                      key={task.id}
                      onClick={() => toggleTaskStatus(task)}
                      className={`p-4 rounded-[22px] flex items-center gap-3.5 transition-all cursor-pointer group ${
                        done
                          ? "bg-sage-soft opacity-70 hover:opacity-100"
                          : "os-card-white hover:shadow-md"
                      }`}
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          done ? "bg-ink text-card" : "border-2 border-track"
                        }`}
                      >
                        {done && <Check size={13} strokeWidth={2.5} />}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-sm font-medium transition-colors ${
                            done ? "line-through text-ink-muted" : "text-ink"
                          }`}
                        >
                          {task.title}
                        </p>
                        {!done && (
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-sage-soft text-ink-secondary px-2 py-0.5 rounded-full">
                              <BookMarked size={10} />
                              {task.subject}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize ${getPriorityClasses(
                                task.priority
                              )}`}
                            >
                              {task.priority}
                            </span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteTask(task.id);
                        }}
                        className="p-2 text-ink-muted hover:text-negative hover:bg-negative-bg rounded-xl transition-colors cursor-pointer shrink-0"
                        title="Delete task"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Signature Near-Black Pomodoro Focus Timer */}
        <div>
          <div className="bg-nav text-white rounded-[28px] p-6 sm:p-7 flex flex-col items-center text-center lg:sticky lg:top-6 shadow-[var(--shadow-dock)]">
            <div className="flex items-center gap-2 text-white/60 text-xs font-semibold tracking-wider uppercase mb-5">
              <Timer size={14} />
              <span>Focus Timer</span>
            </div>

            {/* Mode Switcher */}
            <div className="inline-flex bg-white/10 p-1 rounded-2xl mb-7">
              <button
                type="button"
                onClick={() => {
                  setTimerMode("work");
                  setIsTimerRunning(false);
                  setTimeLeft(workDuration * 60);
                }}
                className={`px-5 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                  timerMode === "work" ? "bg-white text-nav" : "text-white/70 hover:text-white"
                }`}
              >
                Work
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerMode("break");
                  setIsTimerRunning(false);
                  setTimeLeft(breakDuration * 60);
                }}
                className={`px-5 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                  timerMode === "break" ? "bg-white text-nav" : "text-white/70 hover:text-white"
                }`}
              >
                Break
              </button>
            </div>

            <div className="text-[64px] font-semibold tracking-[-0.04em] leading-none tabular-nums mb-7">
              {formatTime(timeLeft)}
            </div>

            <div className="flex items-center gap-3 w-full">
              <button
                type="button"
                onClick={toggleTimer}
                className={`flex-1 h-12 rounded-2xl text-sm font-semibold transition-opacity cursor-pointer hover:opacity-90 ${
                  isTimerRunning
                    ? "bg-white/15 text-white border border-white/20"
                    : "bg-white text-[#111312]"
                }`}
              >
                {isTimerRunning ? "Pause" : "Start Focus"}
              </button>
              <button
                type="button"
                onClick={resetTimer}
                className="w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Reset timer"
              >
                <RotateCcw size={18} />
              </button>
            </div>

            <div className="w-full mt-7 pt-6 border-t border-white/10 space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-white/70 font-medium">
                  <span>Work</span>
                  <span className="tabular-nums text-white">{workDuration}m</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="60"
                  step="5"
                  value={workDuration}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setWorkDuration(val);
                    if (timerMode === "work" && !isTimerRunning) setTimeLeft(val * 60);
                  }}
                  className="w-full accent-white h-1.5 bg-white/20 rounded-full cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs text-white/70 font-medium">
                  <span>Break</span>
                  <span className="tabular-nums text-white">{breakDuration}m</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="30"
                  step="1"
                  value={breakDuration}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setBreakDuration(val);
                    if (timerMode === "break" && !isTimerRunning) setTimeLeft(val * 60);
                  }}
                  className="w-full accent-white h-1.5 bg-white/20 rounded-full cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
