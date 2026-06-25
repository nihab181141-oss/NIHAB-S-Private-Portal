import React, { useState, useEffect } from "react";
import { db, OperationType, handleFirestoreError } from "../firebase";
import { collection, onSnapshot, query, orderBy, setDoc, doc } from "firebase/firestore";
import { BusinessIdea } from "../types";
import { Lightbulb, Plus, Mic, ChevronRight, MicOff, Check, Target, Layout, Rocket } from "lucide-react";
import BusinessIdeaWorkspace from "./BusinessIdeaWorkspace";

export default function BusinessIdeasLab({ userId }: { userId: string }) {
  const [ideas, setIdeas] = useState<BusinessIdea[]>([]);
  const [loading, setLoading] = useState(true);
  const [newIdeaName, setNewIdeaName] = useState("");
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  
  // Voice state
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [recognitionInstance, setRecognitionInstance] = useState<any>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceSuccess, setVoiceSuccess] = useState(false);

  useEffect(() => {
    const q = query(collection(db, "users", userId, "businessIdeas"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const fetchedIdeas: BusinessIdea[] = [];
      snapshot.forEach(doc => fetchedIdeas.push({ id: doc.id, ...doc.data() } as BusinessIdea));
      setIdeas(fetchedIdeas);
      setLoading(false);
    }, (err) => handleFirestoreError(err, OperationType.LIST, "businessIdeas"));
    return () => unsub();
  }, [userId]);

  // Voice Timer
  useEffect(() => {
    let interval: any = null;
    if (isListening) {
      interval = setInterval(() => {
        setRecordingSeconds(s => s + 1);
      }, 1000);
    } else {
      setRecordingSeconds(0);
    }
    return () => clearInterval(interval);
  }, [isListening]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const addIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIdeaName.trim()) return;
    try {
      const id = "idea_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
      const newIdea: BusinessIdea = {
        id,
        name: newIdeaName,
        description: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: "idea"
      };
      await setDoc(doc(db, "users", userId, "businessIdeas", id), newIdea);
      setNewIdeaName("");
      setSelectedIdeaId(id);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, "businessIdeas");
    }
  };

  const startVoiceCapture = () => {
    setIsListening(true);
    setTranscript("");
    setVoiceSuccess(false);
    
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      let finalTranscript = '';
      
      recognition.onresult = (event: any) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript + " ";
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        setTranscript(finalTranscript + interimTranscript);
      };
      
      recognition.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        stopAndProcess(finalTranscript);
      };
      
      recognition.onend = () => {
        if (isListening) stopAndProcess(finalTranscript);
      };
      
      recognition.start();
      setRecognitionInstance(recognition);
    } else {
      setTimeout(() => {
        stopAndProcess("AI-powered habit tracking app for busy professionals. We need a subscription model and focus on mobile first.");
      }, 3000);
    }
  };

  const stopAndProcess = async (finalText: string = transcript) => {
    if (recognitionInstance) {
      recognitionInstance.stop();
      setRecognitionInstance(null);
    }
    
    setIsListening(false);
    
    if (!finalText.trim()) return;
    
    setIsProcessing(true);
    try {
      // Create initial idea from transcript
      const id = "idea_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
      const newIdea: BusinessIdea = {
        id,
        name: finalText.substring(0, 50) + (finalText.length > 50 ? "..." : ""),
        description: finalText,
        notes: `## Voice Transcript\n\n${finalText}\n\n*Processing AI insights...*`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: "idea"
      };
      
      await setDoc(doc(db, "users", userId, "businessIdeas", id), newIdea);
      setVoiceSuccess(true);
      setTimeout(() => setVoiceSuccess(false), 3000);
      
      // Async process in background
      fetch("/api/ai/process-voice-idea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: finalText })
      })
      .then(res => res.json())
      .then(async data => {
        if (data.analysis) {
          const updatedIdea = {
            notes: `## Voice Transcript\n\n${finalText}\n\n---\n\n## AI Analysis\n\n${data.analysis}`
          };
          await setDoc(doc(db, "users", userId, "businessIdeas", id), updatedIdea, { merge: true });
        }
      })
      .catch(console.error);

    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, "businessIdeas");
    } finally {
      setIsProcessing(false);
      setTranscript("");
    }
  };

  if (loading) return <div className="p-10 text-amber-600 font-medium animate-pulse">Loading Business Lab...</div>;

  if (selectedIdeaId) {
    return (
      <div className="h-full bg-neutral-50 p-2 md:p-6">
        <BusinessIdeaWorkspace 
          userId={userId} 
          ideaId={selectedIdeaId} 
          onBack={() => setSelectedIdeaId(null)} 
        />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6 md:space-y-8 bg-amber-50 min-h-[calc(100vh-2rem)] rounded-3xl border-2 border-amber-100 shadow-sm relative overflow-hidden">
      
      {/* Decorative background circle */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-amber-400/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>

      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-amber-200 shadow-sm relative z-10">
        <div className="flex items-center gap-4">
          <div className="p-4 bg-amber-100 rounded-2xl border-2 border-amber-200 text-amber-600">
            <Lightbulb size={32} />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-amber-950">IDEAS LAB</h1>
            <p className="text-sm font-medium text-amber-700 mt-1">Startup incubator & project workspace.</p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 md:gap-8 relative z-10">
        <div className="lg:col-span-3 space-y-6">
          <div className="bg-white p-2 rounded-3xl border-2 border-amber-200 shadow-sm flex flex-col md:flex-row gap-2">
            <form onSubmit={addIdea} className="flex-1 relative flex items-center">
              <input
                type="text"
                value={newIdeaName}
                onChange={(e) => setNewIdeaName(e.target.value)}
                placeholder="Name a new project or press mic..."
                className="w-full p-4 pl-12 rounded-2xl bg-amber-50/50 border-2 border-transparent focus:border-amber-300 outline-none transition-all text-amber-950 font-medium placeholder:text-amber-400"
                disabled={isProcessing || isListening}
              />
              <Plus className="absolute left-4 text-amber-400" size={24} />
            </form>
            <button 
              type="button"
              onClick={() => isListening ? stopAndProcess() : startVoiceCapture()}
              disabled={isProcessing}
              className={`shrink-0 md:w-16 h-14 md:h-auto rounded-2xl flex items-center justify-center font-bold transition-all border-2 ${
                isProcessing ? "bg-amber-100 text-amber-400 border-amber-200 cursor-not-allowed" :
                isListening 
                  ? "bg-red-500 text-white border-red-600 shadow-md animate-pulse" 
                  : "bg-amber-600 text-white border-amber-700 hover:bg-amber-500 shadow-sm"
              }`}
              title="Voice Capture Idea"
            >
              {isListening ? <MicOff size={24} /> : <Mic size={24} />}
            </button>
          </div>

          {/* Voice States */}
          {isListening && (
            <div className="bg-red-50 border-2 border-red-200 rounded-3xl p-6 shadow-sm text-center space-y-4 animate-in fade-in slide-in-from-top-2">
              <div className="flex justify-center">
                <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center animate-bounce">
                  <Mic size={32} />
                </div>
              </div>
              <div>
                <h3 className="text-red-900 font-bold text-lg">Listening...</h3>
                <p className="text-red-600 font-mono text-xl mt-1">{formatTime(recordingSeconds)}</p>
              </div>
              <p className="text-red-700 font-medium italic">"{transcript || "Speak your idea..."}"</p>
              <button 
                onClick={() => stopAndProcess()}
                className="mx-auto flex items-center gap-2 px-6 py-3 bg-red-600 text-white font-bold rounded-xl shadow-sm hover:bg-red-700 transition-colors"
              >
                <div className="w-3 h-3 bg-white rounded-sm" /> Stop & Process
              </button>
            </div>
          )}

          {isProcessing && (
            <div className="bg-amber-50 border-2 border-amber-200 rounded-3xl p-8 shadow-sm text-center space-y-4">
              <div className="flex justify-center">
                <div className="w-12 h-12 border-4 border-amber-200 border-t-amber-600 rounded-full animate-spin"></div>
              </div>
              <h3 className="text-amber-900 font-bold text-lg">Processing AI Analysis...</h3>
              <p className="text-amber-600 font-medium text-sm">Structuring your idea into a workspace.</p>
            </div>
          )}

          {voiceSuccess && (
            <div className="bg-emerald-50 border-2 border-emerald-200 rounded-3xl p-4 shadow-sm flex items-center gap-3 text-emerald-700 animate-in fade-in slide-in-from-top-2">
              <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center shrink-0">
                <Check size={20} className="text-emerald-600" />
              </div>
              <div className="font-bold">Project captured and analyzing!</div>
            </div>
          )}

          <section className="space-y-4">
            <div className="flex items-center justify-between pl-2">
              <h2 className="text-[11px] font-black text-amber-600 uppercase tracking-widest">Active Projects</h2>
              <span className="text-xs font-bold text-amber-700 bg-amber-100 px-3 py-1 rounded-lg">{ideas.length} total</span>
            </div>
            
            {ideas.length === 0 ? (
              <div className="text-center p-12 border-2 border-dashed border-amber-200 rounded-3xl bg-white text-amber-400 flex flex-col items-center">
                <Rocket className="w-16 h-16 mb-4 opacity-50" />
                <p className="font-bold text-amber-800 text-lg">No projects yet.</p>
                <p className="text-sm font-medium mt-1">Start by typing an idea or using the microphone.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ideas.map(idea => (
                  <div 
                    key={idea.id} 
                    onClick={() => setSelectedIdeaId(idea.id || null)}
                    className="group p-6 rounded-3xl bg-white border-2 border-amber-100 hover:border-amber-300 hover:shadow-md transition-all flex flex-col gap-4 cursor-pointer relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 bg-amber-50 rounded-full blur-xl -translate-y-1/2 translate-x-1/2 group-hover:scale-150 transition-transform"></div>
                    
                    <div className="flex items-start justify-between gap-4 relative z-10">
                      <div className="space-y-1.5 flex-1">
                        <h3 className="font-black text-lg text-amber-950 leading-tight line-clamp-2">{idea.name}</h3>
                        <p className="text-sm font-medium text-amber-700/80 line-clamp-2">{idea.description || "Open workspace to add details."}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between mt-auto pt-4 border-t-2 border-amber-50 relative z-10">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-1 bg-amber-100 text-amber-800 rounded-lg text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                          <Target size={10} />
                          {idea.status}
                        </span>
                        {idea.revenueModel && (
                          <span className="px-2 py-1 bg-emerald-100 text-emerald-800 rounded-lg text-[9px] font-black uppercase tracking-wider">
                            {idea.revenueModel}
                          </span>
                        )}
                      </div>
                      <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center shrink-0 group-hover:bg-amber-100 group-hover:text-amber-600 text-amber-300 transition-colors">
                        <ChevronRight size={18} strokeWidth={3} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right side info panel */}
        <div className="hidden lg:block space-y-6">
          <div className="bg-amber-600 text-white p-6 rounded-3xl border-2 border-amber-700 shadow-md relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/50 rounded-full blur-2xl -translate-y-1/2 translate-x-1/3"></div>
            <div className="relative z-10">
              <div className="flex items-center gap-2 text-amber-200 font-bold tracking-widest text-xs uppercase mb-3">
                <Layout size={16} />
                <span>Workspace</span>
              </div>
              <h3 className="text-xl font-black mb-2 leading-tight">Project Incubator</h3>
              <p className="text-sm font-medium text-amber-100 leading-relaxed mb-6">
                Turn thoughts into structured projects. Use voice to dump ideas, and let AI analyze the market potential.
              </p>
              <ul className="space-y-3 text-sm font-bold text-amber-50">
                <li className="flex items-center gap-2"><Check size={16} className="text-amber-300" /> Structure ideas</li>
                <li className="flex items-center gap-2"><Check size={16} className="text-amber-300" /> Analyze markets</li>
                <li className="flex items-center gap-2"><Check size={16} className="text-amber-300" /> Track finances</li>
                <li className="flex items-center gap-2"><Check size={16} className="text-amber-300" /> Voice integration</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
