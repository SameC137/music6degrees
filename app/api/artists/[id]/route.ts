
import prisma from "@/lib/zen";
import { NextRequest, NextResponse } from "next/server";



export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params


  if (!id) {
    return NextResponse.json(
      { error: 'Route Missing Id' },
      { status: 400 }
    );
  }

  try {
    const artist = await prisma.artist.findMany({
      where: {
        id: Number(id)
      },

    })


    return NextResponse.json(artist);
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
