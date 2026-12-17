"use client";

import React from "react";

interface PitchArcLogoProps {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}

export function PitchArcLogo({ size = "md", showTagline = false }: PitchArcLogoProps) {
  const iconDim = size === "sm" ? 26 : size === "lg" ? 38 : 30;
  const textClass =
    size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <defs>
          <filter id="voltGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* Outer globe / center-circle */}
        <circle
          cx="18"
          cy="18"
          r="15.5"
          stroke="rgba(248, 250, 252, 0.25)"
          strokeWidth="1.5"
        />
        <circle
          cx="18"
          cy="18"
          r="4.5"
          stroke="rgba(248, 250, 252, 0.14)"
          strokeWidth="1"
        />
        {/* Rising #C8FF00 light arc from bottom-left to top-right */}
        <path
          d="M7.5 26.5 C12.5 13.5, 19.5 10.5, 28.5 9.5"
          stroke="#C8FF00"
          strokeWidth="2.6"
          strokeLinecap="round"
          filter="url(#voltGlow)"
        />
        {/* Destination pulse dot */}
        <circle cx="28.5" cy="9.5" r="2.6" fill="#C8FF00" />
        {/* Origin dot */}
        <circle cx="7.5" cy="26.5" r="2" fill="#00E5FF" />
      </svg>

      <div className="flex flex-col leading-none">
        <span className={`font-display tracking-tight ${textClass}`}>
          <span className="font-medium text-[#F8FAFC]">Pitch</span>
          <span className="font-bold text-[#C8FF00]">Arc</span>
        </span>
        {showTagline && (
          <span className="text-[10px] text-[#94A3B8] tracking-wide mt-0.5">
            Every transfer tells a journey.
          </span>
        )}
      </div>
    </div>
  );
}
