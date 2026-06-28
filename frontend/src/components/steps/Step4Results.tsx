import React, { useState, useEffect, useMemo } from "react";
import { JobDescription, MatchResultResponse } from "@/lib/api";
import { Download, Star, ChevronDown, ChevronUp, ArrowUpDown, RefreshCcw, Share2, AlertTriangle } from "lucide-react";

interface Props {
  results: MatchResultResponse[];
  jobs: JobDescription[];
  onReset?: () => void;
}

type SortConfig = { key: string; direction: "asc" | "desc" } | null;

export default function Step4Results({ results, jobs, onReset }: Props) {
  const [mounted, setMounted] = useState(false);
  
  // Weights (sum typically 100)
  const [wTech, setWTech] = useState(40);
  const [wExp, setWExp] = useState(40);
  const [wBase, setWBase] = useState(20);

  // Table Sort State
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'composite', direction: 'desc' });
  
  // Expanded Reasoning State (for accordion cards and table)
  const [expandedReasonings, setExpandedReasonings] = useState<Record<string, boolean>>({});

  useEffect(() => {
    // Delay setting mounted to trigger CSS transitions after initial render
    const t = setTimeout(() => setMounted(true), 100);
    return () => clearTimeout(t);
  }, []);

  // Compute composite scores reactively
  const computedResults = useMemo(() => {
    const totalW = wTech + wExp + wBase;
    return results.map(r => {
      const techPart = (r.evaluation.technical_score || 0) * wTech;
      const expPart = (r.evaluation.experience_score || 0) * wExp;
      const basePart = ((r.baseline_score || 0) * 100) * wBase;
      const composite = totalW > 0 ? (techPart + expPart + basePart) / totalW : 0;
      
      return {
        ...r,
        compositeScore: composite,
        uniqueKey: `${r.candidate_name}-${r.job_title}`
      };
    });
  }, [results, wTech, wExp, wBase]);

  // Candidates & Jobs Lists
  const candidateNames = useMemo(() => Array.from(new Set(computedResults.map(r => r.candidate_name))).sort(), [computedResults]);
  const jobTitles = useMemo(() => Array.from(new Set(jobs.map(j => j.title))), [jobs]);

  // Best Fit map per candidate
  const bestFits = useMemo(() => {
    const bests: Record<string, typeof computedResults[0]> = {};
    candidateNames.forEach(c => {
      const cResults = computedResults.filter(r => r.candidate_name === c);
      if (cResults.length > 0) {
        bests[c] = [...cResults].sort((a, b) => b.compositeScore - a.compositeScore)[0];
      }
    });
    return bests;
  }, [candidateNames, computedResults]);

  // Table sorting
  const sortedTableResults = useMemo(() => {
    const sortable = [...computedResults];
    if (sortConfig !== null) {
      sortable.sort((a, b) => {
        let valA: any, valB: any;
        if (sortConfig.key === 'candidate') { valA = a.candidate_name; valB = b.candidate_name; }
        else if (sortConfig.key === 'job') { valA = a.job_title; valB = b.job_title; }
        else if (sortConfig.key === 'tech') { valA = a.evaluation.technical_score; valB = b.evaluation.technical_score; }
        else if (sortConfig.key === 'exp') { valA = a.evaluation.experience_score; valB = b.evaluation.experience_score; }
        else if (sortConfig.key === 'composite') { valA = a.compositeScore; valB = b.compositeScore; }
        else if (sortConfig.key === 'gaps') { valA = a.evaluation.core_tech_gaps.length; valB = b.evaluation.core_tech_gaps.length; }

        if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
        if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }
    return sortable;
  }, [computedResults, sortConfig]);

  const requestSort = (key: string) => {
    let direction: "asc" | "desc" = "asc";
    if (sortConfig && sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return "bg-emerald-600 text-white border-emerald-700";
    if (score >= 65) return "bg-amber-400 text-amber-900 border-amber-500";
    return "bg-rose-100 text-rose-900 border-rose-200";
  };
  
  const getScoreGradient = (score: number) => {
    if (score >= 85) return "from-emerald-500 to-emerald-600";
    if (score >= 65) return "from-amber-400 to-amber-500";
    return "from-rose-400 to-rose-500";
  };

  const getScoreStroke = (score: number) => {
    if (score >= 85) return "#059669"; // emerald-600
    if (score >= 65) return "#f59e0b"; // amber-500
    return "#ef4444"; // rose-500
  };

  const exportCSV = () => {
    const headers = ["Candidate", "Job", "Technical Score", "Experience Score", "Semantic Baseline", "Composite Score", "Gaps", "Reasoning"];
    const rows = computedResults.map(r => [
      r.candidate_name,
      r.job_title,
      r.evaluation.technical_score,
      r.evaluation.experience_score,
      Math.round(r.baseline_score * 100),
      Math.round(r.compositeScore),
      r.evaluation.core_tech_gaps.join("; "),
      r.evaluation.reasoning.replace(/"/g, '""') // escape quotes
    ]);
    const csvContent = [headers.join(","), ...rows.map(r => `"${r.join('","')}"`)].join("\n");
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "talent_match_results.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareResults = () => {
    const d = new Date().toLocaleDateString();
    let text = `TalentMatch Results — ${d}\nTop matches:\n`;
    candidateNames.forEach(c => {
      const b = bestFits[c];
      if (b) {
        text += `${c} → ${b.job_title} (${Math.round(b.compositeScore)}%)\n`;
      }
    });
    navigator.clipboard.writeText(text);
    alert("Results copied to clipboard!");
  };

  const jobsWithNoStrongCandidates = useMemo(() => {
    return jobTitles.filter(j => {
      const topForJob = Math.max(0, ...computedResults.filter(r => r.job_title === j).map(r => r.compositeScore));
      return topForJob < 60;
    });
  }, [computedResults, jobTitles]);

  const maxComposite = computedResults.length > 0 ? Math.max(...computedResults.map(r => r.compositeScore)) : 0;
  const isLowMatch = computedResults.length > 0 && maxComposite < 60;

  const toggleReasoning = (key: string) => {
    setExpandedReasonings(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      {/* SECTION 1: Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            Match Results
            <span className="bg-indigo-100 text-indigo-700 text-sm px-3 py-1 rounded-full border border-indigo-200">
              {computedResults.length} Evaluations
            </span>
          </h2>
          <p className="text-slate-500 mt-1 font-medium">Review AI-driven insights and uncover top talent fit.</p>
        </div>
        
        <div className="flex items-center gap-3">
          {onReset && (
             <button 
               onClick={onReset}
               className="text-slate-600 bg-slate-100 hover:bg-slate-200 px-4 py-2 rounded-lg font-medium border border-transparent hover:border-slate-300 transition-colors"
             >
               Start Over
             </button>
          )}
          <button 
            onClick={handleShareResults}
            className="flex items-center gap-2 border-2 border-slate-300 hover:border-indigo-500 text-slate-700 hover:text-indigo-600 bg-white px-5 py-2 rounded-lg font-semibold shadow-[var(--shadow-sm)] transition-all"
          >
            <Share2 className="w-4 h-4" /> Share Results
          </button>
          <button 
            onClick={exportCSV}
            className="flex items-center gap-2 border-2 border-slate-300 hover:border-indigo-500 text-slate-700 hover:text-indigo-600 bg-white px-5 py-2 rounded-lg font-semibold shadow-[var(--shadow-sm)] transition-all"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </div>

      {isLowMatch && jobsWithNoStrongCandidates.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 p-5 rounded-xl shadow-sm flex items-start gap-4">
          <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-amber-900 font-bold text-lg">Low match rates detected</h4>
            <p className="text-amber-800 mt-1 mb-2 font-medium">Consider broadening the requirements for these roles, as no candidates scored above 60%:</p>
            <div className="flex flex-wrap gap-2">
              {jobsWithNoStrongCandidates.map(j => (
                <span key={j} className="bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-md text-sm font-bold shadow-sm">{j}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: Dynamic Weighting Controls */}
      <div className="relative bg-white/70 backdrop-blur-md border border-indigo-100/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-6 lg:p-8">
        <div className="absolute inset-0 bg-gradient-to-r from-indigo-50/50 to-white/20 rounded-2xl pointer-events-none"></div>
        <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
          <div>
            <h3 className="text-lg font-bold text-slate-800">Scoring Algorithm Weights</h3>
            <p className="text-slate-500 text-sm mt-0.5">Adjust sliders to dynamically recalculate the composite score for all matches in real-time.</p>
          </div>
          <button 
            onClick={() => { setWTech(40); setWExp(40); setWBase(20); }}
            className="text-indigo-600 hover:text-indigo-800 text-sm font-semibold flex items-center gap-1 mt-3 md:mt-0"
          >
            <RefreshCcw className="w-3 h-3" /> Reset defaults
          </button>
        </div>
        
        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <div className="flex justify-between items-center text-sm font-semibold text-slate-700">
              <label>Technical Skills</label>
              <span className="text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">{wTech}%</span>
            </div>
            <input type="range" min="0" max="100" value={wTech} onChange={e => setWTech(Number(e.target.value))} className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
          </div>
          <div className="space-y-3">
            <div className="flex justify-between items-center text-sm font-semibold text-slate-700">
              <label>Experience/Seniority</label>
              <span className="text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">{wExp}%</span>
            </div>
            <input type="range" min="0" max="100" value={wExp} onChange={e => setWExp(Number(e.target.value))} className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
          </div>
          <div className="space-y-3">
            <div className="flex justify-between items-center text-sm font-semibold text-slate-700">
              <label>Semantic Match (Base)</label>
              <span className="text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">{wBase}%</span>
            </div>
            <input type="range" min="0" max="100" value={wBase} onChange={e => setWBase(Number(e.target.value))} className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
          </div>
        </div>
      </div>

      {/* SECTION 4: Best Fit Cards (Hero Section) */}
      <div>
        <h3 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-2">
          <Star className="w-6 h-6 text-amber-400 fill-amber-400" /> Top Matches per Candidate
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {candidateNames.map(candidate => {
            const best = bestFits[candidate];
            if (!best) return null;
            const score = Math.round(best.compositeScore);
            const rKey = `best-${best.uniqueKey}`;
            const isExpanded = expandedReasonings[rKey];
            
            return (
              <div key={rKey} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col group hover:shadow-md transition-shadow">
                {/* Top Color Bar */}
                <div className={`h-2.5 w-full bg-gradient-to-r ${getScoreGradient(score)}`} />
                
                <div className="p-6 flex-1 flex flex-col">
                  {/* Header Row */}
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <h4 className="text-lg font-bold text-slate-900 truncate max-w-[180px]" title={candidate}>{candidate}</h4>
                      <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide truncate max-w-[180px]" title={best.job_title}>{best.job_title}</p>
                    </div>
                    {/* Big Circular Gauge */}
                    <div className="relative w-16 h-16 shrink-0">
                      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="42" fill="none" stroke="#f1f5f9" strokeWidth="8" />
                        <circle 
                          cx="50" cy="50" r="42" fill="none" stroke={getScoreStroke(score)} strokeWidth="8"
                          strokeDasharray={2 * Math.PI * 42}
                          strokeDashoffset={mounted ? (2 * Math.PI * 42 * (1 - score / 100)) : 2 * Math.PI * 42}
                          className="transition-all duration-1000 ease-out"
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-lg font-black text-slate-800">{score}</span>
                      </div>
                    </div>
                  </div>

                  {/* Mini Bars */}
                  <div className="space-y-4 flex-1">
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
                        <span>Technical Alignment</span>
                        <span>{best.evaluation.technical_score}/100</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div 
                          className="bg-indigo-500 h-1.5 rounded-full transition-all duration-1000 ease-out delay-100" 
                          style={{ width: mounted ? `${best.evaluation.technical_score}%` : '0%' }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
                        <span>Experience / Seniority</span>
                        <span>{best.evaluation.experience_score}/100</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div 
                          className="bg-indigo-400 h-1.5 rounded-full transition-all duration-1000 ease-out delay-200" 
                          style={{ width: mounted ? `${best.evaluation.experience_score}%` : '0%' }}
                        />
                      </div>
                    </div>
                    
                    {/* Gaps */}
                    {best.evaluation.core_tech_gaps.length > 0 && (
                      <div className="pt-2">
                        <p className="text-xs font-bold text-slate-500 uppercase mb-2">Identified Gaps</p>
                        <div className="flex flex-wrap gap-1.5">
                          {best.evaluation.core_tech_gaps.slice(0, 3).map((gap, i) => (
                            <span key={i} className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-800 rounded border border-amber-200 uppercase">{gap}</span>
                          ))}
                          {best.evaluation.core_tech_gaps.length > 3 && (
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-600 rounded border border-slate-200">+{best.evaluation.core_tech_gaps.length - 3}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion Reasoning */}
                  <div className="mt-6 pt-4 border-t border-slate-100">
                    <button 
                      onClick={() => toggleReasoning(rKey)}
                      className="flex items-center justify-between w-full text-sm font-semibold text-slate-700 hover:text-indigo-600 transition-colors"
                    >
                      AI Assessment Reasoning
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {isExpanded && (
                      <div className="mt-3 text-sm text-slate-600 bg-slate-50 p-4 rounded-lg border border-slate-100 animate-in fade-in duration-300">
                        {best.evaluation.reasoning}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: Compatibility Heatmap */}
      <div>
        <h3 className="text-2xl font-bold text-slate-900 mb-6">Compatibility Matrix</h3>
        <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm bg-white">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase tracking-wider text-xs">
              <tr>
                <th className="px-6 py-4">Candidate \ Job</th>
                {jobTitles.map(j => (
                  <th key={j} className="px-4 py-4 text-center min-w-[120px]">{j}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {candidateNames.map(candidate => (
                <tr key={candidate} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-900 whitespace-nowrap">
                    {candidate}
                  </td>
                  {jobTitles.map(jobTitle => {
                    const match = computedResults.find(r => r.candidate_name === candidate && r.job_title === jobTitle);
                    const isBest = bestFits[candidate]?.job_title === jobTitle;
                    
                    if (!match) {
                      return <td key={jobTitle} className="px-4 py-4 text-center text-slate-300 font-bold">—</td>;
                    }
                    
                    const score = Math.round(match.compositeScore);
                    
                    return (
                      <td key={jobTitle} className="px-4 py-4 text-center group relative">
                        <div className="flex items-center justify-center relative">
                          {isBest && <Star className="absolute -left-2 top-1/2 -translate-y-1/2 -translate-x-full w-4 h-4 text-amber-400 fill-amber-400" />}
                          <div 
                            className={`w-12 h-12 flex items-center justify-center font-black rounded-lg border-b-2 shadow-sm ${getScoreColor(score)} cursor-help transition-transform hover:scale-110`}
                            title={match.evaluation.reasoning}
                          >
                            {score}
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 5: Full Match Table */}
      <div>
        <h3 className="text-2xl font-bold text-slate-900 mb-6">All Evaluations</h3>
        <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm bg-white">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold text-xs uppercase tracking-wider select-none">
              <tr>
                {[
                  { key: 'candidate', label: 'Candidate' },
                  { key: 'job', label: 'Target Role' },
                  { key: 'tech', label: 'Tech' },
                  { key: 'exp', label: 'Exp' },
                  { key: 'composite', label: 'Score' },
                  { key: 'gaps', label: 'Gaps' },
                ].map(col => (
                  <th 
                    key={col.key}
                    onClick={() => requestSort(col.key)}
                    className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors group"
                  >
                    <div className="flex items-center gap-1">
                      {col.label}
                      <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </th>
                ))}
                <th className="px-6 py-4 w-1/3">Reasoning</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedTableResults.map(r => {
                const score = Math.round(r.compositeScore);
                const rKey = `table-${r.uniqueKey}`;
                const isExpanded = expandedReasonings[rKey];
                
                return (
                  <tr key={rKey} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-900 whitespace-nowrap">{r.candidate_name}</td>
                    <td className="px-6 py-4 font-medium text-slate-600 whitespace-nowrap">{r.job_title}</td>
                    <td className="px-6 py-4 text-slate-600">{r.evaluation.technical_score}</td>
                    <td className="px-6 py-4 text-slate-600">{r.evaluation.experience_score}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center justify-center px-2.5 py-1 text-xs font-black rounded-md border ${getScoreColor(score)}`}>
                        {score}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {r.evaluation.core_tech_gaps.slice(0, 2).map((gap, i) => (
                          <span key={i} className="text-[10px] font-bold px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded uppercase">{gap}</span>
                        ))}
                        {r.evaluation.core_tech_gaps.length > 2 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">+{r.evaluation.core_tech_gaps.length - 2}</span>
                        )}
                        {r.evaluation.core_tech_gaps.length === 0 && (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-slate-600 relative">
                        {isExpanded ? (
                          <>
                            <span className="animate-in fade-in">{r.evaluation.reasoning}</span>
                            <button onClick={() => toggleReasoning(rKey)} className="text-indigo-600 font-semibold hover:underline block mt-1">Show less</button>
                          </>
                        ) : (
                          <>
                            <span>{r.evaluation.reasoning.substring(0, 60)}...</span>
                            <button onClick={() => toggleReasoning(rKey)} className="text-indigo-600 font-semibold hover:underline ml-2">Read more</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
