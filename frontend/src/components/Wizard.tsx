import React, { useEffect, useState } from "react";
import { ResumeState } from "@/app/page";

interface WizardProps {
  currentStep: number;
  resumes: ResumeState[];
  onStepClick: (step: 1 | 2 | 3 | 4) => void;
  children: React.ReactNode;
}

export default function Wizard({ currentStep, resumes, onStepClick, children }: WizardProps) {
  const steps = [
    { id: 1, label: "Upload Resumes" },
    { id: 2, label: "Configure Jobs" },
    { id: 3, label: "Run Engine" },
    { id: 4, label: "Results" },
  ];

  const canNavigateTo = (targetStep: number) => {
    if (targetStep === 1) return true;
    if (targetStep > 1 && resumes.length === 0) return false;
    return true;
  };

  const activeStepLabel = steps.find(s => s.id === currentStep)?.label;

  // Track step change to re-trigger CSS animation cleanly on component unmount/remount
  const [animKey, setAnimKey] = useState(currentStep);
  useEffect(() => {
    setAnimKey(currentStep);
  }, [currentStep]);

  return (
    <div className="font-sans flex flex-col">
      {/* Stepper Navigation */}
      <div className="bg-[var(--color-surface)] border-b border-[var(--color-border)] shadow-[var(--shadow-sm)]">
        <div className="max-w-7xl mx-auto px-6 py-4">
          
          {/* Mobile Stepper View */}
          <div className="md:hidden flex items-center justify-between">
            <span className="font-bold text-[var(--color-text)]">Step {currentStep} of {steps.length}</span>
            <span className="text-sm font-medium text-[var(--color-muted)]">{activeStepLabel}</span>
          </div>

          {/* Desktop Stepper View */}
          <div className="hidden md:flex flex-wrap items-center gap-4 text-sm font-medium">
            {steps.map((step, index) => {
              const isActive = currentStep === step.id;
              const isSelectable = canNavigateTo(step.id);
              
              return (
                <React.Fragment key={step.id}>
                  <button
                    onClick={() => isSelectable && onStepClick(step.id as any)}
                    disabled={!isSelectable}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full transition-colors ${
                      isActive 
                        ? "bg-[var(--color-primary)] text-white shadow-[var(--shadow-sm)]" 
                        : isSelectable 
                          ? "text-[var(--color-muted)] hover:bg-slate-100" 
                          : "text-slate-300 cursor-not-allowed opacity-60"
                    }`}
                  >
                    <span className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                      isActive ? "bg-white text-[var(--color-primary)]" : "bg-slate-200 text-slate-500"
                    }`}>
                      {step.id}
                    </span>
                    {step.label}
                  </button>
                  {index < steps.length - 1 && (
                    <div className="w-8 h-px bg-[var(--color-border)]"></div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-8">
        <div key={animKey} className="step-transition card p-6 md:p-8 min-h-[500px]">
          {children}
        </div>
      </main>
    </div>
  );
}
