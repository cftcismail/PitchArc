"use client";

import React, { useState } from "react";
import { MapPin, Pencil, Plus, Trash2, Trophy, X } from "lucide-react";
import { useStudioStore } from "@/store/useStudioStore";
import { deriveClubColor, deriveClubShortCode, formatMonthYear } from "@/lib/geo/formatters";
import type {
  AchievementBadgeType,
  ClubNode,
  TransferLeg,
  TransferType,
} from "@/types/studio";

interface EditCoordsModalProps {
  club: ClubNode | null;
  onClose: () => void;
}

export function EditCoordsModal({ club, onClose }: EditCoordsModalProps) {
  const updateClubCoords = useStudioStore((s) => s.updateClubCoords);
  const [lat, setLat] = useState(club ? String(club.latitude) : "");
  const [lng, setLng] = useState(club ? String(club.longitude) : "");
  const [city, setCity] = useState(club?.city || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!club) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLat = Number.parseFloat(lat);
    const parsedLng = Number.parseFloat(lng);
    if (
      Number.isNaN(parsedLat) ||
      Number.isNaN(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      setError("Enter valid latitude (-90..90) and longitude (-180..180).");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await fetch(`/api/clubs/${encodeURIComponent(club.id)}/coords`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ latitude: parsedLat, longitude: parsedLng, city }),
      });
      updateClubCoords(club.id, parsedLat, parsedLng, city);
      onClose();
    } catch {
      setError("Could not save coordinates.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="glass-panel-strong rounded-2xl w-full max-w-md p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#00E5FF]" />
            <h3 className="font-display font-bold text-sm text-[#F8FAFC]">
              Correct Club Coordinates
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94A3B8] hover:text-[#F8FAFC]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#94A3B8] mb-4">
          Updating location for <strong className="text-[#F8FAFC]">{club.name}</strong>.
          Changes immediately recalculate great-circle arcs and total distance.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">City Label</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Latitude</label>
              <input
                type="text"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 font-mono-num text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Longitude</label>
              <input
                type="text"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 font-mono-num text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              />
            </div>
          </div>

          {error && <p className="text-xs text-[#EF4444]">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#C8FF00] text-[#070B14] font-display font-bold text-xs"
            >
              {saving ? "Saving..." : "Save Coordinates"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AddMilestoneModalProps {
  open: boolean;
  onClose: () => void;
}

export function AddMilestoneModal({ open, onClose }: AddMilestoneModalProps) {
  const journey = useStudioStore((s) => s.journey);
  const addCustomMilestone = useStudioStore((s) => s.addCustomMilestone);

  const lastClub =
    journey.transfers[journey.transfers.length - 1]?.toClub ??
    journey.transfers[0]?.fromClub;

  const [clubName, setClubName] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [stadium, setStadium] = useState("");
  const [lat, setLat] = useState("40.4531");
  const [lng, setLng] = useState("-3.6883");
  const [date, setDate] = useState("2026-07-01");
  const [feeM, setFeeM] = useState("75");
  const [transferType, setTransferType] = useState<TransferType>("TRANSFER");
  const [statsNote, setStatsNote] = useState("");

  if (!open || !lastClub) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLat = Number.parseFloat(lat);
    const parsedLng = Number.parseFloat(lng);
    if (!clubName.trim() || Number.isNaN(parsedLat) || Number.isNaN(parsedLng)) {
      return;
    }

    const feeNum = Number.parseFloat(feeM);
    const feeEur =
      transferType === "FREE"
        ? 0
        : Number.isNaN(feeNum)
          ? null
          : Math.round(feeNum * 1_000_000);

    const newClub: ClubNode = {
      id: `custom-club-${Date.now()}`,
      externalApiId: Math.floor(Math.random() * 900_000) + 100_000,
      name: clubName.trim(),
      shortCode: deriveClubShortCode(clubName.trim()),
      primaryColor: deriveClubColor(clubName.trim()),
      city: city.trim() || clubName.trim(),
      country: country.trim() || "Europe",
      stadium: stadium.trim() || undefined,
      latitude: parsedLat,
      longitude: parsedLng,
    };

    addCustomMilestone({
      id: `custom-leg-${Date.now()}`,
      fromClub: lastClub,
      toClub: newClub,
      transferDate: date,
      displayDate: formatMonthYear(date),
      feeEur,
      transferType,
      distanceKm: 0,
      contractNote: "Custom Milestone",
      statsNote: statsNote.trim() || undefined,
    });

    setClubName("");
    setCity("");
    setCountry("");
    setStadium("");
    setStatsNote("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="glass-panel-strong rounded-2xl w-full max-w-lg p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#C8FF00]" />
            <h3 className="font-display font-bold text-sm text-[#F8FAFC]">
              Add Custom Transfer Milestone
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-[#94A3B8] hover:text-[#F8FAFC]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#94A3B8] mb-4">
          Departing from <strong className="text-[#F8FAFC]">{lastClub.name}</strong> ({lastClub.city}).
        </p>

        <form onSubmit={handleAdd} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Destination Club *</label>
              <input
                required
                type="text"
                placeholder="e.g. Real Madrid"
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">City</label>
              <input
                type="text"
                placeholder="e.g. Madrid"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Country</label>
              <input
                type="text"
                placeholder="e.g. Spain"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Stadium (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Santiago Bernabéu"
                value={stadium}
                onChange={(e) => setStadium(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Latitude *</label>
              <input
                required
                type="text"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 font-mono-num text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Longitude *</label>
              <input
                required
                type="text"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 font-mono-num text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#070B14] border border-white/10 font-mono-num text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Type</label>
              <select
                value={transferType}
                onChange={(e) => setTransferType(e.target.value as TransferType)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              >
                <option value="TRANSFER">Transfer</option>
                <option value="LOAN">Loan</option>
                <option value="FREE">Free</option>
                <option value="YOUTH">Youth</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Fee (€ Millions)</label>
              <input
                type="number"
                step="0.5"
                value={feeM}
                disabled={transferType === "FREE"}
                onChange={(e) => setFeeM(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 font-mono-num text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00] disabled:opacity-40"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Highlight Note (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Rumored summer blockbuster move"
              value={statsNote}
              onChange={(e) => setStatsNote(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#C8FF00] text-[#070B14] font-display font-bold text-xs"
            >
              Add to Route
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface EditLegModalProps {
  leg: TransferLeg | null;
  canDelete: boolean;
  onClose: () => void;
}

export function EditLegModal({ leg, canDelete, onClose }: EditLegModalProps) {
  if (!leg) return null;
  return <EditLegForm key={leg.id} leg={leg} canDelete={canDelete} onClose={onClose} />;
}

function EditLegForm({
  leg,
  canDelete,
  onClose,
}: {
  leg: TransferLeg;
  canDelete: boolean;
  onClose: () => void;
}) {
  const updateTransferLeg = useStudioStore((s) => s.updateTransferLeg);
  const removeTransferLeg = useStudioStore((s) => s.removeTransferLeg);

  const firstAch = leg.achievements?.[0];
  const [displayDate, setDisplayDate] = useState(leg.displayDate);
  const [transferType, setTransferType] = useState<TransferType>(leg.transferType);
  const [feeM, setFeeM] = useState(leg.feeEur != null ? String(leg.feeEur / 1_000_000) : "");
  const [statsNote, setStatsNote] = useState(leg.statsNote || "");
  const [achTitle, setAchTitle] = useState(firstAch?.title || "");
  const [achMetric, setAchMetric] = useState(firstAch?.metricLabel || "");
  const [achType, setAchType] = useState<AchievementBadgeType>(firstAch?.badgeType || "TROPHY");

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedFee = Number.parseFloat(feeM);
    const feeEur =
      transferType === "FREE"
        ? 0
        : feeM.trim() === "" || Number.isNaN(parsedFee)
          ? null
          : Math.round(parsedFee * 1_000_000);

    const achievements =
      achTitle.trim().length > 0
        ? [
            {
              id: leg.achievements?.[0]?.id || `custom-ach-${Date.now()}`,
              clubId: leg.toClub.id,
              transferId: leg.id,
              title: achTitle.trim(),
              metricLabel: achMetric.trim() || `${leg.toClub.name} Highlight`,
              badgeType: achType,
              year: Number.parseInt(leg.transferDate.slice(0, 4), 10) || undefined,
            },
          ]
        : [];

    updateTransferLeg(leg.id, {
      displayDate: displayDate.trim() || leg.displayDate,
      transferType,
      feeEur,
      statsNote: statsNote.trim() || null,
      achievements,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="glass-panel-strong rounded-2xl w-full max-w-lg p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Pencil className="w-4 h-4 text-[#C8FF00]" />
            <h3 className="font-display font-bold text-sm text-[#F8FAFC]">
              Edit Transfer & Achievement Pop-Up
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-[#94A3B8] hover:text-[#F8FAFC]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#94A3B8] mb-4">
          <strong className="text-[#F8FAFC]">{leg.fromClub.name}</strong> →{" "}
          <strong className="text-[#F8FAFC]">{leg.toClub.name}</strong>
        </p>

        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Display Date</label>
              <input
                type="text"
                value={displayDate}
                onChange={(e) => setDisplayDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#070B14] border border-white/10 font-mono-num text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Type</label>
              <select
                value={transferType}
                onChange={(e) => setTransferType(e.target.value as TransferType)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
              >
                <option value="TRANSFER">Transfer</option>
                <option value="LOAN">Loan</option>
                <option value="FREE">Free</option>
                <option value="YOUTH">Youth</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Fee (€ Millions)</label>
              <input
                type="number"
                step="0.1"
                value={feeM}
                disabled={transferType === "FREE"}
                onChange={(e) => setFeeM(e.target.value)}
                placeholder="Undisclosed"
                className="w-full px-2.5 py-2 rounded-lg bg-[#070B14] border border-white/10 font-mono-num text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00] disabled:opacity-40"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Card Stats Note</label>
            <input
              type="text"
              value={statsNote}
              onChange={(e) => setStatsNote(e.target.value)}
              placeholder="e.g. 37 goals in 41 apps"
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#C8FF00]"
            />
          </div>

          <div className="pt-2 border-t border-white/[0.08] space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-display font-bold text-[#FFB020]">
              <Trophy className="w-3.5 h-3.5" />
              Kinetic Achievement Pop-Up (Shown on Arrival & Video)
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <input
                  type="text"
                  value={achTitle}
                  onChange={(e) => setAchTitle(e.target.value)}
                  placeholder="Headline (e.g. Golden Boot Winner)"
                  className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#FFB020]"
                />
              </div>
              <select
                value={achType}
                onChange={(e) => setAchType(e.target.value as AchievementBadgeType)}
                className="px-2.5 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#FFB020]"
              >
                <option value="TROPHY">Trophy</option>
                <option value="GOALS">Goals</option>
                <option value="RECORD">Record</option>
                <option value="AWARD">Award</option>
              </select>
            </div>
            <input
              type="text"
              value={achMetric}
              onChange={(e) => setAchMetric(e.target.value)}
              placeholder="Metric subtitle (e.g. 37 Goals • Süper Lig Record)"
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-white/10 text-xs text-[#F8FAFC] outline-none focus:border-[#FFB020]"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {canDelete ? (
              <button
                type="button"
                onClick={() => {
                  removeTransferLeg(leg.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs text-[#EF4444] hover:bg-[#EF4444]/15 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Leg
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#C8FF00] text-[#070B14] font-display font-bold text-xs"
              >
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
