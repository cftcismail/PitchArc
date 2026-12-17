"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { PitchArcLogo } from "@/components/brand/PitchArcLogo";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#070B14] text-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center">
      <PitchArcLogo size="md" />
      <div className="glass-panel-strong rounded-2xl p-6 max-w-md w-full mt-8 border border-[#EF4444]/40">
        <AlertTriangle className="w-8 h-8 text-[#EF4444] mx-auto mb-3" />
        <h2 className="font-display font-bold text-lg text-[#F8FAFC]">
          Something went off-pitch
        </h2>
        <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">
          {error.message || "An unexpected error occurred while rendering PitchArc."}
        </p>
        <div className="flex items-center justify-center gap-3 mt-5">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C8FF00] text-[#070B14] font-display font-bold text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Try Again
          </button>
          <Link
            href="/"
            className="px-4 py-2 rounded-xl bg-white/10 text-xs font-medium text-[#F8FAFC] hover:bg-white/15"
          >
            Back Home
          </Link>
        </div>
      </div>
    </div>
  );
}
