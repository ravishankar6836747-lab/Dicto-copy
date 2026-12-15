import { NextResponse } from "next/server";

const stopWords = new Set([
  "what", "is", "the", "a", "an", "of", "in", "to", "for",
  "and", "or", "how", "why", "explain", "define", "meaning",
  "tell", "me", "about", "please", "simple", "words", "computer",
  "can", "you", "does", "do", "this", "that", "with", "from",
  "into", "which", "are", "was", "were", "it", "its"
]);

function getTokens(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !stopWords.has(word));
}

function scorePage(query: string, title: string, extract: string) {
  const tokens = getTokens(query);
  if (!tokens.length) return 0;

  const titleText = title.toLowerCase();
  const extractText = extract.toLowerCase();

  let titleMatches = 0;
  let extractMatches = 0;

  for (const token of tokens) {
    if (titleText.includes(token)) titleMatches++;
    else if (extractText.includes(token)) extractMatches++;
  }

  const titleScore = titleMatches / tokens.length;
  const extractScore = extractMatches / tokens.length;

  return titleScore * 5 + extractScore;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const query = body?.query;

    if (typeof query !== "string" || !query.trim()) {
      return NextResponse.json(
        { error: "Search query is required." },
        { status: 400 }
      );
    }

    const base = "https://en.wikipedia.org/w/api.php";
    const searchUrl = new URL(base);

    searchUrl.searchParams.set("action", "query");
    searchUrl.searchParams.set("list", "search");
    searchUrl.searchParams.set("srsearch", query.trim());
    searchUrl.searchParams.set("format", "json");
    searchUrl.searchParams.set("srlimit", "10");

    const headers = { "User-Agent": "DictoCopy/1.0 (study assistant)" };

    const searchResponse = await fetch(searchUrl, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!searchResponse.ok) {
      throw new Error("Wikipedia search failed.");
    }

    const searchData = await searchResponse.json();
    const pageIds = (searchData.query?.search ?? [])
      .map((item: { pageid: number }) => item.pageid)
      .filter((id: number) => Number.isInteger(id))
      .join("|");

    if (!pageIds) {
      return NextResponse.json({ results: [] });
    }

    const extractUrl = new URL(base);
    extractUrl.searchParams.set("action", "query");
    extractUrl.searchParams.set("pageids", pageIds);
    extractUrl.searchParams.set("prop", "extracts");
    extractUrl.searchParams.set("explaintext", "1");
    extractUrl.searchParams.set("format", "json");

    const extractResponse = await fetch(extractUrl, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!extractResponse.ok) {
      throw new Error("Wikipedia article extraction failed.");
    }

    const extractData = await extractResponse.json();

    const pages = Object.values(
      extractData.query?.pages ?? {}
    ) as Array<{
      pageid: number;
      title: string;
      extract?: string;
    }>;

    const results = pages
      .map((page) => ({
        title: page.title,
        extract: page.extract ?? "",
        url: `https://en.wikipedia.org/?curid=${page.pageid}`,
      }))
      .filter((page) => page.extract.trim().length > 80)
      .map((page) => ({
        ...page,
        score: scorePage(query, page.title, page.extract),
      }))
      .filter((page) => page.score >= 1)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(({ score, ...page }) => page);

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Search API error:", error);
    return NextResponse.json(
      { error: "Unable to search references right now." },
      { status: 500 }
    );
  }
}
