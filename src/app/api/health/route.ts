import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/db/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = performance.now();
  const supabase = getSupabaseClient();

  let dbStatus: "connected" | "not_configured" | "error" = "not_configured";
  let dbLatencyMs: number | null = null;
  let counts: { players: number; clubs: number; transfers: number } | null = null;

  if (supabase) {
    try {
      const t0 = performance.now();
      const [pRes, cRes, tRes] = await Promise.all([
        supabase.from("players").select("id", { count: "exact", head: true }),
        supabase.from("clubs").select("id", { count: "exact", head: true }),
        supabase.from("transfers").select("id", { count: "exact", head: true }),
      ]);
      dbLatencyMs = Math.round(performance.now() - t0);

      if (pRes.error || cRes.error || tRes.error) {
        dbStatus = "error";
      } else {
        dbStatus = "connected";
        counts = {
          players: pRes.count ?? 0,
          clubs: cRes.count ?? 0,
          transfers: tRes.count ?? 0,
        };
      }
    } catch {
      dbStatus = "error";
    }
  }

  const healthy = dbStatus !== "error";

  return NextResponse.json(
    {
      status: healthy ? "healthy" : "degraded",
      service: "pitcharc",
      version: "2.0.0",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      responseMs: Math.round(performance.now() - startedAt),
      database: {
        status: dbStatus,
        latencyMs: dbLatencyMs,
        counts,
      },
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
