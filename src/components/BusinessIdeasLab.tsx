import React, { useState, useEffect } from "react";
import { db, OperationType, handleFirestoreError } from "../firebase";
import { collection, onSnapshot, query, orderBy, setDoc, doc } from "firebase/firestore";
import { BusinessIdea } from "../types";
import { Lightbulb, Plus, Mic, ChevronRight, MicOff, X, Clock } from "lucide-react";
import BusinessIdeaWorkspace from "./BusinessIdeaWorkspace";

export default function BusinessIdeasLab({ userId }: { userId: string }) {
  const [ideas, setIdeas] = useState<BusinessIdea[]>([]);
  const [loading, setLoading] = useState(true);
  const [newIdeaName, setNewIdeaName] = useState("");
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  
  // Voice state
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [listeningDuration, setListeningDuration] = useState<number | null>(null);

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

  const [transcript, setTranscript] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [recognitionInstance, setRecognitionInstance] = useState<any>(null);

  const startVoiceCapture = (minutes: number) => {
    setShowVoiceMenu(false);
    setIsListening(true);
    setListeningDuration(minutes);
    setTranscript("");
    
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
      
      setTimeout(() => {
        if (isListening) {
          recognition.stop();
        }
      }, minutes * 60 * 1000);
      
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
    setListeningDuration(null);
    
    if (!finalText.trim()) return;
    
    setIsProcessing(true);
    try {
      // Create initial idea from transcript
      const id = "idea_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
      const newIdea: BusinessIdea = {
        id,
        name: finalText.substring(0, 50) + (finalText.length > 50 ? "..." : ""),
        description: finalText,
        notes: `## Original Voice Transcript\n\n${finalText}\n\n*Processing AI insights...*`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: "idea"
      };
      
      await setDoc(doc(db, "users", userId, "businessIdeas", id), newIdea);
      setSelectedIdeaId(id);
      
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
            notes: `## Original Voice Transcript\n\n${finalText}\n\n---\n\n## AI Analysis\n\n${data.analysis}`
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

  if (loading) return <div className="p-10 text-neutral-500">Loading your ideas...</div>;

  if (selectedIdeaId) {
    return (
      <div className="h-full bg-[#fcfcfb] p-2 md:p-6">
        <BusinessIdeaWorkspace 
          userId={userId} 
          ideaId={selectedIdeaId} 
          onBack={() => setSelectedIdeaId(null)} 
        />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto space-y-8 bg-[#FAFAFA] min-h-[calc(100vh-2rem)] rounded-3xl border border-neutral-200/50 shadow-[0_4px_24px_rgb(0,0,0,0.02)] relative">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-amber-50 rounded-2xl border border-amber-100">
            <Lightbulb size={28} className="text-amber-500" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-neutral-900">Future Business Ideas</h1>
            <p className="text-sm text-neutral-500 mt-1">Your personal incubator and startup workspace.</p>
          </div>
        </div>
      </header>

      <form onSubmit={addIdea} className="relative flex items-center gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            value={newIdeaName}
            onChange={(e) => setNewIdeaName(e.target.value)}
            placeholder="Type a new business idea..."
            className="w-full p-4 pl-12 rounded-2xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none transition-all shadow-sm text-neutral-900 placeholder:text-neutral-400"
          />
          <Plus className="absolute left-4 top-4 text-neutral-400" size={24} />
        </div>
        <div className="relative">
          <button 
            type="button"
            onClick={() => isListening ? setIsListening(false) : setShowVoiceMenu(!showVoiceMenu)}
            className={`shrink-0 flex items-center justify-center w-14 h-14 rounded-2xl transition-all shadow-sm ${
              isListening 
                ? "bg-red-50 text-red-500 border border-red-200 animate-pulse" 
                : showVoiceMenu 
                  ? "bg-neutral-900 text-white" 
                  : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
            }`}
            title="Voice Capture Idea"
          >
            {isListening ? <MicOff size={24} /> : <Mic size={24} />}
          </button>
          
          {/* Voice Duration Menu */}
          {showVoiceMenu && (
            <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-neutral-200 p-2 z-50 animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center justify-between px-3 py-2 border-b border-neutral-100 mb-1">
                <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">Voice Capture</span>
                <button type="button" onClick={() => setShowVoiceMenu(false)} className="text-neutral-400 hover:text-neutral-700">
                  <X size={14} />
                </button>
              </div>
              {[
                { label: "1 minute quick pitch", min: 1 },
                { label: "5 minutes thought dump", min: 5 },
                { label: "10 minutes brainstorm", min: 10 },
                { label: "30 minutes deep dive", min: 30 }
              ].map(opt => (
                <button
                  key={opt.min}
                  type="button"
                  onClick={() => startVoiceCapture(opt.min)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-neutral-50 rounded-xl text-left text-sm font-medium text-neutral-700 transition-colors"
                >
                  <Clock size={16} className="text-neutral-400" />
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </form>

      {/* Listening Indicator Banner */}
      {isListening && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3 text-red-600">
            <Mic className="animate-pulse" size={20} />
            <div className="font-medium">
              Listening... Speak your idea naturally.
              {listeningDuration && <span className="opacity-75 ml-1">({listeningDuration} min session)</span>}
            </div>
          </div>
          <button 
            onClick={() => setIsListening(false)}
            className="px-3 py-1.5 bg-white text-red-600 text-sm font-medium rounded-lg border border-red-200 hover:bg-red-50"
          >
            Stop & Process
          </button>
        </div>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-neutral-400 uppercase tracking-widest font-sans">Your Idea Vault</h2>
          <span className="text-xs font-medium text-neutral-400 bg-neutral-100 px-2.5 py-1 rounded-full">{ideas.length} ideas</span>
        </div>
        
        {ideas.length === 0 ? (
          <div className="text-center p-12 border-2 border-dashed border-neutral-200 rounded-3xl bg-white/50 text-neutral-500 flex flex-col items-center">
            <Lightbulb className="w-12 h-12 text-neutral-300 mb-4" />
            <p className="font-medium">No ideas captured yet.</p>
            <p className="text-sm text-neutral-400 mt-1">Use the text field or microphone to start building.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ideas.map(idea => (
              <div 
                key={idea.id} 
                onClick={() => setSelectedIdeaId(idea.id || null)}
                className="group p-5 rounded-2xl bg-white border border-neutral-200 hover:border-neutral-300 hover:shadow-md transition-all flex flex-col gap-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 flex-1">
                    <h3 className="font-bold text-neutral-900 leading-tight line-clamp-1">{idea.name}</h3>
                    <p className="text-xs text-neutral-500 line-clamp-2">{idea.description || "No description provided."}</p>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-neutral-50 flex items-center justify-center shrink-0 group-hover:bg-neutral-100 transition-colors">
                    <ChevronRight className="text-neutral-400 w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-2 pt-3 border-t border-neutral-100">
                  <span className="px-2 py-1 bg-neutral-100 text-neutral-600 rounded text-[10px] font-mono uppercase tracking-wider">
                    {idea.status}
                  </span>
                  {idea.revenueModel && (
                    <span className="px-2 py-1 bg-green-50 text-green-600 rounded text-[10px] font-mono uppercase tracking-wider">
                      {idea.revenueModel}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
