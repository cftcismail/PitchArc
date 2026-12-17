"use client";

import React, { useState } from "react";

interface PlayerAvatarProps {
  name: string;
  photoUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_MAP = {
  xs: "w-7 h-7 text-[10px]",
  sm: "w-9 h-9 text-xs",
  md: "w-12 h-12 text-sm",
  lg: "w-16 h-16 text-lg",
  xl: "w-24 h-24 text-2xl",
};

export function PlayerAvatar({
  name,
  photoUrl,
  size = "md",
  className = "",
}: PlayerAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const failed = failedUrl === photoUrl;

  const initials = name
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 flex items-center justify-center bg-gradient-to-br from-[#C8FF00]/25 via-[#111827] to-[#00E5FF]/25 border border-[#C8FF00]/45 font-display font-bold text-[#F8FAFC] ${SIZE_MAP[size]} ${className}`}
    >
      {photoUrl && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(photoUrl ?? null)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}

interface ClubCrestProps {
  name: string;
  shortCode: string;
  primaryColor?: string;
  logoUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const CREST_SIZES = {
  xs: "w-6 h-6 text-[9px]",
  sm: "w-8 h-8 text-[10px]",
  md: "w-10 h-10 text-xs",
  lg: "w-14 h-14 text-sm",
};

export function ClubCrest({
  name,
  shortCode,
  primaryColor = "#6CABDD",
  logoUrl,
  size = "sm",
  className = "",
}: ClubCrestProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const failed = failedUrl === logoUrl;

  if (logoUrl && !failed) {
    return (
      <div
        className={`relative rounded-full shrink-0 flex items-center justify-center bg-[#0B1220]/90 border border-white/15 p-1 ${CREST_SIZES[size]} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoUrl}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(logoUrl ?? null)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`rounded-full shrink-0 flex items-center justify-center border border-white/20 font-display font-bold text-[#F8FAFC] ${CREST_SIZES[size]} ${className}`}
      style={{
        background: `radial-gradient(circle at 30% 30%, ${primaryColor}, #070B14 95%)`,
      }}
    >
      {shortCode}
    </div>
  );
}
