import React, { useState, useEffect, useRef } from "react";
import { Loader2, CheckCircle, XCircle, X, UploadCloud, FileText } from "lucide-react";
import { api } from "@/lib/api";

export type ResumeState = { name: string; status: "ok" | "error" | "uploading"; errorMsg?: string };

interface Props {
  onComplete: (resumes: ResumeState[]) => void;
}

export default function Step1Upload({ onComplete }: Props) {
  const [resumes, setResumes] = useState<ResumeState[]>([]);
  const [fileStatuses, setFileStatuses] = useState<Record<string, "uploading" | "ok" | "error">>({});
  const [isDragging, setIsDragging] = useState(false);
  const [connectionError, setConnectionError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchResumes = async () => {
    try {
      const data = await api.getResumes();
      setResumes(data as any);
      const fetchedStatuses = Object.fromEntries(data.map(r => [r.name, r.status]));
      setFileStatuses(prev => ({ ...prev, ...fetchedStatuses }));
      setConnectionError(false);
    } catch (e) {
      console.error(e);
      setConnectionError(true);
    }
  };

  useEffect(() => {
    fetchResumes();
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleUpload(Array.from(e.dataTransfer.files));
    }
  };

  const handleUpload = async (files: File[]) => {
    const pdfFiles = files.filter(f => f.type === "application/pdf" || f.name.endsWith(".pdf"));
    if (pdfFiles.length === 0) return;

    // mark all as uploading first
    const uploading = Object.fromEntries(pdfFiles.map(f => [f.name, "uploading" as const]));
    setFileStatuses(prev => ({ ...prev, ...uploading }));

    // Add to resumes list in uploading state (avoiding duplicates)
    setResumes(prev => {
      const filteredPrev = prev.filter(r => !pdfFiles.some(pf => pf.name === r.name));
      const newResumes = pdfFiles.map(f => ({ name: f.name, status: "uploading" as const }));
      return [...filteredPrev, ...newResumes];
    });

    try {
      const results = await api.uploadResumes(pdfFiles);
      
      // Print the raw API response for verification
      console.log("Raw uploadResumes response:", results);
      
      const updated = Object.fromEntries(
        results.map(r => [r.name, r.status === "ok" ? "ok" : "error"])
      );
      
      console.log("Setting file statuses:", updated);
      setFileStatuses(prev => ({ ...prev, ...updated }));

      setResumes(prev =>
        prev.map(r => {
          const status = updated[r.name] || r.status;
          return { ...r, status };
        })
      );
    } catch (err: any) {
      console.error("Upload error:", err);
      const failed = Object.fromEntries(pdfFiles.map(f => [f.name, "error" as const]));
      
      console.log("Setting failed file statuses:", failed);
      setFileStatuses(prev => ({ ...prev, ...failed }));

      setResumes(prev =>
        prev.map(r => {
          if (pdfFiles.some(pf => pf.name === r.name)) {
            return { ...r, status: "error", errorMsg: err.message };
          }
          return r;
        })
      );
    }
  };

  const handleDelete = async (filename: string) => {
    try {
      await api.deleteResume(filename);
      setResumes(prev => prev.filter(r => r.name !== filename));
      setFileStatuses(prev => {
        const next = { ...prev };
        delete next[filename];
        return next;
      });
    } catch (e) {
      console.error("Failed to delete", e);
    }
  };

  const successfulCount = resumes.filter(r => (fileStatuses[r.name] || r.status) === "ok").length;
  const progressPercent = Math.min((successfulCount / 10) * 100, 100);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Step 1: Upload Candidate Resumes</h2>
        <p className="text-slate-500 mt-1">Load the PDF profiles for the candidates you wish to evaluate.</p>
      </div>

      {connectionError && (
        <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl shadow-sm text-rose-800 font-medium">
          ⚠️ Backend offline — run: uvicorn main:app --reload
        </div>
      )}
      
      <div 
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center transition-colors ${
          isDragging ? "border-indigo-500 bg-indigo-50/50" : "border-slate-300 bg-slate-50 hover:bg-slate-100/50"
        }`}
      >
        <UploadCloud className={`w-12 h-12 mb-4 ${isDragging ? "text-indigo-500" : "text-slate-400"}`} />
        <p className="text-slate-700 font-medium mb-1 text-center">
          Drop PDF resumes here — or click to browse.
        </p>
        <p className="text-slate-500 text-sm mb-6 text-center">
          Up to 10 files, 5MB each.
        </p>
        <input 
          type="file" 
          multiple 
          accept="application/pdf"
          className="hidden" 
          ref={fileInputRef}
          onChange={(e) => {
            if (e.target.files) handleUpload(Array.from(e.target.files));
          }}
        />
        <button 
          onClick={() => fileInputRef.current?.click()}
          className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-indigo-600 px-5 py-2.5 rounded-lg font-medium shadow-sm transition-all"
        >
          Browse Files
        </button>
      </div>

      {resumes.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-semibold text-slate-800 text-sm uppercase tracking-wider">Uploaded Resumes</h3>
          <ul className="space-y-2">
            {resumes.map((resume, idx) => {
              const status = fileStatuses[resume.name] || resume.status;
              return (
                <li key={`${resume.name}-${idx}`} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-white border border-slate-200 rounded-lg shadow-sm gap-3">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="p-2 bg-indigo-50 text-indigo-600 rounded-md shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <span className="font-medium text-slate-700 truncate">{resume.name}</span>
                  </div>
                  
                  <div className="flex items-center gap-4 shrink-0 pl-0 sm:pl-4">
                    {status === "uploading" && (
                      <span className="flex items-center gap-1.5 text-sm font-medium text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
                        <Loader2 className="w-4 h-4 animate-spin" /> Uploading...
                      </span>
                    )}
                    {status === "ok" && (
                      <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                        <CheckCircle className="w-4 h-4" /> Extracted
                      </span>
                    )}
                    {status === "error" && (
                      <span className="flex items-center gap-1.5 text-sm font-medium text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full">
                        <XCircle className="w-4 h-4" /> {resume.errorMsg || "Failed"}
                      </span>
                    )}
                    
                    <button 
                      onClick={() => handleDelete(resume.name)}
                      className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 p-1.5 rounded-md transition-colors ml-auto sm:ml-0"
                      title="Remove Resume"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="bg-slate-100 rounded-lg p-4">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-semibold text-slate-700">{successfulCount} of 10 resumes loaded</span>
          <span className="text-sm font-medium text-slate-500">{Math.round(progressPercent)}% Capacity</span>
        </div>
        <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
          <div 
            className="bg-indigo-600 h-2.5 rounded-full transition-all duration-500 ease-out" 
            style={{ width: `${progressPercent}%` }}
          ></div>
        </div>
      </div>

      <div className="flex justify-end pt-4 border-t border-slate-100">
        <button 
          onClick={() => onComplete(resumes as any)}
          disabled={successfulCount === 0}
          className={`px-8 py-2.5 rounded-lg font-medium shadow-sm transition-all ${
            successfulCount > 0 
              ? "bg-indigo-600 hover:bg-indigo-700 text-white hover:shadow-md" 
              : "bg-slate-100 text-slate-400 cursor-not-allowed"
          }`}
        >
          Continue &rarr;
        </button>
      </div>
    </div>
  );
}
