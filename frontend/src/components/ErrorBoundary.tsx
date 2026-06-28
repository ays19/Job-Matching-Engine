"use client";
import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertOctagon, RefreshCw } from "lucide-react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center p-6">
          <div className="bg-[var(--color-surface)] rounded-[var(--radius)] shadow-[var(--shadow-md)] border border-[var(--color-border)] p-8 max-w-md w-full text-center space-y-6">
            <div className="flex justify-center">
              <div className="p-4 bg-rose-100 rounded-full">
                <AlertOctagon className="w-12 h-12 text-rose-600" />
              </div>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Something went wrong</h2>
              <p className="text-slate-500 mt-2 text-sm">{this.state.error?.message || "An unexpected error occurred in the React application."}</p>
            </div>
            <button 
              onClick={() => window.location.reload()}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-bold shadow-[var(--shadow-sm)] transition-all flex items-center justify-center gap-2 w-full"
            >
              <RefreshCw className="w-5 h-5" /> Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
