import { findArtistPathBidirectional } from "@/lib/bf";
import { NextRequest, NextResponse } from "next/server";
import { RateLimiter } from 'limiter';


const limiter = new RateLimiter({ tokensPerInterval: 50, interval: 'minute' });


export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;

  const start = searchParams.get('start');
  const end = searchParams.get('end');

  const remainingRequests = await limiter.removeTokens(1);
  if (remainingRequests < 0) {
    return new Response('Too Many Requests', { status: 429 });
  }

  console.log("Searh called")

  if (!start || !end) {
    return NextResponse.json(
      { error: 'Missing required parameters: start, end' },
      { status: 400 }
    );
  }

  try {

    const responseData = await findArtistPathBidirectional(parseInt(start), parseInt(end), 6)


    return NextResponse.json(responseData);
  } catch (error) {
    console.error("Historical search error:", error);
    return NextResponse.json(
      {
        error: "Historical search failed",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
