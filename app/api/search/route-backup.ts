import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const { query } = await request.json();

    if (typeof query !== "string" || !query.trim()) {
      return NextResponse.json(
        { error: "Search query is required." },
        { status: 400 }
      );
    }

    const base = ["https:", "", "en.wikipedia.org", "w", "api.php"].join("/");
    const url = new URL(base);

    url.searchParams.set("action", "query");
    url.searchParams.set("list", "search");
    url.searchParams.set("srsearch", query.trim());
    url.searchParams.set("format", "json");
    url.searchParams.set("srlimit", "5");

    const response = await fetch(url.toString(), {
      headers: {
        "User-Agent": "DictoCopy/1.0"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Wikipedia search failed.");
    }

    const data = await response.json();

    const results = (data.query?.search ?? []).map(
      (item: { title: string; snippet: string; pageid: number }) => ({
        title: item.title,
        snippet: item.snippet.replace(/<[^>]*>/g, ""),
        url: ["https:", "", "en.wikipedia.org", "?curid=" + item.pageid].join("/")
      })
    );

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Search API error:", error);

    return NextResponse.json(
      { error: "Unable to search references right now." },
      { status: 500 }
    );
  }
}
