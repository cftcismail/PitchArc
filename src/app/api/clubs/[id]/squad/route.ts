import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/db/supabase";
import { fetchTeamSquadGlobal, resolveAndCacheClubMedia } from "@/lib/services/sportsMedia";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const decoded = decodeURIComponent(id).trim();
  const supabase = getSupabaseClient();

  let clubName = decoded;
  let clubId = decoded;

  if (supabase) {
    const { data } = await supabase
      .from("clubs")
      .select("id, name, logo_url")
      .or(`id.eq.${decoded},slug.eq.${decoded}`)
      .limit(1);

    if (data && data[0]) {
      clubId = data[0].id;
      clubName = data[0].name;
      if (!data[0].logo_url) {
        void resolveAndCacheClubMedia(clubId, clubName);
      }
    }
  }

  const squad = await fetchTeamSquadGlobal(clubName);

  return NextResponse.json(
    {
      clubId,
      clubName,
      count: squad.length,
      squad,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
