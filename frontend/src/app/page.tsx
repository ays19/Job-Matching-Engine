"use client";

import { useState } from "react";
import Wizard from "@/components/Wizard";
import Step1Upload from "@/components/steps/Step1Upload";
import Step2Jobs from "@/components/steps/Step2Jobs";
import Step3Run from "@/components/steps/Step3Run";
import Step4Results from "@/components/steps/Step4Results";
import { JobDescription, MatchResultResponse, api } from "@/lib/api";

export type ResumeState = { name: string; status: "ok" | "error" | "uploading"; errorMsg?: string };

export interface WorkflowState {
  resumes: ResumeState[];
  jobs: JobDescription[];
  matchResults: MatchResultResponse[];
  currentStep: 1 | 2 | 3 | 4;
}

export default function Page() {
  const [state, setState] = useState<WorkflowState>({
    resumes: [],
    jobs: [],
    matchResults: [],
    currentStep: 1,
  });

  const goToStep = (step: 1 | 2 | 3 | 4) => {
    // Prevent un-doing results accidentally
    if (state.currentStep === 4 && step < 4) {
      if (!window.confirm("This will clear your current results. Are you sure you want to go back?")) {
        return;
      }
      setState((prev) => ({ ...prev, matchResults: [], currentStep: step }));
      return;
    }
    setState((prev) => ({ ...prev, currentStep: step }));
  };

  const setResumes = (resumes: ResumeState[]) => setState(p => ({ ...p, resumes }));
  const setJobs = (jobs: JobDescription[]) => setState(p => ({ ...p, jobs }));
  const setMatchResults = (matchResults: MatchResultResponse[]) => setState(p => ({ ...p, matchResults }));

  const handleStartOver = async () => {
    if (!window.confirm("Are you sure you want to start over? This will delete all uploaded resumes and clear your active configuration.")) return;
    
    // Delete all resumes from the backend to clean up state
    for (const r of state.resumes) {
      if (r.status === "ok") {
        await api.deleteResume(r.name).catch(console.error);
      }
    }
    
    setState({
      resumes: [],
      jobs: [], 
      matchResults: [],
      currentStep: 1
    });
  };

  return (
    <Wizard currentStep={state.currentStep} resumes={state.resumes} onStepClick={goToStep}>
      {state.currentStep === 1 && (
        <Step1Upload 
          onComplete={(resumes) => {
            setResumes(resumes);
            goToStep(2);
          }} 
        />
      )}
      {state.currentStep === 2 && (
        <Step2Jobs 
          onComplete={(jobs) => {
            setJobs(jobs);
            goToStep(3);
          }} 
          onBack={() => goToStep(1)} 
        />
      )}
      {state.currentStep === 3 && (
        <Step3Run 
          resumeCount={state.resumes.length} 
          jobCount={state.jobs.length} 
          onComplete={(results) => {
            setMatchResults(results);
            goToStep(4);
          }} 
        />
      )}
      {state.currentStep === 4 && (
        <Step4Results 
          results={state.matchResults} 
          jobs={state.jobs} 
          onReset={handleStartOver} 
        />
      )}
    </Wizard>
  );
}
