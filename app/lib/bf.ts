/* eslint-disable @typescript-eslint/no-explicit-any */
 import { logger } from "./logger"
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

  const resultPaths: BfsNode[] = []
  
  // Track the minimum depth where we found the target
  let shortestPathDepth: number | null = null
  
  // Keep track of the depth at which an artist was first visited
  const visitedAtDepth = new Map<number, number>();
  visitedAtDepth.set(startArtist, 0);

  const prevTime = performance.now()

  while (queue.length > 0) {
    const current = queue.shift()!

    if (shortestPathDepth !== null && current.depth >= shortestPathDepth) {
        if (current.depth > shortestPathDepth) break;
    }

    if (current.depth >= maxDepth) continue

    const edges = await prisma.artist_edge.findMany({
      where: { source_artist: current.artist }
    })

    for (const edge of edges) {
      const target = edge.target_artist
      const nextDepth = current.depth + 1

      if (visitedAtDepth.has(target) && visitedAtDepth.get(target)! < nextDepth) {
        continue
      }

      const nextPath = [...current.path, target]
      const nextEdges = [...current.edges, edge]

      if (target === targetArtist) {
        shortestPathDepth = nextDepth
        resultPaths.push({
          depth: nextDepth,
          path: nextPath,
          edges: nextEdges,
          artist: target
        })
      }

      if (shortestPathDepth === null) {
        if (!visitedAtDepth.has(target) || visitedAtDepth.get(target) === nextDepth) {
            visitedAtDepth.set(target, nextDepth);
            queue.push({
              artist: target,
              path: nextPath,
              edges: nextEdges,
              depth: nextDepth
            })
        }
      }
    }
  }

  const nextTime = performance.now()
  console.log(`Search complete. Took ${nextTime - prevTime}ms. Found ${resultPaths.length} paths.`)
  
  return resultPaths
}


export async function findArtistPathOptimized(
  startArtist: number,
  targetArtist: number,
  maxDepth = 6
) {
  if (startArtist === targetArtist) return [{ artist: targetArtist, path: [startArtist], edges: [], depth: 0 }];

  let currentLayer = new Map<number, BfsNode>();
  currentLayer.set(startArtist, { artist: startArtist, path: [startArtist], edges: [], depth: 0 });

  const visited = new Map<number, number>();
  visited.set(startArtist, 0);

  const resultPaths: BfsNode[] = [];
  let found = false;

  const startTime = performance.now();

  for (let depth = 0; depth < maxDepth; depth++) {
    const nextLayer = new Map<number, BfsNode>();
    const artistsInLayer = Array.from(currentLayer.keys());

    console.log(`Artists at depth ${depth} ${artistsInLayer.length}`)

    if (artistsInLayer.length === 0) break;

    // 2. BATCH QUERY: Fetch all edges for the entire layer at once
    const allEdges = await prisma.artist_edge.findMany({
      where: { source_artist: { in: artistsInLayer } }
    });

    
    console.log(`Edges at depth ${depth} ${allEdges.length}`)

    for (const edge of allEdges) {
      const parent = currentLayer.get(edge.source_artist)!;
      const target = edge.target_artist;
      const nextDepth = depth + 1;

      // Skip if we found a shorter path to this artist already
      if (visited.has(target) && visited.get(target)! < nextDepth) continue;

      const newNode: BfsNode = {
        artist: target,
        path: [...parent.path, target],
        edges: [...parent.edges, edge],
        depth: nextDepth
      };

      if (target === targetArtist) {
        resultPaths.push(newNode);
        found = true;
      }

      // If we haven't found the target yet, keep building the next layer
      if (!found) {
        visited.set(target, nextDepth);
        nextLayer.set(target, newNode);
      }
    }

    console.log(`Found: ${found}, Artists in next layer: ${nextLayer.size}`)
    if (found) break; 

    currentLayer = nextLayer;
  }

  console.log(`Search complete: ${performance.now() - startTime}ms. Found ${resultPaths.length} paths.`);


  const uniqueArtists=new Set<number>()
  const uniqueRecordings=new Set<number>()
  const uniqueReleases=new Set<number>()

  resultPaths.forEach(paths => {
    paths.path.forEach(a=>uniqueArtists.add(a))
    paths.edges.forEach(edge=>{
      if(edge.recording_id){
        uniqueRecordings.add(edge.recording_id)
      }
      if(edge.release_id){
        uniqueReleases.add(edge.release_id)
      }
    })
  });

  const artists=await prisma.artist.findMany({
    where: { id: { in: Array.from(uniqueArtists) } }
  });

  const recordings=await prisma.recording.findMany({
    where: { id: { in: Array.from(uniqueRecordings) } }
  });

  const releases=await prisma.release.findMany({
    where: { id: { in: Array.from(uniqueReleases) } }
  });


  return {data:resultPaths, meta:{
    artists:artists,
    recordings:recordings,
    releases:releases
  }};
}



type ParentEdge = {
  parent: number
  edgeId: number
}



export async function findArtistPathAllEdgesBatched(
  startArtist: number,
  targetArtist: number,
  maxDepth = 6
) {
  if (startArtist === targetArtist) {
    return {
      data: [{ path: [startArtist], edgeIds: [] }],
      meta: { artists: [], recordings: [], releases: [] }
    }
  }

  let currentLayer = new Set<number>([startArtist])
  const visited = new Map<number, number>()
  visited.set(startArtist, 0)

  const parents = new Map<number, { parent: number; edgeId: number }[]>()
  let foundDepth: number | null = null

  const startTime = performance.now()

  for (let depth = 0; depth < maxDepth; depth++) {
    console.log(`Depth ${depth}, artists=${currentLayer.size}`)
    if (currentLayer.size === 0) break

    const nextLayer = new Set<number>()
    const artists = Array.from(currentLayer)

    for (let i = 0; i < artists.length; i += 500) {
      const batch = artists.slice(i, i + 500)

      const edges = await prisma.artist_edge.findMany({
        where: { source_artist: { in: batch } },
        select: {
          id: true,
          source_artist: true,
          target_artist: true,
        }
      })

      for (const e of edges) {
        const next = e.target_artist
        const nextDepth = depth + 1

        if (!parents.has(next)) parents.set(next, [])
        parents.get(next)!.push({ parent: e.source_artist, edgeId: e.id })

        if (!visited.has(next)) {
          visited.set(next, nextDepth)

          if (next === targetArtist) {
            foundDepth = nextDepth
          }

          if (foundDepth === null) {
            nextLayer.add(next)
          }
        }
      }
    }

    if (foundDepth !== null) break
    currentLayer = nextLayer
  }

  if (foundDepth === null) {
    return { data: [], meta: {} }
  }

  // 🧠 Reconstruct paths iteratively
  const paths = reconstructPathsIterative(
    startArtist,
    targetArtist,
    parents
  )

  const artistIds = new Set<number>()
  const recordingIds = new Set<number>()
  const releaseIds = new Set<number>()

  paths.forEach(p => {
    p.path.forEach(a => artistIds.add(a))
  })

  const uniqueEdgeIds = new Set<number>()
  paths.forEach(p => p.edgeIds.forEach(id => uniqueEdgeIds.add(id)))

  const edges = await prisma.artist_edge.findMany({
    where: { id: { in: [...uniqueEdgeIds] } }
  })

  const edgeById = new Map(edges.map(e => [e.id, e]))



  const enrichedPaths = paths.map(p => ({
    path: p.path,
    edges: p.edgeIds.map(id => {
      const edge = edgeById.get(id)
      if (!edge) throw new Error(`Missing edge ${id}`)
      return edge
    }),
    depth: p.edgeIds.length
  }))
  

  edges.forEach(e => {
    if (e.recording_id) recordingIds.add(e.recording_id)
    if (e.release_id) releaseIds.add(e.release_id)
  })

  const [artists, recordings, releases] = await Promise.all([
    prisma.artist.findMany({ where: { id: { in: [...artistIds] } } }),
    prisma.recording.findMany({ where: { id: { in: [...recordingIds] } } }),
    prisma.release.findMany({ where: { id: { in: [...releaseIds] } } })
  ])

  console.log(`Search complete in ${performance.now() - startTime}ms`)

  return {
    data: enrichedPaths,
    meta: {
      artists,
      recordings,
      releases
    }
  }
}



function reconstructPathsIterative(
  start: number,
  target: number,
  parents: Map<number, ParentEdge[]>
) {
  type StackNode = {
    artist: number
    path: number[]
    edgeIds: number[]
  }

  const results: {
    path: number[]
    edgeIds: number[]
  }[] = []

  const stack: StackNode[] = [{
    artist: target,
    path: [target],
    edgeIds: []
  }]

  while (stack.length > 0) {
    const current = stack.pop()!

    if (current.artist === start) {
      results.push({
        path: [...current.path].reverse(),
        edgeIds: [...current.edgeIds].reverse()
      })
      continue
    }

    const parentsForNode = parents.get(current.artist)
    if (!parentsForNode) continue

    for (const p of parentsForNode) {
      stack.push({
        artist: p.parent,
        path: [...current.path, p.parent],
        edgeIds: [...current.edgeIds, p.edgeId]
      })
    }
  }

  return results
}


function logState(label: string, state: {
  depth: number
  frontierA: number
  frontierB: number
  parentsA: number
  parentsB: number
}) {
  const mem = process.memoryUsage()
  console.log(`[${label}]`,
    `depth=${state.depth}`,
    `frontierA=${state.frontierA}`,
    `frontierB=${state.frontierB}`,
    `parentsA=${state.parentsA}`,
    `parentsB=${state.parentsB}`,
    `heapUsedMB=${(mem.heapUsed / 1024 / 1024).toFixed(1)}`,
    `heapTotalMB=${(mem.heapTotal / 1024 / 1024).toFixed(1)}`
  )
}


function logMemory(label: string) {
  const mem = process.memoryUsage()
  console.log(`[${label}]`,
    `heapUsedMB=${(mem.heapUsed / 1024 / 1024).toFixed(1)}`,
    `heapTotalMB=${(mem.heapTotal / 1024 / 1024).toFixed(1)}`
  )
}


type ParentEdgeGroup = {
  parent: number
  edgeIds: number[]
}

type ParentMap = Map<number, ParentEdgeGroup[]>


function addParent(
  parents: ParentMap,
  child: number,
  parent: number,
  edgeId: number
) {
  if (!parents.has(child)) parents.set(child, [])

  const groups = parents.get(child)!
  let group = groups.find(g => g.parent === parent)

  if (!group) {
    group = { parent, edgeIds: [] }
    groups.push(group)
  }

  group.edgeIds.push(edgeId)
}



// export async function findArtistPathBidirectional(
//   startArtist: number,
//   targetArtist: number,
//   maxDepth = 6
// ) {
//   if (startArtist === targetArtist) {
//     return {
//       data: [{ path: [startArtist], edges: [], depth: 0 }],
//       meta: {}
//     }
//   }
  

//   const startTime = performance.now()
//   let frontierA = new Set<number>([startArtist])
//   let frontierB = new Set<number>([targetArtist])

//   let parentsA = new Map<number, ParentEdgeGroup[]>()
//   let parentsB = new Map<number, ParentEdgeGroup[]>()

//   let visitedA = new Map<number, number>([[startArtist, 0]])
//   let visitedB = new Map<number, number>([[targetArtist, 0]])

//   const meetArtists = new Set<number>()
//   let depth = 0

//   logState("START", {
//     depth,
//     frontierA: frontierA.size,
//     frontierB: frontierB.size,
//     parentsA: parentsA.size,
//     parentsB: parentsB.size
//   })


//   while (depth < maxDepth && frontierA.size && frontierB.size) {
//     depth++

//     // Always expand the smaller frontier
//     if (frontierA.size > frontierB.size) {
//       [frontierA, frontierB] = [frontierB, frontierA];
//       [parentsA, parentsB] = [parentsB, parentsA];
//       [visitedA, visitedB] = [visitedB, visitedA];
//     }

//     const nextFrontier = new Set<number>()
//     const artists = [...frontierA]

//     for (let i = 0; i < artists.length; i += 500) {
//       const batch = artists.slice(i, i + 500)

//       const edges = await prisma.artist_edge.findMany({
//         where: { source_artist: { in: batch } },
//         select: {
//           id: true,
//           source_artist: true,
//           target_artist: true
//         }
//       })
//       console.log("Frontier Edges ",edges.length)

//       for (const e of edges) {
//         const child = e.target_artist
//         const nextDepth = depth

//         if (!parentsA.has(child)) parentsA.set(child, [])
//           addParent(parentsA, child, e.source_artist, e.id)


//         if (!visitedA.has(child)) {
//           visitedA.set(child, nextDepth)

//           if (visitedB.has(child)) {
//             meetArtists.add(child)
//           }

//           nextFrontier.add(child)
//         }
//       }
//     }

//     if (meetArtists.size > 0){
//       logState("Found", {
//         depth,
//         frontierA: frontierA.size,
//         frontierB: frontierB.size,
//         parentsA: parentsA.size,
//         parentsB: parentsB.size
//       })
//       break
//     }

//     logState("STEP", {
//       depth,
//       frontierA: nextFrontier.size,
//       frontierB: frontierB.size,
//       parentsA: parentsA.size,
//       parentsB: parentsB.size
//     })

//     console.log(`Frontier A= ${Array.from(frontierA.values())}`)
    
//     console.log(`Frontier B= ${Array.from(frontierB.values())}`)

//     frontierA = nextFrontier
//   }

//   if (meetArtists.size === 0) {
//     return { data: [], meta: {} }
//   }
  
//   // console.log("Parents A",parentsA)
//   // console.log("Parents B",parentsB)
//   // console.log("Visited A",visitedA)
//   // console.log("Visited B",visitedB)
//   console.log("Meet Artists",meetArtists)

//   // for(const meet of meetArtists){
//   // const paths = buildPathsFromStart(
//   //   startArtist,
//   //   meet,
//   //   parentsA,
//   //   visitedA)
//   //   console.log(paths)
//   // }

//   logger.info("Final Parent A",Object.fromEntries(parentsA))
//   logger.info("Final Parent B",Object.fromEntries(parentsB))

//   const paths = combinePaths(
//     startArtist,
//     targetArtist,
//     meetArtists,
//     parentsA,
//     parentsB,
//     visitedA,
//     visitedB
//   )

//   console.log(paths)

//   const enrichedPaths= await enrichPaths(paths)

//   console.log(`Search complete in ${performance.now() - startTime}ms`)
//   return enrichedPaths
// }



// export async function findArtistPathBidirectional(
//   startArtist: number,
//   targetArtist: number,
//   maxDepth = 6
// ) {
//   if (startArtist === targetArtist) {
//     return {
//       data: [{ path: [startArtist], edges: [], depth: 0 }],
//       meta: {}
//     }
//   }


//   const startTime = performance.now()
//   const meetArtists = new Set<number>()
//   let depth = 0

//   let frontierFromStart = new Set<number>([startArtist])
//   let frontierFromTarget = new Set<number>([targetArtist])

//   // --- Visited maps (artist → depth) ---
//   const visitedFromStart = new Map<number, number>()
//   const visitedFromTarget = new Map<number, number>()

//   const parentsFromStart: ParentMap = new Map()
//   const parentsFromTarget: ParentMap = new Map()

//   visitedFromStart.set(startArtist, 0)
//   visitedFromTarget.set(targetArtist, 0)


//   console.log("Started")
  

//   while (depth < maxDepth && frontierFromStart.size > 0 &&
//     frontierFromTarget.size > 0) {
//     depth++

//    const expandingFromStart = frontierFromStart.size <= frontierFromTarget.size

//     const activeFrontier = expandingFromStart
//       ? frontierFromStart
//       : frontierFromTarget

//     const activeVisited = expandingFromStart
//       ? visitedFromStart
//       : visitedFromTarget

//     const otherVisited = expandingFromStart
//       ? visitedFromTarget
//       : visitedFromStart

//     const activeParents = expandingFromStart
//       ? parentsFromStart
//       : parentsFromTarget

//     const nextFrontier = new Set<number>()
//     const artists = [...activeFrontier]

//     for (let i = 0; i < artists.length; i += 500) {
//       const batch = artists.slice(i, i + 500)

//       const edges = await prisma.artist_edge.findMany({
//         where: expandingFromStart
//           ? { source_artist: { in: batch } }
//           : { target_artist: { in: batch } },
//         select: {
//           id: true,
//           source_artist: true,
//           target_artist: true
//         }
//       })
      

//       for (const e of edges) {
//           let parent: number
//   let child: number
//         if (expandingFromStart) {
//           parent = e.source_artist
//           child = e.target_artist
//           addParent(parentsFromStart, child, parent, e.id)
//         } else {
//           // walking backwards
//           parent = e.target_artist
//           child = e.source_artist
//           addParent(parentsFromTarget, child, parent, e.id)
//         }

        

//         const nextNode = expandingFromStart ? child : parent

//         if (!activeVisited.has(nextNode)) {
//           activeVisited.set(nextNode, depth)
//           nextFrontier.add(nextNode)
        
//           if (otherVisited.has(nextNode)) {
//             meetArtists.add(nextNode)
//           }
//         }
        

//         // if (!activeVisited.has(child)) {
//         //   activeVisited.set(child, depth)
//         //   nextFrontier.add(child)

//         //   if (otherVisited.has(child)) {
//         //     meetArtists.add(child)
//         //   }
//         // }
//       }
//     }

//     // Advance correct frontier
//     if (expandingFromStart) {
//       frontierFromStart = nextFrontier
//     } else {
//       frontierFromTarget = nextFrontier
//     }}

//   if (meetArtists.size === 0) {
//     return { data: [], meta: {} }
//   }
  
//   // console.log("Parents A",parentsA)
//   // console.log("Parents B",parentsB)
//   // console.log("Visited A",visitedA)
//   // console.log("Visited B",visitedB)
//   console.log("Meet Artists",meetArtists)

//   // for(const meet of meetArtists){
//   // const paths = buildPathsFromStart(
//   //   startArtist,
//   //   meet,
//   //   parentsA,
//   //   visitedA)
//   //   console.log(paths)
//   // }
//   const paths = combinePaths(
//     startArtist,
//     targetArtist,
//     meetArtists,
//     parentsFromStart,
//     parentsFromTarget,
//     visitedFromStart,
//     visitedFromTarget
//   )

//   console.log(paths)

//   const enrichedPaths= await enrichPaths(paths)

//   console.log(`Search complete in ${performance.now() - startTime}ms`)
//   return enrichedPaths
// }

export async function findArtistPathBidirectional(
  startArtist: number,
  targetArtist: number,
  maxDepth = 6
) {
  if (startArtist === targetArtist) {
    return {
      data: [{ path: [startArtist], edges: [], depth: 0 }],
      meta: {}
    }
  }
  

  const startTime = performance.now()
 
  const meetArtists = new Set<number>()
  let depth = 0

  let frontierFromStart = new Set<number>([startArtist])
   let frontierFromTarget = new Set<number>([targetArtist])


   const visitedFromStart = new Map<number, number>()
   const visitedFromTarget = new Map<number, number>()
   visitedFromStart.set(startArtist, 0)
   visitedFromTarget.set(targetArtist, 0)
   const parentsFromStart: ParentMap = new Map()
  const parentsFromTarget: ParentMap = new Map()
  


  while (depth < maxDepth && frontierFromStart.size && frontierFromTarget.size) {
    depth++

      const expandingFromStart = frontierFromStart.size <= frontierFromTarget.size

    const activeFrontier = expandingFromStart
      ? frontierFromStart
      : frontierFromTarget

    const activeVisited = expandingFromStart
      ? visitedFromStart
      : visitedFromTarget

    const otherVisited = expandingFromStart
      ? visitedFromTarget
      : visitedFromStart

    const activeParents = expandingFromStart
      ? parentsFromStart
      : parentsFromTarget

    const nextFrontier = new Set<number>()
    const artists = [...activeFrontier]

    for (let i = 0; i < artists.length; i += 500) {
      const batch = artists.slice(i, i + 500)

      const edges = await prisma.artist_edge.findMany({
        where: { source_artist: { in: batch } },
        select: {
          id: true,
          source_artist: true,
          target_artist: true
        }
      })

      for (const e of edges) {
        const child = e.target_artist
        const nextDepth = depth

        if (!activeParents.has(child)) activeParents.set(child, [])
          addParent(activeParents, child, e.source_artist, e.id)


        if (!activeVisited.has(child)) {
          activeVisited.set(child, nextDepth)

          if (otherVisited.has(child)) {
            meetArtists.add(child)
          }

          nextFrontier.add(child)
        }
      }
    }

    if (meetArtists.size > 0){

      break
    }

    if (expandingFromStart) {
            frontierFromStart = nextFrontier
          } else {
            frontierFromTarget = nextFrontier
          }
  }

  if (meetArtists.size === 0) {
    return { data: [], meta: {} }
  }
  
  console.log("Meet Artists",meetArtists)


  const paths = combinePaths(
    startArtist,
    targetArtist,
    meetArtists,
    parentsFromStart,
    parentsFromTarget,
    visitedFromStart,
    visitedFromTarget
  )


  const enrichedPaths= await enrichPaths(paths)

  console.log(`Search complete in ${performance.now() - startTime}ms`)
  return enrichedPaths
}




function buildPathsFromStart(
  start: number,
  target: number,
  parents: ParentMap,
  visited: Map<number, number>,
) {
  const results: {
    path: number[]
    edgeGroups: number[][]
  }[] = []
  const stack = [{
    artist: target,
    path: [target],
    edgeGroups: [] as number[][]
  }]
  while (stack.length) {
    const cur = stack.pop()!
    
    // const curDepth = visited.get(cur.artist)
    // if (curDepth === undefined) continue

  

    if (cur.artist === start) {
      results.push({
        path: [...cur.path].reverse(),
        edgeGroups: [...cur.edgeGroups].reverse()
      })
      continue
    }
    // logger.info("Current ", cur)
    const parentsForNode = parents.get(cur.artist)
    // logger.info("Parents for node ",{parentsForNode})
    
    if (!parentsForNode) continue

    for (const p of parentsForNode) {
      
      // const parentDepth = visited.get(p.parent)
      const newPath=[...cur.path, p.parent]

      if(!cur.path.includes(p.parent)){
        
        stack.push({
          artist: p.parent,
          path: [...cur.path, p.parent],
          edgeGroups: [...cur.edgeGroups, p.edgeIds]
        })
      }
    }
    // console.log("Artists",stack.map(s=>s.artist))
  }
  logger.info("Building paths from start results",results)
  return results
}


function buildPathsToTarget(
  meet: number,
  target: number,
  parents: ParentMap,
  visited: Map<number, number>,
) {
  logger.info("Building paths to target", meet, target)
  const results: {
    path: number[]
    edgeGroups: number[][]
  }[] = []
  const stack = [{
    artist: meet,
    path: [meet],
    edgeGroups: [] as number[][]
  }]

  while (stack.length) {
    const cur = stack.pop()!

    
    // logger.info("Current ", cur)

    if (cur.artist === target) {
      results.push(cur)
      continue
    }

    // const curDepth = visited.get(cur.artist)
    // if (curDepth === undefined) continue


    const parentsForNode = parents.get(cur.artist)
    
    // logger.info("Parents for node ",{parentsForNode})
    if (!parentsForNode) continue
    

    for (const p of parentsForNode) { 
      if(!cur.path.includes(p.parent)){

        // logger.info("Pushed to stack",{
        //   artist: p.parent,
        //   path: [...cur.path, p.parent],
        //   edgeGroups: [...cur.edgeGroups, p.edgeIds]
        // })
        
      stack.push({
        artist: p.parent,
        path: [...cur.path, p.parent],
        edgeGroups: [...cur.edgeGroups, p.edgeIds]
      })
    }}
  }
  logger.info("Building to Target Results", results)
  return results
}


function combinePaths(
  start: number,
  target: number,
  meets: Set<number>,
  parentsA: ParentMap,
  parentsB: ParentMap,
  visitedA: Map<number, number>,
  visitedB: Map<number, number>
) {
  const results = []

  for (const meet of meets) {
    logMemory("CombinePaths")
    const left = buildPathsFromStart(start, meet,parentsA, visitedA)
    const right = buildPathsToTarget(meet, target, parentsB, visitedB)
    console.log("Left",left)
    console.log("Right",right)
    for (const l of left) {
      for (const r of right) {
        results.push({
          path: [...l.path, ...r.path.slice(1)],
          edgeGroups: [...l.edgeGroups, ...r.edgeGroups],
          depth: l.edgeGroups.length + r.edgeGroups.length
        })

      }
    }
    break
  }
  

  return results
}
async function enrichPaths(
  paths: {
    path: number[]
    edgeGroups: number[][]
    depth: number
  }[]
) {
  const artistIds = new Set<number>()
  const edgeIds = new Set<number>()
  const recordingIds = new Set<number>()
  const releaseIds = new Set<number>()

  // Collect artist ids
  for (const p of paths) {
    for (const a of p.path) {
      artistIds.add(a)
    }
  }

  // Collect unique edge ids (flatten + dedupe)
  for (const p of paths) {
    for (const group of p.edgeGroups) {
      for (const id of group) {
        edgeIds.add(id)
      }
    }
  }

  // Load edges
  const edges = await prisma.artist_edge.findMany({
    where: { id: { in: [...edgeIds] } }
  })

  const edgeById = new Map(edges.map(e => [e.id, e]))

  // Collect recording + release ids
  for (const e of edges) {
    if (e.recording_id) recordingIds.add(e.recording_id)
    if (e.release_id) releaseIds.add(e.release_id)
  }

  // Enrich paths
  const enrichedPaths = paths.map(p => {
    const seen = new Set<number>()
    const flattenedEdges = []

    for (const group of p.edgeGroups) {
      for (const id of group) {
        if (seen.has(id)) continue
        seen.add(id)

        const edge = edgeById.get(id)
        if (!edge) {
          throw new Error(`Missing edge ${id}`)
        }

        flattenedEdges.push(edge)
      }
    }

    return {
      path: p.path,
      edges: flattenedEdges,
      depth: p.path.length - 1
    }
  })

  // Load meta entities
  const [artists, recordings, releases] = await Promise.all([
    prisma.artist.findMany({
      where: { id: { in: [...artistIds] } }
    }),
    prisma.recording.findMany({
      where: { id: { in: [...recordingIds] } }
    }),
    prisma.release.findMany({
      where: { id: { in: [...releaseIds] } }
    })
  ])

  return {
    data: enrichedPaths,
    meta: {
      artists,
      recordings,
      releases
    }
  }
}
