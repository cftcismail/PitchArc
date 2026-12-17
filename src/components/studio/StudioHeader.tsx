"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRightLeft,
  Building2,
  Check,
  Database,
  Download,
  Globe2,
  Loader2,
  Map as MapIcon,
  Play,
  Search,
  Share2,
  Sparkles,
  Video,
  X,
} from "lucide-react";
import { PitchArcLogo } from "@/components/brand/PitchArcLogo";
import { LanguageSwitcher } from "@/components/brand/LanguageSwitcher";
import { ClubCrest, PlayerAvatar } from "@/components/brand/MediaBadges";
import { getTranslations } from "@/lib/i18n/translations";
import { useStudioStore } from "@/store/useStudioStore";
import type { CatalogSearchItem } from "@/types/studio";

interface StudioHeaderProps {
  onExportClick: () => void;
  onPreviewClick: () => void;
  onCompareClick?: () => void;
}

export function StudioHeader({ onExportClick, onPreviewClick, onCompareClick }: StudioHeaderProps) {
  const journey = useStudioStore((s) => s.journey);
  const activeClubHub = useStudioStore((s) => s.activeClubHub);
  const mode = useStudioStore((s) => s.mode);
  const setMode = useStudioStore((s) => s.setMode);
  const mapStyle = useStudioStore((s) => s.mapStyle);
  const setMapStyle = useStudioStore((s) => s.setMapStyle);
  const loadPlayerJourney = useStudioStore((s) => s.loadPlayerJourney);
  const loadClubHub = useStudioStore((s) => s.loadClubHub);
  const isExporting = useStudioStore((s) => s.isExporting);
  const isLoadingJourney = useStudioStore((s) => s.isLoadingJourney);
  const language = useStudioStore((s) => s.language);
  const t = getTranslations(language);

  const [query, setQuery] = useState("");
  const [filterTab, setFilterTab] = useState<"all" | "players" | "clubs">("all");
  const [items, setItems] = useState<CatalogSearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const handleShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      // ignore
    }
  };
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpenDropdown(true);
      } else if (e.key === "Escape") {
        setOpenDropdown(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setOpenDropdown(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    if (!openDropdown && query.trim().length === 0) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/catalog/search?q=${encodeURIComponent(query)}&type=${filterTab}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { items: CatalogSearchItem[] };
          setItems(data.items || []);
        }
      } catch {
        // aborted or transient
      } finally {
        setIsSearching(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, filterTab, openDropdown]);

  const handleSelectItem = (item: CatalogSearchItem) => {
    setOpenDropdown(false);
    setQuery("");
    if (item.entityType === "club") {
      const target =
        item.source === "wikidata" && item.wikidataId
          ? `wd-${item.wikidataId}`
          : item.slug || item.id;
      void loadClubHub(target);
    } else {
      const targetId =
        item.source === "wikidata" && item.wikidataId
          ? `wd-${item.wikidataId}`
          : item.slug || String(item.externalApiId || item.id);
      void loadPlayerJourney(targetId);
    }
  };

  return (
    <header className="relative z-40 flex flex-col border-b border-white/[0.08] bg-[#070B14]/92 backdrop-blur-xl">
      {/* Top Row */}
      <div className="flex items-center justify-between px-4 sm:px-5 h-13 border-b border-white/[0.06]">
        <Link href="/" className="hover:opacity-90 transition-opacity">
          <PitchArcLogo size="sm" />
        </Link>

        {/* Global Unified Search Input (Real Faces & Crests) */}
        <div ref={searchBoxRef} className="relative w-64 sm:w-96 md:w-[440px]">
          <div className="flex items-center gap-2 h-9 px-3 rounded-lg bg-[#111827]/90 border border-white/10 focus-within:border-[#C8FF00]/60 transition-colors">
            <Search className="w-4 h-4 text-[#94A3B8] shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => setOpenDropdown(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpenDropdown(true);
              }}
              placeholder={t.searchPlaceholder}
              className="w-full bg-transparent text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/70 outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-[#94A3B8] hover:text-[#F8FAFC]"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono-num text-[#94A3B8] bg-white/5 border border-white/10 rounded">
                ⌘K
              </kbd>
            )}
          </div>

          {openDropdown && (
            <div className="absolute right-0 left-0 mt-1.5 rounded-xl glass-panel-strong shadow-2xl overflow-hidden z-50">
              <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.07]">
                <div className="flex items-center gap-1">
                  {(["all", "players", "clubs"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilterTab(tab)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-display font-bold uppercase tracking-wider transition-colors ${
                        filterTab === tab
                          ? "bg-[#C8FF00] text-[#070B14]"
                          : "text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/5"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-[#94A3B8]">
                  {isSearching ? (
                    <Loader2 className="w-3 h-3 animate-spin text-[#C8FF00]" />
                  ) : (
                    <span>Supabase + Global Sync</span>
                  )}
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-white/[0.05]">
                {items.length === 0 ? (
                  <div className="px-3 py-5 text-xs text-[#94A3B8] text-center">
                    {isSearching
                      ? "Searching PitchArc DB & Global Wikidata..."
                      : `No players or clubs found for "${query}".`}
                  </div>
                ) : (
                  items.map((item) => (
                    <button
                      key={`${item.entityType}-${item.id}`}
                      type="button"
                      onClick={() => handleSelectItem(item)}
                      className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-white/[0.06] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.entityType === "club" ? (
                          <ClubCrest
                            name={item.title}
                            shortCode={item.badgeCode}
                            primaryColor={item.accentColor}
                            logoUrl={item.imageUrl}
                            size="xs"
                          />
                        ) : (
                          <PlayerAvatar
                            name={item.title}
                            photoUrl={item.imageUrl}
                            size="xs"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-[#F8FAFC] truncate">
                              {item.title}
                            </span>
                            {item.entityType === "club" && (
                              <Building2 className="w-3 h-3 text-[#00E5FF] shrink-0" />
                            )}
                          </div>
                          <div className="text-[11px] text-[#94A3B8] truncate">
                            {item.subtitle || item.country}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        {item.transferCount > 0 && (
                          <span className="text-[10px] font-mono-num text-[#00E5FF]">
                            {item.transferCount} tr
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded border ${
                            item.source === "wikidata"
                              ? "bg-[#00E5FF]/10 text-[#00E5FF] border-[#00E5FF]/30"
                              : "bg-[#C8FF00]/10 text-[#C8FF00] border-[#C8FF00]/25"
                          }`}
                        >
                          {item.source === "wikidata" ? (
                            <>
                              <Globe2 className="w-2.5 h-2.5" />
                              SYNC
                            </>
                          ) : (
                            "DB"
                          )}
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sub-Toolbar Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2 text-xs">
        {/* Left: Breadcrumb + Data Status */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="hidden md:flex items-center gap-1.5 text-[#94A3B8] truncate">
            <span>PitchArc</span>
            <span className="text-white/25">/</span>
            <span>{activeClubHub ? "Club Transfer Hub" : "Career Story"}</span>
            <span className="text-white/25">/</span>
            <span className="text-[#F8FAFC] font-medium truncate">
              {isLoadingJourney
                ? "Loading..."
                : activeClubHub
                  ? activeClubHub.club.name
                  : journey.fullName}
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] bg-[#C8FF00]/10 text-[#C8FF00] border border-[#C8FF00]/25">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C8FF00] animate-pulse" />
            {journey.source === "database"
              ? "Supabase Live"
              : journey.source === "wikidata"
                ? "Global Synced"
                : "Verified Dataset"}
          </span>
        </div>

        {/* Center: Clean Explorer / Directory / Globe Toggle */}
        <div className="hidden lg:flex items-center gap-2">
          <div className="flex items-center bg-[#111827]/80 p-0.5 rounded-lg border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMode("explorer")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all ${
                mode === "explorer"
                  ? "bg-white/10 text-[#F8FAFC] shadow-sm"
                  : "text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              <Globe2 className="w-3.5 h-3.5 text-[#00E5FF]" />
              Explore Story
            </button>
            <button
              type="button"
              onClick={() => setMode("transfer-directory")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all ${
                mode === "transfer-directory"
                  ? "bg-white/10 text-[#F8FAFC] shadow-sm"
                  : "text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              <Database className="w-3.5 h-3.5 text-[#FFB020]" />
              {t.globalDirectory}
            </button>
          </div>

          {/* Quick 3D Globe <-> 2D Map Switcher */}
          {mode !== "transfer-directory" && (
            <button
              type="button"
              onClick={() =>
                setMapStyle(mapStyle === "globe-3d" ? "stadium-dark" : "globe-3d")
              }
              title="Switch between 3D Night Globe and 2D Flat Map"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#111827]/80 hover:bg-white/10 border border-white/[0.08] text-[11px] font-mono-num text-[#F8FAFC] transition-colors"
            >
              {mapStyle === "globe-3d" ? (
                <>
                  <Globe2 className="w-3.5 h-3.5 text-[#C8FF00]" />
                  {t.globe3D}
                </>
              ) : (
                <>
                  <MapIcon className="w-3.5 h-3.5 text-[#00E5FF]" />
                  {t.map2D}
                </>
              )}
            </button>
          )}
        </div>

        {/* Right: Compare + Share + Quick Preview + Dedicated Video Editor Mode Toggle */}
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          {!activeClubHub && onCompareClick && (
            <button
              type="button"
              onClick={onCompareClick}
              title="Compare against another player"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111827]/90 hover:bg-white/10 text-[#F8FAFC] border border-white/10 transition-colors"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-[#C8FF00]" />
              <span className="hidden sm:inline">{t.compare}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleShareLink}
            title="Copy direct share link"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111827]/90 hover:bg-white/10 text-[#F8FAFC] border border-white/10 transition-colors"
          >
            {copiedShare ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#C8FF00]" />
                <span className="hidden sm:inline text-[#C8FF00]">{t.copied}</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-[#94A3B8]" />
                <span className="hidden sm:inline">{t.share}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onPreviewClick}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827]/90 hover:bg-white/10 text-[#F8FAFC] border border-white/10 transition-colors disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 text-[#00E5FF]" />
            <span className="hidden sm:inline">{t.playJourney}</span>
          </button>

          {mode === "video-editor" ? (
            <>
              <button
                type="button"
                onClick={() => setMode("explorer")}
                disabled={isExporting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[#F8FAFC] border border-white/15 transition-colors"
              >
                {t.exitEditor}
              </button>
              <button
                type="button"
                onClick={onExportClick}
                disabled={isExporting}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C8FF00] hover:bg-[#d6ff3d] text-[#070B14] font-display font-bold transition-all shadow-[0_0_20px_rgba(200,255,0,0.28)] disabled:opacity-60"
              >
                {isExporting ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5 animate-spin" />
                    <span>Rendering...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>{t.exportVideo}</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setMode("video-editor")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C8FF00] hover:bg-[#d6ff3d] text-[#070B14] font-display font-bold transition-all shadow-[0_0_20px_rgba(200,255,0,0.28)]"
            >
              <Video className="w-3.5 h-3.5" />
              <span>{t.videoEditor}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
