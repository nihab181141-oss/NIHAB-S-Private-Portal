import React, { useState, useEffect } from "react";
import { db, handleFirestoreError, OperationType } from "../firebase";
import { doc, onSnapshot, setDoc, deleteDoc } from "firebase/firestore";
import { BusinessIdea } from "../types";
import { ArrowLeft, Save, Trash2, Edit3, Cpu, Layout, DollarSign, Target, CheckSquare, Sparkles, Box, TrendingUp, Check } from "lucide-react";
import Markdown from "react-markdown";

export default function BusinessIdeaWorkspace({ 
  userId, 
  ideaId, 
  onBack 
}: { 
  userId: string, 
  ideaId: string, 
  onBack: () => void 
}) {
  const [idea, setIdea] = useState<BusinessIdea | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  
  // Edit State
  const [editData, setEditData] = useState<Partial<BusinessIdea>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  
  useEffect(() => {
    const docRef = doc(db, "users", userId, "businessIdeas", ideaId);
    const unsub = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = { id: docSnap.id, ...docSnap.data() } as BusinessIdea;
        setIdea(data);
        setEditData(data);
      } else {
        setIdea(null);
      }
      setLoading(false);
    }, (err) => handleFirestoreError(err, OperationType.READ, "businessIdeas"));
    return () => unsub();
  }, [userId, ideaId]);

  const handleSave = async () => {
    if (!idea) return;
    setIsSaving(true);
    try {
      const docRef = doc(db, "users", userId, "businessIdeas", ideaId);
      await setDoc(docRef, {
        ...editData,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, "businessIdeas");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this business idea?")) return;
    try {
      await deleteDoc(doc(db, "users", userId, "businessIdeas", ideaId));
      onBack();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, "businessIdeas");
    }
  };

  if (loading) return <div className="p-10 text-amber-500 font-medium animate-pulse">Loading Workspace...</div>;
  if (!idea) return <div className="p-10 text-red-500">Project not found. <button onClick={onBack} className="underline font-bold">Go back</button></div>;

  const handleFieldChange = (field: keyof BusinessIdea, value: any) => {
    setEditData(prev => ({ ...prev, [field]: value }));
  };

  const handleGenerateAIPlan = async () => {
    setIsGeneratingAI(true);
    try {
      const res = await fetch("/api/ai/business-planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ideaData: editData })
      });
      const data = await res.json();
      if (data.analysis) {
        handleFieldChange("aiSummary", data.analysis);
        
        // Auto save
        const docRef = doc(db, "users", userId, "businessIdeas", ideaId);
        await setDoc(docRef, {
          aiSummary: data.analysis,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      }
    } catch (err) {
      console.error("AI Gen Failed:", err);
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const [notesPreviewMode, setNotesPreviewMode] = useState(true);

  const InputField = ({ label, value, onChange, placeholder = "", multiline = false }: any) => (
    <div className="space-y-1.5">
      <label className="text-[10px] font-black text-amber-700/70 uppercase tracking-widest ml-1">{label}</label>
      {multiline ? (
        <textarea 
          rows={3}
          value={value || ""} 
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full p-4 rounded-2xl border-2 border-amber-100 bg-white focus:bg-amber-50/30 focus:border-amber-300 outline-none transition-all text-amber-950 resize-y"
        />
      ) : (
        <input 
          type="text" 
          value={value || ""} 
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full p-4 rounded-2xl border-2 border-amber-100 bg-white focus:bg-amber-50/30 focus:border-amber-300 outline-none transition-all text-amber-950 font-medium"
        />
      )}
    </div>
  );

  const renderOverviewTab = () => (
    <div className="space-y-8 animate-in fade-in">
      <div className="bg-white p-6 md:p-8 rounded-3xl border-2 border-amber-100 shadow-sm space-y-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
        <h3 className="text-xl font-black text-amber-950 flex items-center gap-2 relative z-10">
          <Target className="text-amber-500" /> Core Identity
        </h3>
        <div className="grid grid-cols-1 gap-6 relative z-10">
          <InputField label="Project Name" value={editData.name} onChange={(v: string) => handleFieldChange("name", v)} />
          <InputField label="Elevator Pitch (Description)" value={editData.description} onChange={(v: string) => handleFieldChange("description", v)} multiline />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <InputField label="Mission" value={editData.mission} onChange={(v: string) => handleFieldChange("mission", v)} multiline />
            <InputField label="Vision" value={editData.vision} onChange={(v: string) => handleFieldChange("vision", v)} multiline />
          </div>
        </div>
      </div>

      <div className="bg-white p-6 md:p-8 rounded-3xl border-2 border-amber-100 shadow-sm space-y-6">
        <h3 className="text-xl font-black text-amber-950 flex items-center gap-2">
          <Layout className="text-amber-500" /> Market & Product
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <InputField label="Industry" value={editData.industry} onChange={(v: string) => handleFieldChange("industry", v)} />
          <InputField label="Target Market" value={editData.targetMarket} onChange={(v: string) => handleFieldChange("targetMarket", v)} />
          <InputField label="Product / Service" value={editData.product} onChange={(v: string) => handleFieldChange("product", v)} />
          <InputField label="Revenue Model" value={editData.revenueModel} onChange={(v: string) => handleFieldChange("revenueModel", v)} placeholder="e.g. SaaS, Subscription, One-time" />
          <InputField label="Competitive Advantages" value={editData.competitiveAdvantages} onChange={(v: string) => handleFieldChange("competitiveAdvantages", v)} multiline />
        </div>
      </div>
    </div>
  );

  const renderBudgetTab = () => (
    <div className="space-y-8 animate-in fade-in">
      <div className="bg-white p-6 md:p-8 rounded-3xl border-2 border-amber-100 shadow-sm space-y-6 relative overflow-hidden">
         <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
        <h3 className="text-xl font-black text-amber-950 flex items-center gap-2 relative z-10">
          <DollarSign className="text-emerald-500" /> Financial Planning
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-amber-700/70 uppercase tracking-widest ml-1">Startup Cost ($)</label>
            <input 
              type="number" value={editData.startupCost || ""} 
              onChange={e => handleFieldChange("startupCost", parseFloat(e.target.value))}
              className="w-full p-4 rounded-2xl border-2 border-amber-100 bg-white focus:bg-amber-50/30 focus:border-amber-300 outline-none transition-all text-amber-950 font-medium tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-amber-700/70 uppercase tracking-widest ml-1">Monthly Expenses ($)</label>
            <input 
              type="number" value={editData.monthlyExpenses || ""} 
              onChange={e => handleFieldChange("monthlyExpenses", parseFloat(e.target.value))}
              className="w-full p-4 rounded-2xl border-2 border-amber-100 bg-white focus:bg-amber-50/30 focus:border-amber-300 outline-none transition-all text-amber-950 font-medium tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-amber-700/70 uppercase tracking-widest ml-1">Revenue Forecast (Monthly $)</label>
            <input 
              type="number" value={editData.revenueForecast || ""} 
              onChange={e => handleFieldChange("revenueForecast", parseFloat(e.target.value))}
              className="w-full p-4 rounded-2xl border-2 border-amber-100 bg-white focus:bg-amber-50/30 focus:border-amber-300 outline-none transition-all text-amber-950 font-medium tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-amber-700/70 uppercase tracking-widest ml-1">Funding Required ($)</label>
            <input 
              type="number" value={editData.funding || ""} 
              onChange={e => handleFieldChange("funding", parseFloat(e.target.value))}
              className="w-full p-4 rounded-2xl border-2 border-amber-100 bg-white focus:bg-amber-50/30 focus:border-amber-300 outline-none transition-all text-amber-950 font-medium tabular-nums"
            />
          </div>
        </div>
      </div>

      {/* Quick Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-emerald-50 border-2 border-emerald-100 p-6 rounded-3xl flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Projected Monthly Profit</p>
            <p className="text-3xl font-black text-emerald-900 mt-1">
              ${((editData.revenueForecast || 0) - (editData.monthlyExpenses || 0)).toLocaleString()}
            </p>
          </div>
          <TrendingUp className="text-emerald-300 w-12 h-12" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-amber-50/50 min-h-screen text-amber-950 rounded-3xl border-2 border-amber-100 shadow-sm overflow-hidden flex flex-col relative">
      
      {/* Header */}
      <header className="px-4 py-4 md:px-8 md:py-6 border-b-2 border-amber-100 bg-white flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-0 z-20 shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="w-12 h-12 flex items-center justify-center bg-amber-50 hover:bg-amber-100 text-amber-600 rounded-2xl transition-colors border-2 border-transparent hover:border-amber-200">
            <ArrowLeft size={24} />
          </button>
          <div>
            <h2 className="text-2xl font-black tracking-tight">{editData.name || "Untitled Project"}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="px-2 py-1 bg-amber-100 rounded-lg text-[9px] font-black uppercase tracking-wider text-amber-700">
                Workspace
              </span>
              <span className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider ${isSaving ? 'bg-sky-100 text-sky-700' : 'text-transparent'}`}>
                {isSaving ? "Saving..." : "Saved"}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleDelete} className="w-12 h-12 flex items-center justify-center text-red-400 hover:bg-red-50 hover:text-red-500 rounded-2xl transition-colors border-2 border-transparent" title="Delete Project">
            <Trash2 size={20} />
          </button>
          <button 
            onClick={handleSave} 
            disabled={isSaving}
            className="flex items-center gap-2 px-6 py-3 bg-amber-600 text-white rounded-2xl font-bold hover:bg-amber-500 transition-colors shadow-sm disabled:opacity-50"
          >
            <Save size={20} />
            {isSaving ? "Saving..." : "Save Project"}
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden flex-col md:flex-row relative z-10">
        
        {/* Sidebar Nav */}
        <aside className="w-full md:w-72 border-b-2 md:border-b-0 md:border-r-2 border-amber-100 bg-white/50 p-4 md:p-6 flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto shrink-0">
          {[
            { id: "overview", label: "Overview", icon: Box },
            { id: "board", label: "Notes & Transcripts", icon: Edit3 },
            { id: "finance", label: "Budget Planning", icon: DollarSign },
            { id: "tasks", label: "Tasks & Future", icon: CheckSquare },
            { id: "ai", label: "AI Analysis", icon: Sparkles },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-3 px-4 py-3.5 rounded-2xl font-bold transition-all whitespace-nowrap border-2 ${
                activeTab === tab.id 
                  ? "bg-white border-amber-200 text-amber-900 shadow-sm" 
                  : "border-transparent text-amber-700/60 hover:bg-white hover:text-amber-900 hover:border-amber-100"
              }`}
            >
              <tab.icon size={20} className={activeTab === tab.id ? "text-amber-500" : ""} />
              {tab.label}
            </button>
          ))}
        </aside>

        {/* Content Area */}
        <main className="flex-1 p-4 md:p-8 overflow-y-auto">
          <div className="max-w-4xl mx-auto pb-20">
            {activeTab === "overview" && renderOverviewTab()}
            {activeTab === "finance" && renderBudgetTab()}
            
            {activeTab === "board" && (
              <div className="space-y-6 animate-in fade-in">
                <div className="bg-white border-2 border-amber-100 p-6 md:p-8 rounded-3xl shadow-sm">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                    <div>
                      <h3 className="font-black text-xl text-amber-950 flex items-center gap-2">
                        <Edit3 className="text-amber-500" /> Brainstorming Board
                      </h3>
                      <p className="text-sm font-medium text-amber-700 mt-1">Transcripts and free-form thoughts.</p>
                    </div>
                    <div className="flex items-center gap-2 bg-amber-50 p-1 rounded-xl border-2 border-amber-100">
                      <button 
                        onClick={() => setNotesPreviewMode(false)}
                        className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors ${!notesPreviewMode ? "bg-white text-amber-900 shadow-sm" : "text-amber-600 hover:text-amber-800"}`}
                      >
                        Edit Raw
                      </button>
                      <button 
                        onClick={() => setNotesPreviewMode(true)}
                        className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors ${notesPreviewMode ? "bg-white text-amber-900 shadow-sm" : "text-amber-600 hover:text-amber-800"}`}
                      >
                        Preview
                      </button>
                    </div>
                  </div>
                  
                  {notesPreviewMode ? (
                    <div className="prose prose-amber max-w-none bg-amber-50/50 p-6 md:p-8 rounded-2xl border-2 border-amber-100 min-h-[400px]">
                      {editData.notes ? (
                        <Markdown>{editData.notes}</Markdown>
                      ) : (
                        <p className="text-amber-400 font-medium italic">No notes or transcripts added yet.</p>
                      )}
                    </div>
                  ) : (
                    <textarea 
                      rows={20}
                      value={editData.notes || ""} 
                      onChange={e => handleFieldChange("notes", e.target.value)}
                      className="w-full p-6 rounded-2xl border-2 border-amber-200 bg-white focus:bg-amber-50/30 focus:border-amber-400 outline-none transition-all resize-y font-mono text-sm text-amber-950"
                      placeholder="Type your notes, paste links, dump ideas here. Supports Markdown."
                    />
                  )}
                </div>
              </div>
            )}

            {activeTab === "tasks" && (
              <div className="space-y-6 animate-in fade-in">
                <div className="bg-white border-2 border-amber-100 p-8 rounded-3xl shadow-sm text-center">
                  <div className="w-16 h-16 bg-amber-50 text-amber-300 rounded-full flex items-center justify-center mx-auto mb-4 border-2 border-amber-100">
                    <CheckSquare size={32} />
                  </div>
                  <h3 className="font-black text-xl text-amber-950 mb-2">Execution Pipeline</h3>
                  <p className="text-sm font-medium text-amber-700 mb-6 max-w-md mx-auto">
                    Task tracking specific to this project. Map out milestones, assigning duties, and charting future opportunities.
                  </p>
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-amber-100 text-amber-700 rounded-xl font-bold text-sm">
                    <Sparkles size={16} /> Coming soon in next update
                  </div>
                </div>
              </div>
            )}
            
            {activeTab === "ai" && (
              <div className="space-y-6 animate-in fade-in">
                <div className="bg-white border-2 border-indigo-100 p-6 md:p-8 rounded-3xl shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                  
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-8 relative z-10">
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-indigo-100 text-indigo-600 rounded-xl border border-indigo-200">
                          <Cpu size={24} />
                        </div>
                        <h3 className="font-black text-2xl text-indigo-950">AI Analyst</h3>
                      </div>
                      <p className="text-sm font-medium text-indigo-700/80">
                        Synthesize your workspace data into actionable insights and structured plans.
                      </p>
                    </div>
                    <button 
                      onClick={handleGenerateAIPlan}
                      disabled={isGeneratingAI}
                      className="shrink-0 flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-500 transition-colors shadow-sm disabled:opacity-50 border-2 border-indigo-700"
                    >
                      <Sparkles size={20} />
                      {isGeneratingAI ? "Analyzing..." : editData.aiSummary ? "Regenerate Analysis" : "Analyze Project"}
                    </button>
                  </div>
                  
                  <div className="relative z-10">
                    {editData.aiSummary ? (
                      <div className="prose prose-indigo max-w-none bg-indigo-50/50 p-6 md:p-8 rounded-2xl border-2 border-indigo-100">
                        <Markdown>{editData.aiSummary}</Markdown>
                      </div>
                    ) : (
                      <div className="bg-indigo-50/50 p-12 rounded-2xl border-2 border-dashed border-indigo-200 flex flex-col items-center text-center">
                        <Cpu className="w-16 h-16 text-indigo-200 mb-4" />
                        <p className="text-indigo-900 font-bold text-lg">No analysis generated yet.</p>
                        <p className="text-indigo-600 font-medium text-sm mt-2 max-w-md">
                          Click analyze to let AI read your notes, financial plans, and overview, then generate a comprehensive strategy.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
