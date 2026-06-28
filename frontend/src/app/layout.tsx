import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import ErrorBoundary from "@/components/ErrorBoundary";
import GlobalHealthBanner from "@/components/GlobalHealthBanner";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TalentMatch — AI Recruiter",
  description: "AI-powered Candidate-Job Matching Engine",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} min-h-screen bg-[var(--color-bg)] text-[var(--color-text)]`}>
        <GlobalHealthBanner />
        <nav className="h-14 bg-[var(--color-surface)] border-b border-[var(--color-border)] flex items-center px-6 shadow-[var(--shadow-sm)] sticky top-0 z-50">
          <div className="flex items-center gap-2 text-xl font-black text-[var(--color-primary)]">
            <span>⚡</span> TalentMatch
          </div>
        </nav>
        
        <ErrorBoundary>
          {children}
        </ErrorBoundary>
      </body>
    </html>
  );
}
