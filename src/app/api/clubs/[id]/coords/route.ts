import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/db/supabase";
import { getPrismaClient } from "@/lib/db/prisma";

interface UpdateCoordsPayload {
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  let body: UpdateCoordsPayload;
  try {
    body = (await request.json()) as UpdateCoordsPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const { latitude, longitude, city, country } = body;
  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    Number.isNaN(latitude) ||
    Number.isNaN(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return NextResponse.json(
      { error: "Latitude must be between -90 and 90; longitude between -180 and 180." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data: updated } = await supabase.rpc("patch_club_coordinates", {
        p_club_id: id,
        p_lat: latitude,
        p_lng: longitude,
        p_city: city ?? null,
        p_country: country ?? null,
      });
      if (updated) {
        return NextResponse.json({
          persisted: true,
          club: { id, latitude, longitude, city, country },
        });
      }
    } catch {
      // fall through
    }
  }

  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const updated = await prisma.club.update({
        where: { id },
        data: {
          latitude,
          longitude,
          ...(city ? { city } : {}),
          ...(country ? { country } : {}),
        },
      });
      return NextResponse.json({ persisted: true, club: updated });
    } catch {
      // non-fatal
    }
  }

  return NextResponse.json({
    persisted: false,
    club: { id, latitude, longitude, city, country },
  });
}
