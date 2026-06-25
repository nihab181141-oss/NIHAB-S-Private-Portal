import React, { useState, useEffect } from "react";
import { db, handleFirestoreError, OperationType } from "../firebase";
import { doc, onSnapshot, setDoc, deleteDoc } from "firebase/firestore";
import { BusinessIdea } from "../types";
import { ArrowLeft, Save, Trash2, Edit3, Type, Cpu, Layout, DollarSign, Target, CheckSquare, Plus, Mic, Sparkles } from "lucide-react";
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
  const [activeTab, setActiveTab] = useState("profile");
  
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

  if (loading) return <div className="p-10 text-neutral-500">Loading workspace...</div>;
  if (!idea) return <div className="p-10 text-red-500">Idea not found. <button onClick={onBack} className="underline">Go back</button></div>;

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

  const [notesPreviewMode, setNotesPreviewMode] = useState(false);

  const renderProfileTab = () => (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Business Name</label>
          <input 
            type="text" 
            value={editData.name || ""} 
            onChange={e => handleFieldChange("name", e.target.value)}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Description</label>
          <textarea 
            rows={4}
            value={editData.description || ""} 
            onChange={e => handleFieldChange("description", e.target.value)}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
            placeholder="What does this business do?"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Mission</label>
            <textarea 
              rows={3}
              value={editData.mission || ""} 
              onChange={e => handleFieldChange("mission", e.target.value)}
              className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Vision</label>
            <textarea 
              rows={3}
              value={editData.vision || ""} 
              onChange={e => handleFieldChange("vision", e.target.value)}
              className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Industry</label>
            <input 
              type="text" 
              value={editData.industry || ""} 
              onChange={e => handleFieldChange("industry", e.target.value)}
              className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Target Market</label>
            <input 
              type="text" 
              value={editData.targetMarket || ""} 
              onChange={e => handleFieldChange("targetMarket", e.target.value)}
              className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Target Customer</label>
            <input 
              type="text" 
              value={editData.targetCustomer || ""} 
              onChange={e => handleFieldChange("targetCustomer", e.target.value)}
              className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );

  const renderModelTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Product / Service</label>
          <input 
            type="text" 
            value={editData.product || ""} 
            onChange={e => handleFieldChange("product", e.target.value)}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Revenue Model</label>
          <input 
            type="text" 
            value={editData.revenueModel || ""} 
            onChange={e => handleFieldChange("revenueModel", e.target.value)}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
            placeholder="e.g. SaaS, Subscription, One-time"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Pricing</label>
          <input 
            type="text" 
            value={editData.pricing || ""} 
            onChange={e => handleFieldChange("pricing", e.target.value)}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Customer Segments</label>
          <input 
            type="text" 
            value={editData.customerSegments || ""} 
            onChange={e => handleFieldChange("customerSegments", e.target.value)}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Distribution Channels</label>
          <input 
            type="text" 
            value={editData.distributionChannels || ""} 
            onChange={e => handleFieldChange("distributionChannels", e.target.value)}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Competitive Advantages</label>
          <textarea 
            rows={2}
            value={editData.competitiveAdvantages || ""} 
            onChange={e => handleFieldChange("competitiveAdvantages", e.target.value)}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
          />
        </div>
      </div>
    </div>
  );

  const renderFinanceTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Startup Cost</label>
          <input 
            type="number" 
            value={editData.startupCost || ""} 
            onChange={e => handleFieldChange("startupCost", parseFloat(e.target.value))}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Monthly Expenses</label>
          <input 
            type="number" 
            value={editData.monthlyExpenses || ""} 
            onChange={e => handleFieldChange("monthlyExpenses", parseFloat(e.target.value))}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Revenue Forecast (Monthly)</label>
          <input 
            type="number" 
            value={editData.revenueForecast || ""} 
            onChange={e => handleFieldChange("revenueForecast", parseFloat(e.target.value))}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Profit Forecast</label>
          <input 
            type="number" 
            value={editData.profitForecast || ""} 
            onChange={e => handleFieldChange("profitForecast", parseFloat(e.target.value))}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Break-even Analysis</label>
          <input 
            type="text" 
            value={editData.breakEven || ""} 
            onChange={e => handleFieldChange("breakEven", e.target.value)}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
            placeholder="e.g. 12 months"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1 block">Funding Requirements</label>
          <input 
            type="number" 
            value={editData.funding || ""} 
            onChange={e => handleFieldChange("funding", parseFloat(e.target.value))}
            className="w-full p-3 rounded-xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-[#fbfbf9] min-h-screen text-neutral-900 rounded-2xl border border-neutral-200/50 shadow-sm overflow-hidden flex flex-col">
      {/* Header */}
      <header className="px-6 py-4 border-b border-neutral-200 bg-white flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-neutral-100 rounded-xl transition-colors">
            <ArrowLeft size={20} className="text-neutral-500" />
          </button>
          <div>
            <h2 className="text-xl font-bold">{editData.name || "Untitled Idea"}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="px-2 py-0.5 bg-neutral-100 rounded-md text-[10px] font-mono uppercase tracking-wider text-neutral-500">
                {editData.status}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleDelete} className="p-2 text-red-400 hover:bg-red-50 hover:text-red-500 rounded-xl transition-colors" title="Delete Idea">
            <Trash2 size={20} />
          </button>
          <button 
            onClick={handleSave} 
            disabled={isSaving}
            className="flex items-center gap-2 px-4 py-2 bg-neutral-900 text-white rounded-xl text-sm font-medium hover:bg-neutral-800 transition-colors disabled:opacity-50"
          >
            <Save size={16} />
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar Nav */}
        <aside className="w-64 border-r border-neutral-200 bg-neutral-50/50 p-4 flex flex-col gap-1 overflow-y-auto hidden md:flex">
          {[
            { id: "profile", label: "Business Profile", icon: Target },
            { id: "model", label: "Business Model", icon: Layout },
            { id: "finance", label: "Financial Plan", icon: DollarSign },
            { id: "board", label: "Idea Board & Notes", icon: Edit3 },
            { id: "tasks", label: "Task Management", icon: CheckSquare },
            { id: "ai", label: "AI Assistant", icon: Cpu },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                activeTab === tab.id 
                  ? "bg-white border border-neutral-200 text-neutral-900 shadow-sm" 
                  : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
              }`}
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </aside>

        {/* Content Area */}
        <main className="flex-1 p-6 md:p-8 overflow-y-auto bg-[#fafafa]">
          <div className="max-w-3xl mx-auto">
            {activeTab === "profile" && renderProfileTab()}
            {activeTab === "model" && renderModelTab()}
            {activeTab === "finance" && renderFinanceTab()}
            
            {activeTab === "board" && (
              <div className="space-y-6">
                <div className="bg-white border border-neutral-200 p-6 rounded-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-lg">Workspace Notes & Transcripts</h3>
                    <div className="flex items-center gap-2 bg-neutral-100 p-1 rounded-lg">
                      <button 
                        onClick={() => setNotesPreviewMode(false)}
                        className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${!notesPreviewMode ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-700"}`}
                      >
                        Edit
                      </button>
                      <button 
                        onClick={() => setNotesPreviewMode(true)}
                        className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${notesPreviewMode ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-700"}`}
                      >
                        Preview
                      </button>
                    </div>
                  </div>
                  
                  {notesPreviewMode ? (
                    <div className="prose prose-sm max-w-none bg-neutral-50 p-6 rounded-xl border border-neutral-100 min-h-[300px]">
                      {editData.notes ? (
                        <Markdown>{editData.notes}</Markdown>
                      ) : (
                        <p className="text-neutral-400 italic">No notes added yet.</p>
                      )}
                    </div>
                  ) : (
                    <textarea 
                      rows={15}
                      value={editData.notes || ""} 
                      onChange={e => handleFieldChange("notes", e.target.value)}
                      className="w-full p-4 rounded-xl border border-neutral-100 bg-neutral-50 focus:bg-white focus:ring-2 focus:ring-neutral-200 outline-none transition-all resize-y font-mono text-sm"
                      placeholder="Type your notes, paste links, dump ideas here..."
                    />
                  )}
                </div>
              </div>
            )}

            {activeTab === "tasks" && (
              <div className="space-y-6">
                <div className="bg-white border border-neutral-200 p-6 rounded-2xl text-center">
                  <h3 className="font-bold text-lg mb-2">Task Management</h3>
                  <p className="text-sm text-neutral-500 mb-6">Plan milestones, set deadlines, and track priorities.</p>
                  <div className="p-8 border-2 border-dashed border-neutral-200 rounded-xl bg-neutral-50 flex flex-col items-center">
                    <CheckSquare size={32} className="text-neutral-300 mb-3" />
                    <p className="text-neutral-500 font-medium text-sm">Task module coming soon.</p>
                  </div>
                </div>
              </div>
            )}
            
            {activeTab === "ai" && (
              <div className="space-y-6">
                <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100 p-6 rounded-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
                        <Cpu size={24} />
                      </div>
                      <h3 className="font-bold text-lg text-indigo-900">AI Business Planner</h3>
                    </div>
                    <button 
                      onClick={handleGenerateAIPlan}
                      disabled={isGeneratingAI}
                      className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50"
                    >
                      <Sparkles size={16} />
                      {isGeneratingAI ? "Generating..." : editData.aiSummary ? "Regenerate Plan" : "Generate Plan"}
                    </button>
                  </div>
                  <p className="text-sm text-indigo-800 mb-6">
                    Analyze your current business model, generate pricing strategies, and discover market opportunities based on the profile data.
                  </p>
                  
                  {editData.aiSummary ? (
                    <div className="prose prose-sm prose-indigo max-w-none bg-white/80 p-6 rounded-xl border border-indigo-100 shadow-sm">
                      <Markdown>{editData.aiSummary}</Markdown>
                    </div>
                  ) : (
                    <div className="bg-white/60 p-10 rounded-xl border border-indigo-50 flex flex-col items-center text-center">
                      <Sparkles className="w-12 h-12 text-indigo-200 mb-4" />
                      <p className="text-indigo-900 font-medium">No AI analysis generated yet.</p>
                      <p className="text-indigo-500 text-sm mt-1">Fill out your business profile and click Generate Plan to get actionable insights.</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
