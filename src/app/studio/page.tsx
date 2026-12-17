import type { Metadata } from "next";
import { StudioClient } from "@/components/studio/StudioClient";
import { getSupabaseClient } from "@/lib/db/supabase";
import { SEED_JOURNEYS } from "@/lib/data/seedPlayers";

interface StudioPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export async function generateMetadata({
  searchParams,
}: StudioPageProps): Promise<Metadata> {
  const params = await searchParams;
  const playerParam =
    typeof params.player === "string" ? params.player.trim() : undefined;
  const clubParam =
    typeof params.club === "string" ? params.club.trim() : undefined;

  let title = "PitchArc Studio — 3D Football Transfer & Career Globe";
  let description =
    "Explore interactive 3D football career transfer arcs, club squads, and export 60 FPS Reels & YouTube videos.";
  let ogUrl = "/api/og";

  const supabase = getSupabaseClient();

  if (playerParam) {
    ogUrl = `/api/og?player=${encodeURIComponent(playerParam)}`;
    let resolved = false;
    if (supabase) {
      const { data: player } = await supabase
        .from("players")
        .select("full_name, position, current_club, nationality")
        .or(`slug.eq.${playerParam},id.eq.${playerParam}`)
        .maybeSingle();

      if (player) {
        title = `${player.full_name} — Transfer Career Map | PitchArc`;
        description = `Interactive 3D transfer journey & career dossier for ${player.full_name} (${[
          player.position,
          player.current_club,
          player.nationality,
        ]
          .filter(Boolean)
          .join(" • ")}).`;
        resolved = true;
      }
    }

    if (!resolved) {
      const seed = SEED_JOURNEYS.find(
        (p) => p.id.toLowerCase() === playerParam.toLowerCase()
      );
      if (seed) {
        title = `${seed.fullName} — Transfer Career Map | PitchArc`;
        description = `Interactive 3D transfer journey & career dossier for ${seed.fullName} (${[
          seed.position,
          seed.currentClub,
          seed.nationality,
        ]
          .filter(Boolean)
          .join(" • ")}).`;
      }
    }
  } else if (clubParam) {
    ogUrl = `/api/og?club=${encodeURIComponent(clubParam)}`;
    if (supabase) {
      const { data: club } = await supabase
        .from("clubs")
        .select("name, city, country")
        .or(`slug.eq.${clubParam},id.eq.${clubParam}`)
        .maybeSingle();

      if (club) {
        title = `${club.name} — Squad & Transfer Network | PitchArc`;
        description = `Explore ${club.name} (${club.city}, ${club.country}) live squad, incoming/outgoing transfers, and stadium hub on PitchArc 3D Globe.`;
      }
    }
  }

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: ogUrl, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogUrl],
    },
  };
}

export default function StudioPage() {
  return <StudioClient />;
}
