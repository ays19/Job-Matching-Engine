"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { Loader2, Briefcase, User, CheckCircle, AlertTriangle } from 'lucide-react';

// --- Type Definitions ---
type EvaluationResult = {
  technical_score: number;
  experience_score: number;
  core_tech_gaps: string[];
  reasoning: string;
};

type MatchResultResponse = {
  candidate_name: string;
  job_title: string;
  baseline_score: number;
  evaluation: EvaluationResult;
};

type Weights = {
  tech: number;
  experience: number;
  baseline: number;
};

export default function Dashboard() {
  const [results, setResults] = useState<MatchResultResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Default weights for dynamic ranking
  const [weights, setWeights] = useState<Weights>({
    tech: 40,
    experience: 40,
    baseline: 20
  });

  useEffect(() => {
    // In a real app, this would be a fetch to the FastAPI backend:
    // fetch('http://localhost:8000/results', { method: 'POST' })
    // For demonstration of the UI, we simulate the API response
    const fetchResults = async () => {
      try {
        setLoading(true);
        // Simulating network delay
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Mock data based on Phase 1 & 2 logic
        const mockData: MatchResultResponse[] = [
          {
            candidate_name: "Alice Johnson",
            job_title: "Senior React/Next.js Frontend Engineer",
            baseline_score: 0.92,
            evaluation: {
              technical_score: 95,
              experience_score: 90,
              core_tech_gaps: [],
              reasoning: "Perfect fit. Extensive React/Next.js experience and strong understanding of the frontend ecosystem."
            }
          },
          {
            candidate_name: "Bob Smith",
            job_title: "Backend Python/FastAPI Engineer",
            baseline_score: 0.89,
            evaluation: {
              technical_score: 92,
              experience_score: 85,
              core_tech_gaps: ["No explicit mention of GraphQL"],
              reasoning: "Strong Python and FastAPI background. Missing GraphQL but core backend skills are exceptional."
            }
          },
          {
            candidate_name: "Fiona Green",
            job_title: "Senior React/Next.js Frontend Engineer",
            baseline_score: 0.45,
            evaluation: {
              technical_score: 40,
              experience_score: 20,
              core_tech_gaps: ["Next.js", "TypeScript", "Redux"],
              reasoning: "Under-qualified for a Senior role. Good foundational knowledge but lacks enterprise Next.js experience."
            }
          },
          {
            candidate_name: "Charlie Davis",
            job_title: "Data Scientist / ML Engineer",
            baseline_score: 0.94,
            evaluation: {
              technical_score: 98,
              experience_score: 95,
              core_tech_gaps: [],
              reasoning: "Exceptional alignment with the ML engineering role. Deployed transformer models successfully in production."
            }
          }
        ];
        setResults(mockData);
      } catch (err) {
        setError("Failed to fetch results from the engine.");
      } finally {
        setLoading(false);
      }
    };

    fetchResults();
  }, []);

  // Compute composite scores dynamically based on slider weights
  const scoredResults = useMemo(() => {
    return results.map(result => {
      const { technical_score, experience_score } = result.evaluation;
      const { baseline_score } = result;
      
      const totalWeight = weights.tech + weights.experience + weights.baseline;
      const techContribution = (technical_score / 100) * weights.tech;
      const expContribution = (experience_score / 100) * weights.experience;
      const baseContribution = baseline_score * weights.baseline; // baseline is 0-1
      
      const compositeScore = ((techContribution + expContribution + baseContribution) / totalWeight) * 100;
      
      return {
        ...result,
        compositeScore: Math.round(compositeScore)
      };
    }).sort((a, b) => b.compositeScore - a.compositeScore); // Sort highest first
  }, [results, weights]);

  // Aggregate matrix data (Candidates vs Jobs)
  const candidates = Array.from(new Set(results.map(r => r.candidate_name)));
  const jobs = Array.from(new Set(results.map(r => r.job_title)));

  const getMatrixColor = (score: number) => {
    if (score >= 85) return 'bg-green-500/20 text-green-700 border-green-500';
    if (score >= 60) return 'bg-yellow-500/20 text-yellow-700 border-yellow-500';
    return 'bg-red-500/20 text-red-700 border-red-500';
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <Loader2 className="w-12 h-12 animate-spin text-blue-500" />
        <p className="mt-4 text-lg font-medium">Running Matching Engine...</p>
      </div>
    );
  }

  if (error) {
    return <div className="p-8 text-red-500">{error}</div>;
  }

  return (
    <div className="container mx-auto p-6 space-y-8 max-w-7xl">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Candidate Matching Engine</h1>
        <p className="text-muted-foreground text-lg">
          AI-driven talent intelligence and placement analysis.
        </p>
      </header>

      {/* --- Interactive Weighting Controls --- */}
      <Card className="bg-slate-50/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Briefcase className="w-5 h-5" />
            Dynamic Weighting Controls
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-4">
            <div className="flex justify-between">
              <label className="font-semibold text-sm">Technical Skills</label>
              <span className="font-mono text-sm">{weights.tech}%</span>
            </div>
            <Slider 
              value={[weights.tech]} 
              onValueChange={([val]) => setWeights(prev => ({ ...prev, tech: val }))} 
              max={100} step={5} 
            />
          </div>
          <div className="space-y-4">
            <div className="flex justify-between">
              <label className="font-semibold text-sm">Experience / Seniority</label>
              <span className="font-mono text-sm">{weights.experience}%</span>
            </div>
            <Slider 
              value={[weights.experience]} 
              onValueChange={([val]) => setWeights(prev => ({ ...prev, experience: val }))} 
              max={100} step={5} 
            />
          </div>
          <div className="space-y-4">
            <div className="flex justify-between">
              <label className="font-semibold text-sm">Semantic Match (Baseline)</label>
              <span className="font-mono text-sm">{weights.baseline}%</span>
            </div>
            <Slider 
              value={[weights.baseline]} 
              onValueChange={([val]) => setWeights(prev => ({ ...prev, baseline: val }))} 
              max={100} step={5} 
            />
          </div>
        </CardContent>
      </Card>

      {/* --- Matrix Grid View --- */}
      <Card>
        <CardHeader>
          <CardTitle>Compatibility Matrix</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className="p-4 border-b font-medium text-muted-foreground">Candidate</th>
                {jobs.map(job => (
                  <th key={job} className="p-4 border-b font-medium text-muted-foreground min-w-[200px]">
                    {job.split(" ")[0]} Role {/* Shortened for display */}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {candidates.map(candidate => (
                <tr key={candidate} className="border-b last:border-0 hover:bg-slate-50 transition-colors">
                  <td className="p-4 font-semibold flex items-center gap-2">
                    <User className="w-4 h-4 text-slate-400" />
                    {candidate}
                  </td>
                  {jobs.map(job => {
                    const match = scoredResults.find(r => r.candidate_name === candidate && r.job_title === job);
                    return (
                      <td key={job} className="p-4">
                        {match ? (
                          <div className={`px-3 py-1 rounded-full border inline-flex items-center gap-1.5 text-sm font-medium ${getMatrixColor(match.compositeScore)}`}>
                            {match.compositeScore >= 85 ? <CheckCircle className="w-3.5 h-3.5" /> : null}
                            {match.compositeScore}% Match
                          </div>
                        ) : (
                          <span className="text-slate-300 text-sm">N/A</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* --- Best Fit Analysis --- */}
      <h2 className="text-2xl font-bold tracking-tight pt-4">Best Fit Analysis</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {scoredResults.map((result, idx) => (
          <Card key={idx} className="flex flex-col border-t-4 shadow-sm" style={{ borderTopColor: result.compositeScore >= 85 ? '#22c55e' : result.compositeScore >= 60 ? '#eab308' : '#ef4444' }}>
            <CardHeader className="pb-4">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-xl">{result.candidate_name}</CardTitle>
                  <p className="text-muted-foreground mt-1 text-sm font-medium">Target: {result.job_title}</p>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-black">{result.compositeScore}%</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Overall Match</div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col gap-4">
              
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-slate-50 rounded-lg border">
                  <div className="text-sm text-slate-500 mb-1">Tech Alignment</div>
                  <div className="text-xl font-bold">{result.evaluation.technical_score}/100</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border">
                  <div className="text-sm text-slate-500 mb-1">Experience</div>
                  <div className="text-xl font-bold">{result.evaluation.experience_score}/100</div>
                </div>
              </div>

              {result.evaluation.core_tech_gaps.length > 0 && (
                <div className="mt-2">
                  <h4 className="text-sm font-semibold mb-2 flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4 text-amber-500" /> 
                    Identified Gaps
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {result.evaluation.core_tech_gaps.map((gap, i) => (
                      <Badge key={i} variant="secondary" className="bg-amber-100 text-amber-800 hover:bg-amber-100">
                        {gap}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-auto pt-4">
                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value="reasoning" className="border-none">
                    <AccordionTrigger className="bg-slate-100 px-4 rounded-lg hover:no-underline hover:bg-slate-200 transition-colors">
                      View LLM Structured Reasoning
                    </AccordionTrigger>
                    <AccordionContent className="p-4 leading-relaxed text-slate-700 bg-white border rounded-b-lg shadow-inner mt-1">
                      {result.evaluation.reasoning}
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </div>

            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
