
// import { findArtistPath } from "@/app/lib/bfs";
import { findArtistPath, findArtistPathAllEdgesBatched, findArtistPathBidirectional, findArtistPathOptimized } from "@/app/lib/bf";
import prisma from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";



export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  
  const start = searchParams.get('start');
  const end = searchParams.get('end');
    console.log("Searh called")

    if(!start || !end){
      return NextResponse.json(
        { error: 'Missing required parameters: start, end' },
        { status: 400 }
      );
    }
    
  try{
  // const responseData = await findArtistPath(parseInt(start),parseInt(end),6)

  const responseData = await findArtistPathBidirectional(parseInt(start),parseInt(end),6)
  

  // const responseData = await findArtistPathOptimized(parseInt(start),parseInt(end),5)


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
