import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { getSupabaseClient } from "@/lib/db/supabase";
import { SEED_JOURNEYS } from "@/lib/data/seedPlayers";
import { formatDistanceKm, formatFeeEur } from "@/lib/geo/formatters";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const playerParam = searchParams.get("player")?.trim();
  const clubParam = searchParams.get("club")?.trim();

  let badge = "3D TRANSFER STORYTELLING STUDIO";
  let title = "PitchArc";
  let subtitle = "Interactive 3D Football Career Maps & Broadcast Video Studio";
  let metrics: Array<{ label: string; value: string; accent: string }> = [
    { label: "MODE", value: "3D Night Globe", accent: "#C8FF00" },
    { label: "EXPORT", value: "9:16 & 16:9 • 60 FPS", accent: "#00E5FF" },
    { label: "COVERAGE", value: "Global Leagues & Squads", accent: "#FFB020" },
  ];

  const supabase = getSupabaseClient();

  if (playerParam) {
    let resolved = false;
    if (supabase) {
      const { data: player } = await supabase
        .from("players")
        .select(
          "id, full_name, position, nationality, current_club, market_value_eur, career_goals, career_apps"
        )
        .or(`slug.eq.${playerParam},id.eq.${playerParam}`)
        .maybeSingle();

      if (player) {
        const { data: transfers } = await supabase
          .from("transfers")
          .select("fee_eur, distance_km")
          .eq("player_id", player.id);

        const totalFee = (transfers || []).reduce((acc, t) => acc + (t.fee_eur || 0), 0);
        const totalDist = (transfers || []).reduce(
          (acc, t) => acc + Number(t.distance_km || 0),
          0
        );

        badge = "PLAYER CAREER JOURNEY";
        title = player.full_name;
        subtitle = [player.position, player.current_club, player.nationality]
          .filter(Boolean)
          .join(" • ");
        metrics = [
          {
            label: "TRANSFERS",
            value: `${(transfers || []).length} Moves`,
            accent: "#C8FF00",
          },
          {
            label: "TOTAL FEES",
            value: formatFeeEur(totalFee),
            accent: "#FFB020",
          },
          {
            label: "DISTANCE",
            value: formatDistanceKm(totalDist),
            accent: "#00E5FF",
          },
        ];
        resolved = true;
      }
    }

    if (!resolved) {
      const seed = SEED_JOURNEYS.find(
        (p) => p.id.toLowerCase() === playerParam.toLowerCase()
      );
      if (seed) {
        badge = "PLAYER CAREER JOURNEY";
        title = seed.fullName;
        subtitle = [seed.position, seed.currentClub, seed.nationality]
          .filter(Boolean)
          .join(" • ");
        metrics = [
          {
            label: "TRANSFERS",
            value: `${seed.transfers.length} Moves`,
            accent: "#C8FF00",
          },
          {
            label: "TOTAL FEES",
            value: formatFeeEur(seed.totalFeesEur),
            accent: "#FFB020",
          },
          {
            label: "DISTANCE",
            value: formatDistanceKm(seed.totalDistanceKm),
            accent: "#00E5FF",
          },
        ];
      }
    }
  } else if (clubParam && supabase) {
    const { data: club } = await supabase
      .from("clubs")
      .select("name, short_code, city, country, stadium_name")
      .or(`slug.eq.${clubParam},id.eq.${clubParam}`)
      .maybeSingle();

    if (club) {
      badge = "CLUB TRANSFER NETWORK & SQUAD";
      title = club.name;
      subtitle = [club.stadium_name, club.city, club.country]
        .filter(Boolean)
        .join(" • ");
      metrics = [
        { label: "CODE", value: club.short_code, accent: "#C8FF00" },
        { label: "CITY", value: club.city, accent: "#00E5FF" },
        { label: "COUNTRY", value: club.country, accent: "#FFB020" },
      ];
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#070B14",
          backgroundImage:
            "radial-gradient(circle at 80% 18%, rgba(200,255,0,0.22), transparent 46%), radial-gradient(circle at 18% 85%, rgba(0,229,255,0.18), transparent 45%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Brand Row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                backgroundColor: "#C8FF00",
                color: "#070B14",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 900,
                fontSize: "24px",
              }}
            >
              P
            </div>
            <div style={{ display: "flex", fontSize: "26px", fontWeight: 800, letterSpacing: "-0.02em" }}>
              PitchArc
            </div>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: "999px",
              backgroundColor: "rgba(200,255,0,0.12)",
              border: "1px solid rgba(200,255,0,0.4)",
              color: "#C8FF00",
              fontSize: "14px",
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            {badge}
          </div>
        </div>

        {/* Center Hero */}
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div
            style={{
              display: "flex",
              fontSize: "66px",
              fontWeight: 900,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              color: "#F8FAFC",
            }}
          >
            {title}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "26px",
              color: "#94A3B8",
              fontWeight: 500,
            }}
          >
            {subtitle}
          </div>
        </div>

        {/* Bottom Metric Cards */}
        <div style={{ display: "flex", gap: "20px" }}>
          {metrics.map((m) => (
            <div
              key={m.label}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                padding: "20px 24px",
                borderRadius: "18px",
                backgroundColor: "rgba(17,24,39,0.85)",
                border: "1px solid rgba(255,255,255,0.12)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "13px",
                  fontWeight: 700,
                  letterSpacing: "0.1em",
                  color: "#94A3B8",
                }}
              >
                {m.label}
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: "28px",
                  fontWeight: 800,
                  color: m.accent,
                }}
              >
                {m.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
