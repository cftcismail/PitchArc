"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n/translations";
import { useStudioStore } from "@/store/useStudioStore";

export function LanguageSwitcher() {
  const language = useStudioStore((s) => s.language);
  const setLanguage = useStudioStore((s) => s.setLanguage);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const current =
    SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Select Language (10 Languages)"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111827]/90 hover:bg-white/10 text-[#F8FAFC] border border-white/10 text-xs transition-colors"
      >
        <Globe className="w-3.5 h-3.5 text-[#00E5FF]" />
        <span>{current.flag}</span>
        <span className="hidden sm:inline font-mono-num uppercase text-[11px]">
          {current.code}
        </span>
        <ChevronDown className="w-3 h-3 text-[#94A3B8]" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-[#0B1220] border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.8)] py-1.5 z-50 max-h-80 overflow-y-auto">
          <div className="px-3 py-1 text-[10px] font-mono-num uppercase tracking-wider text-[#94A3B8] border-b border-white/[0.06] mb-1">
            Language (10)
          </div>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === language;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  setLanguage(lang.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs transition-colors ${
                  active
                    ? "bg-[#C8FF00]/12 text-[#C8FF00]"
                    : "text-[#F8FAFC] hover:bg-white/[0.06]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm">{lang.flag}</span>
                  <span className="font-medium">{lang.nativeName}</span>
                </div>
                {active && <Check className="w-3.5 h-3.5 text-[#C8FF00]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
