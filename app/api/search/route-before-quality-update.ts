
import { NextResponse } from "next/server";

const stopWords = new Set([
  "what", "is", "the", "a", "an", "of", "in", "to",
  "for", "and", "or", "how", "why", "explain",
  "define", "meaning", "tell", "me", "about",
  "please", "simple", "words", "computer",
]);

function getTokens(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (word) => word.length > 2 && !stopWords.has(word)
    );
}

function getRelevance(query: string, title: string, extract: string) {
  const queryTokens = getTokens(query);
  const titleTokens = getTokens(title);
  const extractTokens = new Set(getTokens(extract));

  if (queryTokens.length === 0) return 0;

  let score = 0;

  for (const token of queryTokens) {
    if (titleTokens.includes(token)) {
      score += 5;
    } else if (extractTokens.has(token)) {
      score += 1;
    }
  }

  const normalizedTitle = title.toLowerCase();
  const normalizedQuery = query.toLowerCase();

  if (normalizedTitle === normalizedQuery) {
    score += 10;
  }

  return score / queryTokens.length;
}

export async function POST(request: Request) {
  try {
    const { query } = await request.json();

    if (typeof query !== "string" || !query.trim()) {
      return NextResponse.json(
        { error: "Search query is required." },
        { status: 400 }
      );
    }

    const base = [
      "https:",
      "",
      "en.wikipedia.org",
      "w",
      "api.php",
    ].join("/");

    const searchUrl = new URL(base);

    searchUrl.searchParams.set("action", "query");
    searchUrl.searchParams.set("list", "search");
    searchUrl.searchParams.set("srsearch", query.trim());
    searchUrl.searchParams.set("format", "json");
    searchUrl.searchParams.set("srlimit", "10");

    const searchResponse = await fetch(searchUrl.toString(), {
      headers: {
        "User-Agent": "DictoCopy/1.0",
      },
      cache: "no-store",
    });

    if (!searchResponse.ok) {
      throw new Error("Wikipedia search failed.");
    }

    const searchData = await searchResponse.json();

    const pageIds = (searchData.query?.search ?? [])
      .map((item: { pageid: number }) => item.pageid)
      .join("|");

    if (!pageIds) {
      return NextResponse.json({ results: [] });
    }

    const extractUrl = new URL(base);

    extractUrl.searchParams.set("action", "query");
    extractUrl.searchParams.set("pageids", pageIds);
    extractUrl.searchParams.set("prop", "extracts");
    extractUrl.searchParams.set("explaintext", "1");
    extractUrl.searchParams.set("exintro", "0");
    extractUrl.searchParams.set("format", "json");

    const extractResponse = await fetch(extractUrl.toString(), {
      headers: {
        "User-Agent": "DictoCopy/1.0",
      },
      cache: "no-store",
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
        url: [
          "https:",
          "",
          "en.wikipedia.org",
          "?curid=" + page.pageid,
        ].join("/"),
      }))
      .filter((page) => page.extract.trim().length > 50)
      .map((page) => ({
        ...page,
        relevance: getRelevance(
          query,
          page.title,
          page.extract
        ),
      }))
      .filter((page) => page.relevance >= 0.2)
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, 3)
      .map(({ relevance, ...page }) => page);

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Search API error:", error);

    return NextResponse.json(
      { error: "Unable to search references right now." },
      { status: 500 }
    );
  }
}
