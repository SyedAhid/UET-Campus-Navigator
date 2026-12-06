// Builds src/data/graph.json from the raw OpenStreetMap data.
//
// Usage: node scripts/build-graph.mjs [reachMeters] [maxSegmentMeters]
//
// Pipeline:
//   1. Build the full walkable graph from OSM ways.
//   2. Seed with every node inside the campus polygon.
//   3. Keep nodes within `reachMeters` (by road distance) of the seeds.
//   4. Add hand-verified manual edges and pinned places (e.g. gates).
//   5. Bridge any leftover disconnected pieces through the raw network.
//   6. Split long edges into short segments so places snap to a nearby node.
//   7. Write graph.json.

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { Graph } from '../src/core/Graph.js'
import { connectedComponents } from '../src/core/components.js'
import { dijkstra } from '../src/core/dijkstra.js'
import { haversine } from '../src/core/haversine.js'
import { pointInPolygon } from '../src/core/geometry.js'

const REACH_M = Number(process.argv[2] ?? 100) // small buffer around the campus (gate stubs)
const MAX_BRIDGE_M = 500 // never bridge a gap longer than this
const MAX_SEGMENT_M = Number(process.argv[3] ?? 40) // longest allowed edge in the final graph
const SNAP_TOL_M = 15 // manual edge endpoints must be this close to a raw node
const PIN_TOL_M = 60 // pinned places must be this close to a raw road node

const WALKABLE = new Set([
  'residential',
  'living_street',
  'service',
  'unclassified',
  'path',
  'tertiary',
  'tertiary_link',
])

const { elements } = JSON.parse(readFileSync('src/data/campus_raw.json', 'utf8'))
const ring = JSON.parse(readFileSync('src/data/campus_boundary.json', 'utf8'))

const osmNodes = new Map()
for (const element of elements) {
  if (element.type === 'node') osmNodes.set(element.id, element)
}

// 1) Full raw walkable graph (no clipping)
const raw = new Graph()
for (const way of elements) {
  if (way.type !== 'way' || !WALKABLE.has(way.tags?.highway)) continue
  for (let i = 0; i < way.nodes.length - 1; i++) {
    const a = osmNodes.get(way.nodes[i])
    const b = osmNodes.get(way.nodes[i + 1])
    if (!a || !b) continue
    const u = raw.addNode(a.id, a.lat, a.lon)
    const v = raw.addNode(b.id, b.lat, b.lon)
    raw.addEdge(u, v, haversine(a.lat, a.lon, b.lat, b.lon))
  }
}

// 2) Seeds: nodes inside the campus polygon
const seeds = []
raw.nodes.forEach((node, index) => {
  if (pointInPolygon(node.lat, node.lon, ring)) seeds.push(index)
})

// 3) Road distance from the seeds, up to REACH_M
const { dist } = dijkstra(raw, seeds, REACH_M)

// 4) Selected graph `g`: a subset of the raw graph
const g = new Graph()
const newIndex = new Array(raw.size).fill(-1) // raw index -> g index
const rawOf = [] // g index -> raw index

// Adds a raw node to g (if missing) and connects it to neighbours already in g.
const ensureNode = rawIndex => {
  if (newIndex[rawIndex] !== -1) return newIndex[rawIndex]
  const node = raw.nodes[rawIndex]
  const index = g.addNode(node.osmId, node.lat, node.lon)
  newIndex[rawIndex] = index
  rawOf[index] = rawIndex
  for (const { to, weight } of raw.neighbors(rawIndex)) {
    if (newIndex[to] !== -1) g.addEdge(index, newIndex[to], weight)
  }
  return index
}

raw.nodes.forEach((_, index) => {
  if (dist[index] <= REACH_M) ensureNode(index)
})

function nearestRaw(lat, lon) {
  let best = -1
  let bestDistance = Infinity
  raw.nodes.forEach((node, index) => {
    const distance = haversine(lat, lon, node.lat, node.lon)
    if (distance < bestDistance) {
      bestDistance = distance
      best = index
    }
  })
  return { index: best, dist: bestDistance }
}

// 4b) Hand-verified roads (manual_edges.json)
if (existsSync('src/data/manual_edges.json')) {
  const manualEdges = JSON.parse(readFileSync('src/data/manual_edges.json', 'utf8'))
  for (const edge of manualEdges) {
    const a = nearestRaw(...edge.a)
    const b = nearestRaw(...edge.b)
    if (a.dist > SNAP_TOL_M || b.dist > SNAP_TOL_M) {
      console.log(
        `manual edge SKIPPED (node too far: ${Math.round(a.dist)} m / ${Math.round(b.dist)} m): ${edge.note}`
      )
      continue
    }
    const u = ensureNode(a.index)
    const v = ensureNode(b.index)
    const nodeA = raw.nodes[a.index]
    const nodeB = raw.nodes[b.index]
    const length = haversine(nodeA.lat, nodeA.lon, nodeB.lat, nodeB.lon)
    g.addEdge(u, v, length)
    console.log(`manual edge added (${Math.round(length)} m): ${edge.note}`)
  }
}

// 4c) Pinned places (e.g. gates): force their nearest raw node into the graph.
// The bridging step below then joins it to the main graph by the shortest path.
if (existsSync('src/data/places.source.json')) {
  const placesSource = JSON.parse(readFileSync('src/data/places.source.json', 'utf8'))
  for (const place of placesSource.filter(item => item.pin)) {
    const target = place.entry ?? place.pos
    const { index, dist: distance } = nearestRaw(target[0], target[1])
    if (distance > PIN_TOL_M) {
      console.log(`pin SKIPPED (nearest raw road is ${Math.round(distance)} m away): ${place.name}`)
      continue
    }
    ensureNode(index)
    console.log(`pin: ${place.name} (road ${Math.round(distance)} m away)`)
  }
}

// 5) Bridge leftover components to the main one through the raw network
const failed = new Set() // g nodes whose component could not be bridged
while (true) {
  const { comp, count } = connectedComponents(g)
  if (count === 1) break

  const sizes = new Array(count).fill(0)
  comp.forEach(c => sizes[c]++)
  const main = sizes.indexOf(Math.max(...sizes))

  // A non-main component that has not been tried yet
  const startNode = comp.findIndex((c, index) => c !== main && !failed.has(index))
  if (startNode === -1) break
  const target = comp[startNode]

  const members = []
  comp.forEach((c, index) => {
    if (c === target) members.push(index)
  })

  // Dijkstra over the raw network from every node of this component
  const { dist: rawDist, parent } = dijkstra(raw, members.map(index => rawOf[index]))

  // Closest node of the main component
  let bestRaw = -1
  let bestDistance = Infinity
  comp.forEach((c, index) => {
    if (c === main && rawDist[rawOf[index]] < bestDistance) {
      bestDistance = rawDist[rawOf[index]]
      bestRaw = rawOf[index]
    }
  })

  if (bestRaw === -1 || bestDistance > MAX_BRIDGE_M) {
    members.forEach(index => failed.add(index))
    console.log(
      `component (size ${members.length}) not joined: ` +
        (bestRaw === -1 ? 'no path in the raw network' : `path is ${Math.round(bestDistance)} m, over the limit`)
    )
    continue
  }

  // Walk back: bestRaw -> parent -> ... -> a node of the small component
  let current = bestRaw
  while (parent[current] !== -1) {
    ensureNode(current)
    ensureNode(parent[current])
    current = parent[current]
  }
  console.log(`component (size ${members.length}) joined by a ${Math.round(bestDistance)} m path`)
}

// 6) Split long edges into short segments.
// Edges are straight lines between OSM nodes, so the inserted nodes lie exactly on the
// existing roads: route geometry and total distance stay the same, but places can now
// snap to a node a few metres away instead of a distant corner node.
function subdivide(source, maxLength) {
  const out = new Graph()
  const indexOf = source.nodes.map(node => out.addNode(node.osmId, node.lat, node.lon))

  source.adj.forEach((neighbors, u) => {
    for (const { to: v, weight } of neighbors) {
      if (u > v) continue // handle each undirected edge once
      const parts = Math.max(1, Math.ceil(weight / maxLength))
      const a = source.nodes[u]
      const b = source.nodes[v]
      let previous = indexOf[u]
      for (let k = 1; k < parts; k++) {
        const t = k / parts
        const middle = out.addNode(
          `${a.osmId}>${b.osmId}#${k}`,
          a.lat + (b.lat - a.lat) * t,
          a.lon + (b.lon - a.lon) * t
        )
        out.addEdge(previous, middle, weight / parts)
        previous = middle
      }
      out.addEdge(previous, indexOf[v], weight / parts)
    }
  })
  return out
}

const finalGraph = subdivide(g, MAX_SEGMENT_M)

// 7) Final statistics and output file
const { comp, count } = connectedComponents(finalGraph)
const sizes = new Array(count).fill(0)
for (const c of comp) sizes[c]++

const edges = []
finalGraph.adj.forEach((neighbors, u) => {
  for (const { to, weight } of neighbors) {
    if (u < to) edges.push([u, to, Math.round(weight * 10) / 10])
  }
})

const inside = finalGraph.nodes.map(node => pointInPolygon(node.lat, node.lon, ring))

writeFileSync(
  'src/data/graph.json',
  JSON.stringify({ nodes: finalGraph.nodes.map(node => [node.lat, node.lon]), edges, comp, inside })
)

console.log('---')
console.log('reach (m)             :', REACH_M)
console.log('max segment (m)       :', MAX_SEGMENT_M)
console.log('nodes                 :', finalGraph.size)
console.log('nodes outside polygon :', inside.filter(value => !value).length)
console.log('edges                 :', edges.length)
console.log('components            :', count)
console.log('component sizes       :', [...sizes].sort((a, b) => b - a).slice(0, 6))