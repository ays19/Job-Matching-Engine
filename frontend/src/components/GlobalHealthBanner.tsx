"use client";
import { useBackendHealth } from "@/hooks/useBackendHealth";
import { AlertTriangle } from "lucide-react";

export default function GlobalHealthBanner() {
  const isOffline = useBackendHealth();

  if (!isOffline) return null;

  return (
    <div className="bg-rose-500 text-white text-sm font-medium px-4 py-2 flex items-center justify-center gap-2 animate-in slide-in-from-top-4 duration-300 relative z-[60]">
      <AlertTriangle className="w-4 h-4 shrink-0" />
      <span className="text-center">Cannot connect to the matching engine at localhost:8000. Make sure your Python backend is running.</span>
    </div>
  );
}
