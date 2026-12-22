import { type NextRequest, NextResponse } from "next/server";
import { searchAllLiveCatalog } from "@/lib/live-catalog";

const ALLOWED = new Set(["all", "movie", "tv", "album", "song", "artist", "book"]);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().slice(0, 120);
  const rawType = (searchParams.get("type") ?? "all").toLowerCase();
  const type = (ALLOWED.has(rawType) ? rawType : "all") as
    | "all"
    | "movie"
    | "tv"
    | "album"
    | "song"
    | "artist"
    | "book";

  if (!q) {
    const [tv, albums, songs, books, artists] = await Promise.all([
      searchAllLiveCatalog("black mirror", "tv"),
      searchAllLiveCatalog("radiohead", "album"),
      searchAllLiveCatalog("frank ocean", "song"),
      searchAllLiveCatalog("dune", "book"),
      searchAllLiveCatalog("massive attack", "artist"),
    ]);
    const pool = {
      movie: [] as typeof tv,
      tv: tv.slice(0, 12),
      album: albums.slice(0, 12),
      song: songs.slice(0, 12),
      book: books.slice(0, 12),
      artist: artists.slice(0, 12),
    };
    if (type !== "all" && type !== "movie") {
      return NextResponse.json({ query: "", type, items: pool[type] });
    }
    const movies = await searchAllLiveCatalog("christopher nolan", "movie");
    if (type === "movie") {
      return NextResponse.json({ query: "", type, items: movies.slice(0, 12) });
    }
    return NextResponse.json({
      query: "",
      type,
      items: [
        ...tv.slice(0, 4),
        ...albums.slice(0, 4),
        ...songs.slice(0, 4),
        ...books.slice(0, 3),
        ...artists.slice(0, 3),
        ...movies.slice(0, 4),
      ],
    });
  }

  const items = await searchAllLiveCatalog(q, type);
  return NextResponse.json({ query: q, type, items });
}
