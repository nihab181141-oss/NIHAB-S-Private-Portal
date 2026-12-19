/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { BusinessIdea } from "../types";
import {
  subscribeCollection,
  saveCollectionItem,
  patchCollectionItem,
} from "../services/localStore";
import {
  Lightbulb,
  Plus,
  Mic,
  MicOff,
  Check,
  Target,
  Layout,
  Rocket,
  ArrowUpRight,
  AlertCircle,
  X,
} from "lucide-react";
import BusinessIdeaWorkspace from "./BusinessIdeaWorkspace";

export default function BusinessIdeasLab() {
  const [ideas, setIdeas] = useState<BusinessIdea[]>([]);
  const [newIdeaName, setNewIdeaName] = useState("");
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);

  // Voice state
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceSuccess, setVoiceSuccess] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = React.useRef<any>(null);
  const isListeningRef = React.useRef(false);
  const finalTranscriptRef = React.useRef("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = subscribeCollection("businessIdeas", (items) => {
      setIdeas(items);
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

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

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

  const startVoiceCapture = async () => {
    setVoiceError(null);
    setVoiceSuccess(false);
    setTranscript("");
    finalTranscriptRef.current = "";

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceError(
        "Voice dictation is not supported in this browser. Please type your idea instead."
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
          setVoiceError(
            "Microphone access is blocked. Allow microphone permission in your browser settings or type your idea directly."
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setVoiceError(
            "No microphone was detected on this device. You can type your idea directly."
          );
        } else {
          setVoiceError(
            "Could not access the microphone right now. Please type your idea directly."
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
          setVoiceError(
            "Microphone access is blocked. Allow microphone permission in your browser settings or type your idea directly."
          );
          inputRef.current?.focus();
        } else if (code === "audio-capture") {
          setVoiceError(
            "No microphone was detected on this device. Please type your idea directly."
          );
          inputRef.current?.focus();
        } else if (code === "network") {
          setVoiceError(
            "Voice recognition lost connection. Please check your internet or type your idea."
          );
        } else if (code !== "aborted" && code !== "no-speech") {
          setVoiceError(
            "Voice recognition stopped unexpectedly. Please try again or type your idea."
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
      setVoiceError(
        "Microphone access is unavailable in this window. Please type your idea directly."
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
    try {
      const id = "idea_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
      const newIdea: BusinessIdea = {
        id,
        name: textToProcess.substring(0, 50) + (textToProcess.length > 50 ? "..." : ""),
        description: textToProcess,
        notes: `## Voice Transcript\n\n${textToProcess}\n\n*Processing AI insights...*`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: "idea",
      };

      saveCollectionItem("businessIdeas", newIdea);
      setVoiceSuccess(true);
      setTimeout(() => setVoiceSuccess(false), 3000);

      // Async AI enrichment
      fetch("/api/ai/process-voice-idea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: textToProcess }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.analysis) {
            patchCollectionItem("businessIdeas", id, {
              notes: `## Voice Transcript\n\n${textToProcess}\n\n---\n\n## AI Analysis\n\n${data.analysis}`,
              updatedAt: new Date().toISOString(),
            });
          }
        })
        .catch(console.error);
    } finally {
      setIsProcessing(false);
      setTranscript("");
    }
  };

  if (selectedIdeaId) {
    return (
      <BusinessIdeaWorkspace
        ideaId={selectedIdeaId}
        onBack={() => setSelectedIdeaId(null)}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-8 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] sm:text-[34px] font-semibold tracking-[-0.03em] leading-[1.08] text-ink">
            Ideas Lab
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Startup incubator & voice-powered venture workspace.
          </p>
        </div>
        <span className="text-xs font-semibold bg-ink text-card px-3 py-1.5 rounded-full self-start tabular-nums">
          {ideas.length} {ideas.length === 1 ? "project" : "projects"}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Main */}
        <div className="lg:col-span-2 space-y-5">
          {/* Capture Input Bar */}
          <div className="os-card-white p-2.5 flex items-center gap-2">
            <form onSubmit={addIdea} className="flex-1 relative flex items-center">
              <Plus className="absolute left-3.5 text-ink-muted" size={18} />
              <input
                ref={inputRef}
                type="text"
                value={newIdeaName}
                onChange={(e) => setNewIdeaName(e.target.value)}
                placeholder="Name a new project or tap mic..."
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
              title="Voice Capture Idea"
            >
              {isListening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
          </div>

          {voiceError && (
            <div className="bg-warning-bg text-warning rounded-2xl px-4 py-3 flex items-start gap-2.5 text-sm font-medium">
              <AlertCircle size={17} className="shrink-0 mt-0.5" />
              <span className="flex-1">{voiceError}</span>
              <button
                type="button"
                onClick={() => setVoiceError(null)}
                className="p-0.5 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
                aria-label="Dismiss notice"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* Voice States */}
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
                "{transcript || "Speak your venture idea..."}"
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
              <h3 className="text-sm font-semibold text-ink">Processing AI analysis...</h3>
              <p className="text-xs text-ink-secondary">
                Structuring your transcript into a project workspace.
              </p>
            </div>
          )}

          {voiceSuccess && (
            <div className="bg-positive-bg text-positive rounded-2xl p-4 flex items-center gap-3 text-sm font-medium">
              <Check size={18} />
              <span>Project captured and analyzing in the background.</span>
            </div>
          )}

          {/* Active Projects Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[15px] font-semibold text-ink">Active Projects</h2>
            </div>

            {ideas.length === 0 ? (
              <div className="os-card-white p-12 text-center flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-sage-soft flex items-center justify-center text-ink-secondary mb-4">
                  <Rocket size={26} />
                </div>
                <p className="text-base font-semibold text-ink">No projects yet</p>
                <p className="text-sm text-ink-muted mt-1 max-w-xs">
                  Type a project name above or tap the microphone to capture an idea.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ideas.map((idea) => (
                  <button
                    key={idea.id}
                    type="button"
                    onClick={() => setSelectedIdeaId(idea.id)}
                    className="os-card-white p-6 text-left flex flex-col gap-4 hover:shadow-md transition-shadow cursor-pointer group"
                  >
                    <div className="flex items-start justify-between gap-3 w-full">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[17px] font-semibold text-ink leading-snug line-clamp-2">
                          {idea.name}
                        </h3>
                        <p className="text-xs text-ink-secondary mt-1.5 line-clamp-2 leading-relaxed">
                          {idea.description || "Open workspace to structure market, finances, and strategy."}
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
                        <span className="text-[11px] font-semibold bg-positive-bg text-positive px-2.5 py-1 rounded-full">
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
          <div className="os-card-sage p-6 space-y-5 lg:sticky lg:top-6">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-card flex items-center justify-center text-ink">
                <Lightbulb size={20} />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold text-ink">Project Incubator</h2>
                <p className="text-xs text-ink-secondary">Structured ideation</p>
              </div>
            </div>

            <p className="text-sm text-ink-secondary leading-relaxed">
              Turn raw thoughts into focused ventures. Speak your ideas aloud or type a title to build a dedicated strategy workspace.
            </p>

            <ul className="space-y-3 text-sm text-ink">
              {[
                { label: "Structure core identity & vision", icon: Layout },
                { label: "Analyze market & competition", icon: Target },
                { label: "Forecast startup budget & profit", icon: Check },
                { label: "Voice capture with AI notes", icon: Mic },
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
