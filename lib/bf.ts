/* eslint-disable @typescript-eslint/no-explicit-any */
import { logger } from "./logger"
import prisma from "./zen"

export type BfsNode = {
  artist: number
  path: number[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  edges: any[]
  depth: number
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

    if (meetArtists.size > 0) {

      break
    }

    if (expandingFromStart) {
      frontierFromStart = nextFrontier
    } else {
      frontierFromTarget = nextFrontier
    }
  }

  if (meetArtists.size === 0) {

    const artists = await prisma.artist.findMany({
      where: { id: { in: [startArtist, targetArtist] } },
      include: {
        artist_type: true,
      },
    })

    return { data: [], meta: { artists } }
  }



  const paths = combinePaths(
    startArtist,
    targetArtist,
    meetArtists,
    parentsFromStart,
    parentsFromTarget,
    visitedFromStart,
    visitedFromTarget
  )


  const enrichedPaths = await enrichPaths(paths)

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
      const newPath = [...cur.path, p.parent]

      if (!cur.path.includes(p.parent)) {

        stack.push({
          artist: p.parent,
          path: [...cur.path, p.parent],
          edgeGroups: [...cur.edgeGroups, p.edgeIds]
        })
      }
    }
  }
  // logger.info("Building paths from start results", results)
  return results
}


function buildPathsToTarget(
  meet: number,
  target: number,
  parents: ParentMap,
  visited: Map<number, number>,
) {
  // logger.info("Building paths to target", meet, target)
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
      if (!cur.path.includes(p.parent)) {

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
      }
    }
  }
  // logger.info("Building to Target Results", results)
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
    // logMemory("CombinePaths")
    const left = buildPathsFromStart(start, meet, parentsA, visitedA)
    const right = buildPathsToTarget(meet, target, parentsB, visitedB)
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
  const relationshipIds = new Set<number>()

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
        edgeIds.add(parseInt(id.toString()))
      }
    }
  }

  const edges = await prisma.artist_edge.findMany({
    where: { id: { in: [...edgeIds] } }
  })

  const edgeById = new Map(edges.map(e => [e.id, e]))

  for (const e of edges) {
    if (e.recording_id) recordingIds.add(e.recording_id)
    if (e.release_id) releaseIds.add(e.release_id)
    if (e.relationship_id) relationshipIds.add(e.relationship_id)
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

  const [artists, recordings, releases, relationships] = await Promise.all([
    prisma.artist.findMany({
      where: { id: { in: [...artistIds] } },
      include: {
        artist_type: true,
        artist_tags: {
          select: {
            tag_ref: {
              select: {
                name: true
              }
            }
          }
        }
      },
    }),
    prisma.recording.findMany({
      where: { id: { in: [...recordingIds] } },
      include: {
        credit_details: true,
        isrcs: true,
      }
    }),
    prisma.release.findMany({
      where: { id: { in: [...releaseIds] } },
      include: {
        credit_details: true,
      }
    }),

    prisma.link.findMany({
      where: { id: { in: [...relationshipIds] } },
      include: {
        type_info: true
      }
    })

  ])

  return {
    data: enrichedPaths,
    meta: {
      artists,
      recordings,
      releases,
      relationships
    }
  }
}
