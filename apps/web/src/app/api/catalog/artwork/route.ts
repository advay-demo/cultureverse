import { NextResponse } from "next/server";
import { getHydratedSeedArtwork } from "@/lib/live-catalog";

export async function GET() {
  const artwork = await getHydratedSeedArtwork();
  return NextResponse.json({ artwork });
}
