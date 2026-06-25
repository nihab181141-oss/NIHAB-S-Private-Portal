import React, { useState, useEffect } from "react";
import { db, handleFirestoreError, OperationType } from "../firebase";
import { collection, onSnapshot, query, orderBy, setDoc, doc, deleteDoc } from "firebase/firestore";
import { StudyTask } from "../types";
import { BookOpen, Mic, MicOff, Plus, CheckCircle2, Circle, MoreVertical, Trash2, Edit2, Calendar, Target, Clock, Zap, BookMarked, GraduationCap, Play, Pause, RotateCcw, Settings, Timer } from "lucide-react";

export default function StudyCommandCenter({ userId }: { userId: string }) {
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [recognitionInstance, setRecognitionInstance] = useState<any>(null);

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

  // Timer State
  const [timerMode, setTimerMode] = useState<"work" | "break">("work");
  const [workDuration, setWorkDuration] = useState(25); // minutes
  const [breakDuration, setBreakDuration] = useState(5); // minutes
  const [timeLeft, setTimeLeft] = useState(workDuration * 60); // seconds
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(t => t - 1);
      }, 1000);
    } else if (isTimerRunning && timeLeft === 0) {
      // Auto-switch mode when timer ends
      if (timerMode === "work") {
        setTimerMode("break");
        setTimeLeft(breakDuration * 60);
      } else {
        setTimerMode("work");
        setTimeLeft(workDuration * 60);
      }
      setIsTimerRunning(false);
      // Play a sound or notification here ideally
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timeLeft, timerMode, workDuration, breakDuration]);

  // Update timeLeft when durations change and timer is not running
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
        stopAndProcess("Within the next 24 hours I want to finish Biology Chapter 4, Chemistry Chapter 3 CQ section, Chemistry Chapter 3 MCQ section, and Physics Chapter 5 revision.");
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
    } catch (err) {
      console.error("Failed to process voice tasks:", err);
    } finally {
      setIsProcessing(false);
      setTranscript("");
    }
  };

  if (loading) return <div className="p-10 text-neutral-500">Loading Command Center...</div>;

  const completedCount = tasks.filter(t => t.status === "completed").length;
  const progressPercentage = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'text-red-600 bg-red-50 border-red-200';
      case 'high': return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'low': return 'text-blue-600 bg-blue-50 border-blue-200';
      default: return 'text-neutral-600 bg-neutral-100 border-neutral-200';
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto space-y-8 bg-white min-h-[calc(100vh-2rem)] rounded-3xl border border-neutral-200/50 shadow-[0_4px_24px_rgb(0,0,0,0.02)]">
      
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-indigo-50 rounded-2xl border border-indigo-100">
            <GraduationCap size={28} className="text-indigo-600" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-neutral-900">Study Command Center</h1>
            <p className="text-sm text-neutral-500 mt-1">Personal academic planning & goal tracking.</p>
          </div>
        </div>
      </header>

      {/* Analytics Dashboard */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Total Progress</p>
          <div className="flex items-end gap-2">
            <span className="text-2xl font-bold text-neutral-900">{progressPercentage}%</span>
          </div>
          <div className="w-full bg-neutral-200 rounded-full h-1.5 mt-3">
            <div className="bg-indigo-600 h-1.5 rounded-full transition-all" style={{ width: `${progressPercentage}%` }}></div>
          </div>
        </div>
        <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Tasks Pending</p>
          <div className="flex items-end gap-2">
            <span className="text-2xl font-bold text-neutral-900">{tasks.length - completedCount}</span>
          </div>
        </div>
        <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Tasks Completed</p>
          <div className="flex items-end gap-2">
            <span className="text-2xl font-bold text-neutral-900">{completedCount}</span>
          </div>
        </div>
        <div className="bg-gradient-to-br from-indigo-50 to-purple-50 p-4 rounded-2xl border border-indigo-100">
          <p className="text-xs font-semibold text-indigo-500 uppercase tracking-wider mb-1">Productivity Score</p>
          <div className="flex items-end gap-2">
            <span className="text-2xl font-bold text-indigo-900">
              {completedCount > 0 ? Math.min(100, completedCount * 10 + progressPercentage / 2).toFixed(0) : 0}
            </span>
            <Zap size={16} className="text-amber-500 mb-1" />
          </div>
        </div>
      </div>

      {/* Pomodoro Timer */}
      <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm relative overflow-hidden">
        {/* Decorative background circle */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex-1 flex flex-col items-center md:items-start text-center md:text-left">
            <div className="flex items-center gap-2 mb-2">
              <Timer size={20} className="text-indigo-600" />
              <h2 className="font-bold text-lg tracking-wide text-neutral-900">Focus Timer</h2>
            </div>
            <p className="text-sm text-neutral-500 mb-6">Deep work sessions for maximum productivity.</p>
            
            <div className="flex items-center gap-2 bg-neutral-100 p-1 rounded-xl">
              <button 
                onClick={() => {
                  setTimerMode("work");
                  setIsTimerRunning(false);
                  setTimeLeft(workDuration * 60);
                }}
                className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors ${timerMode === "work" ? "bg-white text-indigo-700 shadow-sm border border-neutral-200/50" : "text-neutral-500 hover:text-neutral-700"}`}
              >
                Work
              </button>
              <button 
                onClick={() => {
                  setTimerMode("break");
                  setIsTimerRunning(false);
                  setTimeLeft(breakDuration * 60);
                }}
                className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors ${timerMode === "break" ? "bg-white text-teal-700 shadow-sm border border-neutral-200/50" : "text-neutral-500 hover:text-neutral-700"}`}
              >
                Break
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <div className={`text-6xl md:text-7xl font-mono font-bold tracking-tighter tabular-nums ${timerMode === "work" ? "text-indigo-700" : "text-teal-700"}`}>
              {formatTime(timeLeft)}
            </div>
            <div className="flex items-center gap-4 mt-6">
              <button 
                onClick={toggleTimer}
                className={`w-14 h-14 flex items-center justify-center rounded-2xl transition-all shadow-sm border border-neutral-200 ${isTimerRunning ? 'bg-amber-100 hover:bg-amber-200 text-amber-700 border-amber-200' : 'bg-white hover:bg-neutral-50 text-neutral-900'}`}
              >
                {isTimerRunning ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
              </button>
              <button 
                onClick={resetTimer}
                className="w-14 h-14 flex items-center justify-center rounded-2xl bg-neutral-50 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700 transition-colors border border-neutral-200/50"
                title="Reset timer"
              >
                <RotateCcw size={24} />
              </button>
            </div>
          </div>
          
          <div className="flex-1 w-full md:w-auto flex flex-col gap-4">
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-neutral-500 font-medium">
                <span>Work Duration</span>
                <span>{workDuration} min</span>
              </div>
              <input 
                type="range" 
                min="5" max="60" step="5"
                value={workDuration}
                onChange={(e) => {
                  setWorkDuration(parseInt(e.target.value));
                  if (timerMode === "work" && !isTimerRunning) setTimeLeft(parseInt(e.target.value) * 60);
                }}
                className="w-full accent-indigo-600 h-1.5 bg-neutral-200 rounded-lg appearance-none cursor-pointer"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-neutral-500 font-medium">
                <span>Break Duration</span>
                <span>{breakDuration} min</span>
              </div>
              <input 
                type="range" 
                min="1" max="30" step="1"
                value={breakDuration}
                onChange={(e) => {
                  setBreakDuration(parseInt(e.target.value));
                  if (timerMode === "break" && !isTimerRunning) setTimeLeft(parseInt(e.target.value) * 60);
                }}
                className="w-full accent-teal-600 h-1.5 bg-neutral-200 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Input Section */}
      <form onSubmit={addTask} className="relative flex items-center gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder="Type a task, paste goals, or click microphone..."
            className="w-full p-4 pl-12 rounded-2xl border border-neutral-200 bg-white focus:ring-2 focus:ring-neutral-200 outline-none transition-all shadow-sm text-neutral-900 placeholder:text-neutral-400"
            disabled={isProcessing}
          />
          <Plus className="absolute left-4 top-4 text-neutral-400" size={24} />
        </div>
        <button 
          type="button"
          onClick={() => isListening ? stopAndProcess() : startVoiceCapture()}
          disabled={isProcessing}
          className={`shrink-0 flex items-center justify-center w-14 h-14 rounded-2xl transition-all shadow-sm ${
            isProcessing ? "bg-neutral-100 text-neutral-400 opacity-50 cursor-not-allowed" :
            isListening 
              ? "bg-red-50 text-red-500 border border-red-200 animate-pulse" 
              : "bg-neutral-900 text-white hover:bg-neutral-800"
          }`}
          title="Voice Capture Goals"
        >
          {isListening ? <MicOff size={24} /> : <Mic size={24} />}
        </button>
      </form>

      {/* Listening/Processing Banner */}
      {isListening && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3 text-red-600">
            <Mic className="animate-pulse" size={20} />
            <div className="font-medium">
              Listening... Speak your study goals naturally.
            </div>
          </div>
          <button 
            onClick={() => stopAndProcess()}
            className="px-3 py-1.5 bg-white text-red-600 text-sm font-medium rounded-lg border border-red-200 hover:bg-red-50"
          >
            Process Tasks
          </button>
        </div>
      )}

      {isProcessing && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex items-center justify-center gap-3 text-indigo-600">
          <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <div className="font-medium">Generating structured checklist from voice...</div>
        </div>
      )}

      {/* Checklist */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-neutral-400 uppercase tracking-widest font-sans">Task Execution</h2>
          <span className="text-xs font-medium text-neutral-400 bg-neutral-100 px-2.5 py-1 rounded-full">{tasks.length} Total</span>
        </div>

        {tasks.length === 0 ? (
          <div className="text-center p-12 border-2 border-dashed border-neutral-200 rounded-3xl bg-neutral-50 text-neutral-500 flex flex-col items-center">
            <Target className="w-12 h-12 text-neutral-300 mb-4" />
            <p className="font-medium">No study tasks pending.</p>
            <p className="text-sm text-neutral-400 mt-1">Use voice capture to quickly dump your study goals.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {tasks.map(task => (
              <div 
                key={task.id} 
                className={`group flex items-start gap-4 p-4 rounded-2xl border transition-all ${
                  task.status === "completed" 
                    ? "bg-neutral-50 border-transparent opacity-75" 
                    : "bg-white border-neutral-200 hover:border-neutral-300 shadow-sm hover:shadow"
                }`}
              >
                <button 
                  onClick={() => toggleTaskStatus(task)}
                  className="mt-0.5 shrink-0 text-neutral-300 hover:text-indigo-600 transition-colors"
                >
                  {task.status === "completed" ? (
                    <CheckCircle2 size={24} className="text-green-500" />
                  ) : (
                    <Circle size={24} />
                  )}
                </button>
                
                <div className="flex-1 min-w-0">
                  <p className={`font-medium text-neutral-900 leading-snug ${
                    task.status === "completed" ? "line-through text-neutral-500" : ""
                  }`}>
                    {task.title}
                  </p>
                  
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <span className="px-2 py-0.5 bg-neutral-100 text-neutral-600 rounded-md text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1">
                      <BookMarked size={10} />
                      {task.subject}
                    </span>
                    <span className="px-2 py-0.5 bg-neutral-100 text-neutral-600 rounded-md text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1">
                      <Calendar size={10} />
                      {task.goalLevel}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 border ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button 
                    onClick={() => deleteTask(task.id)}
                    className="p-1.5 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    title="Delete task"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

    </div>
  );
}
