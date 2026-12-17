import { NextRequest, NextResponse } from "next/server";
import { fetchWithTimeout } from "@/lib/net/safeFetch";

const ALLOWED_HOSTS = new Set([
  "media.api-sports.io",
  "www.thesportsdb.com",
  "r2.thesportsdb.com",
  "upload.wikimedia.org",
  "commons.wikimedia.org",
]);

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url");
  if (!rawUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {
    return NextResponse.json({ error: "Host not allowed" }, { status: 403 });
  }

  try {
    const upstream = await fetchWithTimeout(
      parsed.toString(),
      {
        headers: { "User-Agent": "PitchArc/1.0 (https://pitcharc.io)" },
        next: { revalidate: 86400 },
      },
      5500
    );

    if (!upstream.ok) {
      return NextResponse.json({ error: "Upstream image error" }, { status: 502 });
    }

    const contentType = upstream.headers.get("content-type") || "image/png";
    if (!contentType.startsWith("image/")) {
      return NextResponse.json({ error: "Unsupported content type" }, { status: 415 });
    }

    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch image" }, { status: 504 });
  }
}
