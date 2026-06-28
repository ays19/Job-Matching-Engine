import React, { useState, useEffect, KeyboardEvent } from "react";
import { JobDescription, api } from "@/lib/api";
import { X, Plus, Trash2, Briefcase } from "lucide-react";

interface Props {
  onComplete: (jobs: JobDescription[]) => void;
  onBack: () => void;
}

export default function Step2Jobs({ onComplete, onBack }: Props) {
  const [jobs, setJobs] = useState<JobDescription[]>([]);
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState<string[]>([]);
  const [currentReq, setCurrentReq] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const fetchJobs = async () => {
    try {
      const data = await api.getJobs();
      setJobs(data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const handleReqKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const val = currentReq.trim().replace(/,$/, "");
      if (val && !requirements.includes(val)) {
        setRequirements([...requirements, val]);
      }
      setCurrentReq("");
    }
  };

  const removeReq = (req: string) => {
    setRequirements(requirements.filter((r) => r !== req));
  };

  const handleAddJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !department || !description || requirements.length === 0) return;
    
    setIsLoading(true);
    const newJob: JobDescription = {
      id: `jd-${Date.now()}`,
      title,
      department,
      description,
      requirements
    };

    try {
      await api.addJob(newJob);
      setTitle("");
      setDepartment("");
      setDescription("");
      setRequirements([]);
      setCurrentReq("");
      fetchJobs();
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteJob = async (id: string) => {
    try {
      await api.deleteJob(id);
      fetchJobs();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Step 2: Configure Job Descriptions</h2>
        <p className="text-slate-500 mt-1">Manage the open roles the engine will match against.</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Left Panel - 40% */}
        <div className="lg:w-2/5 bg-slate-50 border border-slate-200 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <Plus className="w-5 h-5 text-indigo-500" />
            Add New Job
          </h3>
          
          <form onSubmit={handleAddJob} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Job Title</label>
              <input 
                type="text" 
                required
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
                placeholder="e.g. Senior Frontend Engineer"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Department</label>
              <input 
                type="text" 
                required
                value={department}
                onChange={e => setDepartment(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
                placeholder="e.g. Engineering"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
              <textarea 
                required
                rows={4}
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors resize-none"
                placeholder="Describe the role and responsibilities..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Requirements</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {requirements.map((req, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1 bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded-full text-sm font-medium">
                    {req}
                    <button 
                      type="button" 
                      onClick={() => removeReq(req)}
                      className="hover:bg-indigo-200 rounded-full p-0.5 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <input 
                type="text" 
                value={currentReq}
                onChange={e => setCurrentReq(e.target.value)}
                onKeyDown={handleReqKeyDown}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
                placeholder="Type a skill and press Enter..."
              />
              <p className="text-xs text-slate-500 mt-1">Press Enter or comma to add.</p>
            </div>

            <button 
              type="submit"
              disabled={isLoading || requirements.length === 0}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-lg font-medium shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? "Adding..." : "Add Job"}
            </button>
          </form>
        </div>

        {/* Right Panel - 60% */}
        <div className="lg:w-3/5 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-slate-400" />
              Configured Jobs ({jobs.length})
            </h3>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[600px] pr-2 space-y-4">
            {jobs.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-300 rounded-xl text-slate-500 bg-slate-50">
                <div className="bg-white p-4 rounded-full shadow-sm mb-4 border border-slate-200">
                  <Briefcase className="w-12 h-12 text-indigo-400" strokeWidth={1.5} />
                </div>
                <h4 className="text-lg font-bold text-slate-700">No jobs configured yet</h4>
                <p className="text-slate-500 mt-1">Add your first job description to get started.</p>
              </div>
            ) : (
              jobs.map((job) => (
                <div key={job.id} className="bg-white border border-slate-200 p-5 rounded-xl shadow-sm group">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className="font-bold text-slate-900 text-lg">{job.title}</h4>
                      <span className="text-sm font-medium text-slate-500 uppercase tracking-wider">{job.department}</span>
                    </div>
                    <button 
                      onClick={() => handleDeleteJob(job.id)}
                      className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-lg transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                      title="Remove Job"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                  
                  <p className="text-slate-600 text-sm mb-4 line-clamp-2">
                    {job.description.length > 100 ? `${job.description.substring(0, 100)}...` : job.description}
                  </p>
                  
                  <div className="flex flex-wrap gap-2">
                    {job.requirements.slice(0, 5).map((req, idx) => (
                      <span key={idx} className="bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-full text-xs font-medium">
                        {req}
                      </span>
                    ))}
                    {job.requirements.length > 5 && (
                      <span className="bg-slate-50 text-slate-500 border border-slate-200 px-2.5 py-1 rounded-full text-xs font-medium italic">
                        +{job.requirements.length - 5} more
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-6 border-t border-slate-200">
        <button 
          onClick={onBack}
          className="text-slate-600 hover:bg-slate-100 border border-transparent hover:border-slate-200 px-6 py-2.5 rounded-lg font-medium transition-all"
        >
          &larr; Back
        </button>
        
        <div className="flex items-center gap-4">
          {jobs.length === 0 && (
            <span className="text-amber-600 text-sm font-medium bg-amber-50 px-3 py-1.5 rounded-md">
              You need at least 1 job to run the engine.
            </span>
          )}
          <button 
            onClick={() => onComplete(jobs)}
            disabled={jobs.length === 0}
            className={`px-6 py-2.5 rounded-lg font-medium shadow-sm transition-all ${
              jobs.length > 0 
                ? "bg-indigo-600 hover:bg-indigo-700 text-white hover:shadow-md" 
                : "bg-slate-100 text-slate-400 cursor-not-allowed"
            }`}
          >
            Continue to Run &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
