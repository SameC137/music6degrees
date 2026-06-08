
import prisma from "@/lib/zen";
import { NextRequest, NextResponse } from "next/server";
import { RateLimiter } from 'limiter';


const limiter = new RateLimiter({ tokensPerInterval: 50, interval: 'minute' });


export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;

  const term = searchParams.get('search_term');

  const remainingRequests = await limiter.removeTokens(1);
  if (remainingRequests < 0) {
    return new Response('Too Many Requests', { status: 429 });
  }

  if (!term) {
    return NextResponse.json(
      { error: 'Missing required parameters: start, end' },
      { status: 400 }
    );
  }

  try {
    const rankedArtists = await prisma.$queryRaw<{ id: number; score: number }[]>`
  SELECT 
    id,
    (
  
      ts_rank(search_vector, websearch_to_tsquery('english', ${term + ':*'}))
    ) as score
  FROM "artist"
  WHERE 
    search_vector @@ websearch_to_tsquery('english', ${term + ':*'}) 
    OR name LIKE ${`%${term}%`}
    OR sort_name LIKE ${`%${term}%`}                                       
  ORDER BY score DESC
  LIMIT 200;
`;



    const ids = rankedArtists.sort((a, b) => b.score - a.score).map(a => a.id);

    const artists = await prisma.artist.findMany({
      where: {
        id: { in: ids }
      },
      include: {
        artist_type: true,
        artist_tags: {
          select: {
            count: true,
            tag_ref: { select: { name: true } }
          },
          where: { count: { gte: 2 } }
        }
      }
    });

    const sortedArtists = artists.sort((a, b) =>
      ids.indexOf(a.id) - ids.indexOf(b.id)
    );

    return NextResponse.json(sortedArtists)
  } catch (error) {
    console.error("Search Error: ", error)
    return NextResponse.json(
      {
        error: "Search failed",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
