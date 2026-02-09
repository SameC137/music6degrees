import prisma from "./prisma"


export type BfsNode = {
  artist: number
  path: number[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  edges: any[]
  depth: number
}

export async function findArtistPath(
  startArtist: number,
  targetArtist: number,
  maxDepth = 6
) {
  const queue: BfsNode[] = [{
    artist: startArtist,
    path: [startArtist],
    edges: [],
    depth: 0
  }]

  let prevDepth=0
  const resultPaths:BfsNode[] =[]

  const visited = new Set<number>([startArtist])

  let maxDepthSearch=maxDepth;
  let minDepth=0;

  let prevTime=performance.now()
  while (queue.length > 0) {
    const current = queue.shift()!

    // console.log("Queue",queue)

    if(current.depth>prevDepth){
      console.log("New Depth Reached", current.depth)
      const nextTime=performance.now()
      console.log("Took",nextTime- prevTime)
      prevTime=nextTime
      prevDepth=current.depth
    }

    if (current.depth > maxDepthSearch) continue

    
    if (current.depth < minDepth) continue

    const edges = await prisma.artist_edge.findMany({
      where: {
        source_artist: current.artist
      }
    })

    // console.log("Current", current)
    // console.log("Current Edges",edges)
    // console.log("Visited",visited)

    for (const edge of edges) {
      if (visited.has(edge.target_artist)) continue

      const nextPath = [...current.path, edge.target_artist]
      const nextEdges = [...current.edges, edge]

      // 🎯 FOUND TARGET → EARLY EXIT
      if (edge.target_artist === targetArtist) {
        // return {
        //   depth: current.depth + 1,
        //   path: nextPath,
        //   edges: nextEdges
        // }
        maxDepthSearch=current.depth+1
        minDepth=current.depth+1
        resultPaths.push({
          depth: current.depth + 1,
          path: nextPath,
          edges: nextEdges
        } as BfsNode)
      }

      visited.add(edge.target_artist)

      queue.push({
        artist: edge.target_artist,
        path: nextPath,
        edges: nextEdges,
        depth: current.depth + 1
      })
    }
  }
  console.log(resultPaths)
  return null
}
