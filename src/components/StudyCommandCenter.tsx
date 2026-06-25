import React, { useState, useEffect, useRef } from "react";
import { db, handleFirestoreError, OperationType } from "../firebase";
import { collection, onSnapshot, query, orderBy, setDoc, doc, deleteDoc } from "firebase/firestore";
import { StudyTask } from "../types";
import { BookOpen, Mic, MicOff, Plus, CheckCircle2, Circle, Trash2, Calendar, Target, Zap, BookMarked, GraduationCap, Play, Pause, RotateCcw, Timer, Check } from "lucide-react";

export default function StudyCommandCenter({ userId }: { userId: string }) {
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Voice State
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [recognitionInstance, setRecognitionInstance] = useState<any>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceSuccess, setVoiceSuccess] = useState(false);

  const [newTaskTitle, setNewTaskTitle] = useState("");

  useEffect(() => {
    const q = query(collection(db, "users", userId, "studyTasks"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const fetchedTasks: StudyTask[] = [];
      snapshot.forEach(doc => fetchedTasks.push({ id: doc.id, ...doc.data() } as StudyTask));
      setTasks(fetchedTasks);
      setLoading(false);
    }, (err) => handleFirestoreError(err, OperationType.LIST, "studyTasks"));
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

  // Timer State
  const [timerMode, setTimerMode] = useState<"work" | "break">("work");
  const [workDuration, setWorkDuration] = useState(25);
  const [breakDuration, setBreakDuration] = useState(5);
  const [timeLeft, setTimeLeft] = useState(workDuration * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(t => t - 1);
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
    return () => clearInterval(interval);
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
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const addTask = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const id = "task_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
    const newTask: StudyTask = {
      id,
      title: newTaskTitle,
      subject: "General",
      goalLevel: "daily",
      priority: "medium",
      status: "pending",
      dueDate: null,
      dueTime: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, "users", userId, "studyTasks", id), newTask);
      setNewTaskTitle("");
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, "studyTasks");
    }
  };

  const toggleTaskStatus = async (task: StudyTask) => {
    try {
      const updatedTask = {
        ...task,
        status: task.status === "completed" ? "pending" : "completed",
        updatedAt: new Date().toISOString()
      };
      await setDoc(doc(db, "users", userId, "studyTasks", task.id), updatedTask, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, "studyTasks");
    }
  };

  const deleteTask = async (taskId: string) => {
    if (!confirm("Delete this task?")) return;
    try {
      await deleteDoc(doc(db, "users", userId, "studyTasks", taskId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, "studyTasks");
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
        stopAndProcess("Finish Biology Chapter 4 and Chemistry Chapter 3 MCQ.");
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
      const res = await fetch("/api/ai/process-study-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: finalText })
      });
      const data = await res.json();
      
      if (data.tasks && Array.isArray(data.tasks)) {
        for (const generatedTask of data.tasks) {
          const id = "task_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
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
            updatedAt: new Date().toISOString()
          };
          await setDoc(doc(db, "users", userId, "studyTasks", id), newTask);
        }
      }
      setVoiceSuccess(true);
      setTimeout(() => setVoiceSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to process voice tasks:", err);
      alert("Failed to process voice. Please try again.");
    } finally {
      setIsProcessing(false);
      setTranscript("");
    }
  };

  if (loading) return <div className="p-10 text-sky-600 font-medium animate-pulse">Loading Study OS...</div>;

  const completedCount = tasks.filter(t => t.status === "completed").length;
  const progressPercentage = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'text-red-700 bg-red-100 border-red-200';
      case 'high': return 'text-orange-700 bg-orange-100 border-orange-200';
      case 'low': return 'text-blue-700 bg-blue-100 border-blue-200';
      default: return 'text-sky-700 bg-sky-100 border-sky-200';
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6 md:space-y-8 bg-sky-50 min-h-[calc(100vh-2rem)] rounded-3xl border-2 border-sky-100 shadow-sm">
      
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-sky-200 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-4 bg-sky-100 rounded-2xl border-2 border-sky-200 text-sky-600">
            <GraduationCap size={32} />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-sky-950">STUDY OS</h1>
            <p className="text-sm font-medium text-sky-700 mt-1">Academic execution command center.</p>
          </div>
        </div>
      </header>

      {/* Analytics Dashboard */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border-2 border-sky-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-sky-100 rounded-full blur-xl -translate-y-1/2 translate-x-1/2"></div>
          <p className="text-[10px] font-bold text-sky-600 uppercase tracking-widest mb-2 relative z-10">Progress</p>
          <div className="flex items-end gap-2 relative z-10">
            <span className="text-3xl font-black text-sky-950">{progressPercentage}%</span>
          </div>
          <div className="w-full bg-sky-100 rounded-full h-2 mt-4 relative z-10 p-0.5">
            <div className="bg-sky-500 h-full rounded-full transition-all" style={{ width: `${progressPercentage}%` }}></div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-3xl border-2 border-sky-200 shadow-sm">
          <p className="text-[10px] font-bold text-sky-600 uppercase tracking-widest mb-2">Pending</p>
          <div className="flex items-end gap-2">
            <span className="text-3xl font-black text-sky-950">{tasks.length - completedCount}</span>
          </div>
        </div>
        <div className="bg-white p-5 rounded-3xl border-2 border-sky-200 shadow-sm">
          <p className="text-[10px] font-bold text-sky-600 uppercase tracking-widest mb-2">Completed</p>
          <div className="flex items-end gap-2">
            <span className="text-3xl font-black text-sky-950">{completedCount}</span>
          </div>
        </div>
        <div className="bg-sky-100 p-5 rounded-3xl border-2 border-sky-300 shadow-sm">
          <p className="text-[10px] font-bold text-sky-700 uppercase tracking-widest mb-2">Focus Score</p>
          <div className="flex items-end gap-2 text-sky-950">
            <span className="text-3xl font-black">
              {completedCount > 0 ? Math.min(100, completedCount * 10 + progressPercentage / 2).toFixed(0) : 0}
            </span>
            <Zap size={20} className="text-amber-500 mb-1" fill="currentColor" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        
        {/* Left Column: Input & Tasks */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Input Section */}
          <div className="bg-white p-2 rounded-3xl border-2 border-sky-200 shadow-sm flex flex-col md:flex-row gap-2">
            <form onSubmit={addTask} className="flex-1 relative flex items-center">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Type task or press mic..."
                className="w-full p-4 pl-12 rounded-2xl bg-sky-50/50 border-2 border-transparent focus:border-sky-300 outline-none transition-all text-sky-950 font-medium placeholder:text-sky-400"
                disabled={isProcessing || isListening}
              />
              <Plus className="absolute left-4 text-sky-400" size={24} />
            </form>
            
            <button 
              type="button"
              onClick={() => isListening ? stopAndProcess() : startVoiceCapture()}
              disabled={isProcessing}
              className={`shrink-0 md:w-16 h-14 md:h-auto rounded-2xl flex items-center justify-center font-bold transition-all border-2 ${
                isProcessing ? "bg-sky-100 text-sky-400 border-sky-200 cursor-not-allowed" :
                isListening 
                  ? "bg-red-500 text-white border-red-600 shadow-md animate-pulse" 
                  : "bg-sky-600 text-white border-sky-700 hover:bg-sky-500 shadow-sm"
              }`}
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
              <p className="text-red-700 font-medium italic">"{transcript || "Speak your tasks..."}"</p>
              <button 
                onClick={() => stopAndProcess()}
                className="mx-auto flex items-center gap-2 px-6 py-3 bg-red-600 text-white font-bold rounded-xl shadow-sm hover:bg-red-700 transition-colors"
              >
                <div className="w-3 h-3 bg-white rounded-sm" /> Stop & Process
              </button>
            </div>
          )}

          {isProcessing && (
            <div className="bg-sky-50 border-2 border-sky-200 rounded-3xl p-8 shadow-sm text-center space-y-4">
              <div className="flex justify-center">
                <div className="w-12 h-12 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin"></div>
              </div>
              <h3 className="text-sky-900 font-bold text-lg">Processing AI Tasks...</h3>
              <p className="text-sky-600 font-medium text-sm">Converting voice into structured checklist items.</p>
            </div>
          )}

          {voiceSuccess && (
            <div className="bg-emerald-50 border-2 border-emerald-200 rounded-3xl p-4 shadow-sm flex items-center gap-3 text-emerald-700 animate-in fade-in slide-in-from-top-2">
              <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center shrink-0">
                <Check size={20} className="text-emerald-600" />
              </div>
              <div className="font-bold">Tasks successfully extracted and added!</div>
            </div>
          )}

          {/* Task List */}
          <div className="space-y-4">
            <h2 className="text-[11px] font-black text-sky-600 uppercase tracking-widest pl-2">Execution List</h2>

            {tasks.length === 0 ? (
              <div className="text-center p-10 border-2 border-dashed border-sky-200 rounded-3xl bg-white text-sky-400 flex flex-col items-center">
                <Target className="w-12 h-12 mb-4 opacity-50" />
                <p className="font-bold text-sky-800 text-lg">Clear deck.</p>
                <p className="text-sm font-medium mt-1">Use the mic to dictate tasks (e.g. "Finish Chapter 4").</p>
              </div>
            ) : (
              <div className="space-y-3">
                {tasks.map(task => (
                  <div 
                    key={task.id} 
                    className={`group flex items-center gap-4 p-4 rounded-3xl border-2 transition-all cursor-pointer ${
                      task.status === "completed" 
                        ? "bg-sky-50/50 border-transparent opacity-60 hover:opacity-100" 
                        : "bg-white border-sky-200 hover:border-sky-300 shadow-sm"
                    }`}
                    onClick={() => toggleTaskStatus(task)}
                  >
                    <div className="shrink-0 relative flex items-center justify-center">
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                        task.status === "completed" ? "bg-emerald-500 border-emerald-500 text-white" : "border-sky-300 text-transparent"
                      }`}>
                        <Check size={14} className={task.status === "completed" ? "opacity-100" : "opacity-0"} />
                      </div>
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <p className={`font-bold text-sm md:text-base transition-all ${
                        task.status === "completed" ? "line-through text-sky-700/50" : "text-sky-950"
                      }`}>
                        {task.title}
                      </p>
                      
                      {task.status !== "completed" && (
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <span className="px-2 py-1 bg-sky-100 text-sky-700 rounded-lg text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                            <BookMarked size={10} />
                            {task.subject}
                          </span>
                          <span className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider flex items-center gap-1 border ${getPriorityColor(task.priority)}`}>
                            {task.priority}
                          </span>
                        </div>
                      )}
                    </div>

                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteTask(task.id);
                      }}
                      className="w-10 h-10 flex items-center justify-center text-sky-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Timer */}
        <div className="lg:col-span-1">
          <div className="bg-sky-600 text-white p-6 md:p-8 rounded-3xl border-2 border-sky-700 shadow-md relative overflow-hidden sticky top-6">
            <div className="absolute top-0 right-0 w-48 h-48 bg-sky-400/30 rounded-full blur-2xl -translate-y-1/2 translate-x-1/3"></div>
            
            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="flex items-center gap-2 mb-2 text-sky-100 font-bold tracking-widest text-xs uppercase">
                <Timer size={16} />
                <span>Focus Timer</span>
              </div>
              
              <div className="flex items-center gap-2 bg-sky-700/50 p-1.5 rounded-2xl mb-8 backdrop-blur-sm border border-sky-500/50">
                <button 
                  onClick={() => {
                    setTimerMode("work");
                    setIsTimerRunning(false);
                    setTimeLeft(workDuration * 60);
                  }}
                  className={`px-5 py-2 text-sm font-bold rounded-xl transition-colors ${timerMode === "work" ? "bg-white text-sky-700 shadow-sm" : "text-sky-100 hover:text-white"}`}
                >
                  Work
                </button>
                <button 
                  onClick={() => {
                    setTimerMode("break");
                    setIsTimerRunning(false);
                    setTimeLeft(breakDuration * 60);
                  }}
                  className={`px-5 py-2 text-sm font-bold rounded-xl transition-colors ${timerMode === "break" ? "bg-amber-400 text-amber-950 shadow-sm" : "text-sky-100 hover:text-white"}`}
                >
                  Break
                </button>
              </div>

              <div className="text-7xl md:text-8xl font-black font-sans tracking-tighter tabular-nums drop-shadow-sm mb-8">
                {formatTime(timeLeft)}
              </div>
              
              <div className="flex items-center justify-center gap-4 w-full">
                <button 
                  onClick={toggleTimer}
                  className={`flex-1 h-16 flex items-center justify-center rounded-2xl font-bold text-lg transition-all shadow-sm border-2 ${isTimerRunning ? 'bg-amber-400 text-amber-950 border-amber-500 hover:bg-amber-300' : 'bg-white text-sky-700 border-sky-200 hover:bg-sky-50'}`}
                >
                  {isTimerRunning ? "Pause" : "Start"}
                </button>
                <button 
                  onClick={resetTimer}
                  className="w-16 h-16 flex items-center justify-center rounded-2xl bg-sky-700 text-sky-100 hover:bg-sky-800 transition-colors border-2 border-sky-500"
                >
                  <RotateCcw size={24} />
                </button>
              </div>
              
              <div className="w-full mt-8 pt-6 border-t border-sky-500/50 space-y-5">
                <div className="space-y-2">
                  <div className="flex justify-between text-[11px] font-bold text-sky-100 uppercase tracking-wider">
                    <span>Work</span>
                    <span>{workDuration}m</span>
                  </div>
                  <input 
                    type="range" min="5" max="60" step="5"
                    value={workDuration}
                    onChange={(e) => {
                      setWorkDuration(parseInt(e.target.value));
                      if (timerMode === "work" && !isTimerRunning) setTimeLeft(parseInt(e.target.value) * 60);
                    }}
                    className="w-full accent-white h-2 bg-sky-700 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-[11px] font-bold text-sky-100 uppercase tracking-wider">
                    <span>Break</span>
                    <span>{breakDuration}m</span>
                  </div>
                  <input 
                    type="range" min="1" max="30" step="1"
                    value={breakDuration}
                    onChange={(e) => {
                      setBreakDuration(parseInt(e.target.value));
                      if (timerMode === "break" && !isTimerRunning) setTimeLeft(parseInt(e.target.value) * 60);
                    }}
                    className="w-full accent-amber-400 h-2 bg-sky-700 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}

