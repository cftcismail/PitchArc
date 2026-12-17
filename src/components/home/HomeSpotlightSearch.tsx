"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Globe2, Loader2, Search, X } from "lucide-react";
import { ClubCrest, PlayerAvatar } from "@/components/brand/MediaBadges";
import type { CatalogSearchItem } from "@/types/studio";

export function HomeSpotlightSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"all" | "players" | "clubs">("all");
  const [items, setItems] = useState<CatalogSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (!open && query.trim().length === 0) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/catalog/search?q=${encodeURIComponent(query)}&type=${tab}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const json = (await res.json()) as { items: CatalogSearchItem[] };
          setItems(json.items || []);
        }
      } catch {
        // aborted or transient
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, tab, open]);

  const handleSelect = (item: CatalogSearchItem) => {
    setOpen(false);
    if (item.entityType === "club") {
      const target =
        item.source === "wikidata" && item.wikidataId
          ? `wd-${item.wikidataId}`
          : item.slug || item.id;
      router.push(`/studio?club=${encodeURIComponent(target)}`);
    } else {
      const target =
        item.source === "wikidata" && item.wikidataId
          ? `wd-${item.wikidataId}`
          : item.slug || String(item.externalApiId || item.id);
      router.push(`/studio?player=${encodeURIComponent(target)}`);
    }
  };

  return (
    <div ref={boxRef} className="relative w-full max-w-2xl mx-auto">
      <div className="glass-panel-strong rounded-2xl p-2 shadow-[0_20px_60px_rgba(0,0,0,0.65)] border border-white/15 focus-within:border-[#C8FF00]/70 transition-colors">
        <div className="flex items-center gap-3 px-3 h-12">
          <Search className="w-5 h-5 text-[#C8FF00] shrink-0" />
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder="Search any footballer or club worldwide (Osimhen, Galatasaray, Hagi...)"
            className="w-full bg-transparent text-sm sm:text-base text-[#F8FAFC] placeholder:text-[#94A3B8]/75 outline-none"
          />
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#C8FF00] shrink-0" />
          ) : query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-[#94A3B8] hover:text-[#F8FAFC]"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        {/* Filter Pills inside spotlight bar */}
        <div className="flex items-center justify-between px-3 pt-1.5 pb-1 border-t border-white/[0.06] text-[11px]">
          <div className="flex items-center gap-1.5">
            {(["all", "players", "clubs"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setOpen(true);
                }}
                className={`px-2.5 py-0.5 rounded-full font-display font-bold uppercase tracking-wider text-[10px] transition-colors ${
                  tab === t
                    ? "bg-[#C8FF00] text-[#070B14]"
                    : "text-[#94A3B8] hover:text-[#F8FAFC] bg-white/[0.04]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-[#94A3B8] font-mono-num">
            <Globe2 className="w-3 h-3 text-[#00E5FF]" />
            Supabase + Global Wikidata Live
          </span>
        </div>
      </div>

      {/* Spotlight Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 mt-2 rounded-2xl glass-panel-strong shadow-[0_24px_70px_rgba(0,0,0,0.8)] overflow-hidden z-50 border border-white/15">
          <div className="max-h-96 overflow-y-auto divide-y divide-white/[0.06]">
            {items.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-[#94A3B8]">
                {loading
                  ? "Searching PitchArc & Global Football Index..."
                  : `No matches found for "${query}".`}
              </div>
            ) : (
              items.slice(0, 10).map((item) => (
                <button
                  key={`${item.entityType}-${item.id}`}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-white/[0.06] transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.entityType === "club" ? (
                      <ClubCrest
                        name={item.title}
                        shortCode={item.badgeCode}
                        primaryColor={item.accentColor}
                        logoUrl={item.imageUrl}
                        size="sm"
                      />
                    ) : (
                      <PlayerAvatar
                        name={item.title}
                        photoUrl={item.imageUrl}
                        size="sm"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display font-bold text-sm text-[#F8FAFC] group-hover:text-[#C8FF00] transition-colors truncate">
                          {item.title}
                        </span>
                        {item.entityType === "club" && (
                          <Building2 className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-[#94A3B8] truncate">
                        {item.subtitle || item.country}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    <span
                      className={`text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full border ${
                        item.source === "wikidata"
                          ? "bg-[#00E5FF]/10 text-[#00E5FF] border-[#00E5FF]/30"
                          : "bg-[#C8FF00]/10 text-[#C8FF00] border-[#C8FF00]/25"
                      }`}
                    >
                      {item.source === "wikidata" ? "GLOBAL SYNC" : "INSTANT"}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#C8FF00] group-hover:translate-x-0.5 transition-all" />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
