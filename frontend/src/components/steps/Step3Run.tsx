import React, { useState, useEffect, useRef } from "react";
import { MatchResultResponse, api } from "@/lib/api";
import { Zap, Loader2, CheckCircle, AlertCircle, RotateCcw } from "lucide-react";

interface Props {
  resumeCount: number;
  jobCount: number;
  onComplete: (results: MatchResultResponse[]) => void;
}

export default function Step3Run({ resumeCount, jobCount, onComplete }: Props) {
  const [status, setStatus] = useState<"idle" | "running" | "completed" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [doneCount, setDoneCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [liveLog, setLiveLog] = useState<{candidate: string, job: string}[]>([]);
  const [finalResults, setFinalResults] = useState<MatchResultResponse[]>([]);
  const [timeoutWarning, setTimeoutWarning] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const logEndRef = useRef<HTMLDivElement>(null);

  const maxPairs = resumeCount * jobCount;

  // Auto-scroll logic
  useEffect(() => {
    if (logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [liveLog]);

  const handleRun = async (isRetry = false) => {
    setStatus("running");
    setErrorMsg("");
    setTimeoutWarning(false);
    
    if (!isRetry) {
      setDoneCount(0);
      setTotalCount(maxPairs);
      setLiveLog([]);
      setFinalResults([]);
      setRetryAttempt(0);
    }

    let eventTimer: NodeJS.Timeout;
    const resetTimer = () => {
      clearTimeout(eventTimer);
      eventTimer = setTimeout(() => {
        setTimeoutWarning(true);
      }, 30000);
    };

    const cancelStream = api.runMatchingStream(
      (data) => {
        resetTimer();
        setDoneCount(data.done);
        setTotalCount(data.total);
        setLiveLog(prev => [...prev, { candidate: data.candidate, job: data.job }]);
      },
      (results) => {
        clearTimeout(eventTimer);
        setFinalResults(results);
        setStatus("completed");
      },
      (err) => {
        clearTimeout(eventTimer);
        if (!isRetry && retryAttempt === 0) {
          console.warn("SSE disconnected. Retrying once in 2 seconds...");
          setRetryAttempt(1);
          setTimeout(() => handleRun(true), 2000);
        } else {
          setStatus("error");
          setErrorMsg(err.message || "An unexpected error occurred while connecting to the engine.");
        }
      }
    );

    resetTimer();
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Step 3: Run Matching Engine</h2>
        <p className="text-slate-500 mt-1">Initialize the multi-agent reasoning model to evaluate the candidate pool.</p>
      </div>

      {status === "idle" && (
        <div className="bg-slate-50 border border-slate-200 p-10 rounded-xl flex flex-col items-center justify-center space-y-6 shadow-sm">
          <div className="text-center">
            <h3 className="text-2xl font-bold text-slate-800">Ready to match {resumeCount} resumes against {jobCount} jobs</h3>
            <p className="text-slate-500 mt-3 font-medium text-lg bg-white px-4 py-1.5 rounded-full inline-block border border-slate-200 shadow-sm">
              Up to <strong className="text-indigo-600">{maxPairs}</strong> candidate-job evaluations
            </p>
          </div>
          
          <button 
            onClick={handleRun}
            className="w-full max-w-lg mt-6 bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-xl font-bold text-xl shadow-lg hover:shadow-indigo-500/30 transition-all flex items-center justify-center gap-3 transform hover:-translate-y-1"
          >
            <Zap className="w-6 h-6 fill-current" />
            Run Matching Engine
          </button>
        </div>
      )}

      {status === "running" && (
        <div className="bg-slate-50 border border-slate-200 p-8 rounded-xl flex flex-col items-center space-y-8 shadow-sm">
          <div className="relative flex items-center justify-center w-36 h-36">
            <svg className="w-full h-full transform -rotate-90 drop-shadow-md" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="45" fill="none" stroke="#e2e8f0" strokeWidth="8" />
              <circle 
                cx="50" cy="50" r="45" fill="none" stroke="#6366f1" strokeWidth="8"
                strokeDasharray={`${2 * Math.PI * 45}`}
                strokeDashoffset={`${2 * Math.PI * 45 * (1 - doneCount / (totalCount || maxPairs || 1))}`}
                className="transition-all duration-500 ease-out"
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-3xl font-black text-slate-800 tracking-tighter">
                {Math.round((doneCount / (totalCount || maxPairs || 1)) * 100)}%
              </span>
            </div>
          </div>
          
          <div className="text-center space-y-1.5">
            <p className="text-xl font-bold text-slate-800">Evaluating {doneCount} of {totalCount || maxPairs} pairs...</p>
            <p className="text-indigo-600 text-sm font-medium flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Deep semantic reasoning in progress
            </p>
          </div>

          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl h-72 overflow-y-auto p-5 shadow-inner relative">
            {timeoutWarning && (
              <div className="absolute top-2 left-2 right-2 bg-amber-100 text-amber-800 text-xs font-bold px-3 py-1.5 rounded flex items-center justify-center gap-2 z-10 shadow-sm border border-amber-200 animate-in fade-in">
                <AlertCircle className="w-4 h-4" /> No events received in 30s. The model may be running slowly.
              </div>
            )}
            {liveLog.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <p className="text-slate-400 font-medium animate-pulse">Waiting for first evaluation to complete...</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {liveLog.map((log, i) => (
                  <li key={i} className="flex items-center gap-3 text-slate-700 font-medium bg-slate-50 p-3 rounded-lg border border-slate-100 shadow-sm animate-in fade-in slide-in-from-left-4 duration-300">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span className="truncate">
                      {log.candidate} <span className="text-slate-300 mx-2">&rarr;</span> {log.job}
                    </span>
                  </li>
                ))}
                <div ref={logEndRef} className="h-2" />
              </ul>
            )}
          </div>
        </div>
      )}

      {status === "error" && (
        <div className="bg-rose-50 border border-rose-200 p-8 rounded-xl flex flex-col items-center space-y-6 shadow-sm">
          <div className="p-4 bg-rose-100 rounded-full">
            <AlertCircle className="w-12 h-12 text-rose-600" />
          </div>
          <div className="text-center">
            <h3 className="text-2xl font-bold text-rose-900 mb-2">Engine Failure</h3>
            <p className="text-rose-700 font-medium text-lg">{errorMsg}</p>
          </div>
          <button 
            onClick={handleRun}
            className="bg-rose-600 hover:bg-rose-700 text-white px-8 py-3.5 rounded-xl font-bold text-lg shadow-sm hover:shadow-md transition-all flex items-center gap-2"
          >
            <RotateCcw className="w-5 h-5" />
            Retry Matching Run
          </button>
        </div>
      )}

      {status === "completed" && (
        <div className="bg-emerald-50 border border-emerald-200 p-10 rounded-xl flex flex-col items-center space-y-6 shadow-sm animate-in zoom-in-95 duration-500">
          <div className="p-4 bg-emerald-100 rounded-full animate-bounce">
            <CheckCircle className="w-12 h-12 text-emerald-600" />
          </div>
          <div className="text-center">
            <h3 className="text-3xl font-black text-emerald-900 mb-2 tracking-tight">Matching Complete!</h3>
            <p className="text-emerald-700 font-medium text-lg">{finalResults.length} evaluations successfully processed.</p>
          </div>
          <button 
            onClick={() => onComplete(finalResults)}
            className="w-full max-w-sm mt-4 bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-xl font-bold text-xl shadow-lg hover:shadow-emerald-500/30 transition-all flex items-center justify-center gap-2 transform hover:-translate-y-1"
          >
            View Results &rarr;
          </button>
        </div>
      )}
    </div>
  );
}
