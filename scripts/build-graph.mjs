import { readFileSync, writeFileSync ,existsSync } from 'node:fs'
import { Graph } from '../src/core/Graph.js'
import { connectedComponents } from '../src/core/components.js'
import { dijkstra } from '../src/core/dijkstra.js'
import { haversine } from '../src/core/haversine.js'
import { pointInPolygon } from '../src/core/geometry.js'

// istemal: node scripts/build-graph.mjs [reach_m]
const REACH_M = Number(process.argv[2] ?? 100) // campus ke aas paas ka chhota daira (gate stubs)
const MAX_BRIDGE_M = 500                       // is se lamba raasta jodna nahi

const WALKABLE = new Set([
  'residential', 'living_street', 'service',
  'unclassified', 'path', 'tertiary', 'tertiary_link',
])

const { elements } = JSON.parse(readFileSync('src/data/campus_raw.json', 'utf8'))
const ring = JSON.parse(readFileSync('src/data/campus_boundary.json', 'utf8'))

const osmNodes = new Map()
for (const e of elements) {
  if (e.type === 'node') osmNodes.set(e.id, e)
}

// 1) Poora raw walkable graph (koi clipping nahi)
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

// 2) Seeds: jo nodes campus polygon ke andar hain
const seeds = []
raw.nodes.forEach((n, i) => {
  if (pointInPolygon(n.lat, n.lon, ring)) seeds.push(i)
})

// 3) Seeds se sadkon ke raaste REACH_M tak
const { dist } = dijkstra(raw, seeds, REACH_M)

// 4) Final graph g: raw ke nodes ka ek hissa
const g = new Graph()
const newIndex = new Array(raw.size).fill(-1) // raw index -> g index
const rawOf = []                              // g index -> raw index

// raw ka node g mein daalo (pehle se ho to wahi index), aur g ke maujooda padosiyon se jodo
const ensureNode = r => {
  if (newIndex[r] !== -1) return newIndex[r]
  const n = raw.nodes[r]
  const idx = g.addNode(n.osmId, n.lat, n.lon)
  newIndex[r] = idx
  rawOf[idx] = r
  for (const { to, weight } of raw.neighbors(r)) {
    if (newIndex[to] !== -1) g.addEdge(idx, newIndex[to], weight)
  }
  return idx
}

raw.nodes.forEach((_, i) => {
  if (dist[i] <= REACH_M) ensureNode(i)
})
// 4b) Haath se verify kiye hue raaste (manual_edges.json)
const SNAP_TOL_M = 15

function nearestRaw(lat, lon) {
  let best = -1
  let bestD = Infinity
  raw.nodes.forEach((n, i) => {
    const d = haversine(lat, lon, n.lat, n.lon)
    if (d < bestD) {
      bestD = d
      best = i
    }
  })
  return { index: best, dist: bestD }
}

if (existsSync('src/data/manual_edges.json')) {
  const manual = JSON.parse(readFileSync('src/data/manual_edges.json', 'utf8'))
  for (const m of manual) {
    const a = nearestRaw(...m.a)
    const b = nearestRaw(...m.b)
    if (a.dist > SNAP_TOL_M || b.dist > SNAP_TOL_M) {
      console.log(`manual edge SKIP (node door hai: ${Math.round(a.dist)} m / ${Math.round(b.dist)} m): ${m.note}`)
      continue
    }
    const u = ensureNode(a.index)
    const v = ensureNode(b.index)
    const na = raw.nodes[a.index]
    const nb = raw.nodes[b.index]
    const len = haversine(na.lat, na.lon, nb.lat, nb.lon)
    g.addEdge(u, v, len)
    console.log(`manual edge lagi (${Math.round(len)} m): ${m.note}`)
  }
}
// 4c) Pinned jagahein (jaise gates): inke qareebi raw node ko graph mein zaroor rakho.
// Phir neeche ki bridging usay sab se chhote raaste se bare graph se jor degi.
const PIN_TOL_M = 60

if (existsSync('src/data/places.source.json')) {
  const placesSrc = JSON.parse(readFileSync('src/data/places.source.json', 'utf8'))
  for (const p of placesSrc.filter(x => x.pin)) {
    const target = p.entry ?? p.pos
    const { index, dist } = nearestRaw(target[0], target[1])
    if (dist > PIN_TOL_M) {
      console.log(`pin SKIP (raw sadak ${Math.round(dist)} m door): ${p.name}`)
      continue
    }
    ensureNode(index)
    console.log(`pin: ${p.name} (sadak ${Math.round(dist)} m door)`)
  }
}
// 5) Bache hue toote components ko raw network ke sab se chhote raaste se jodo
const failed = new Set() // jin g-nodes ke component ka raasta nahi mila
while (true) {
  const { comp, count } = connectedComponents(g)
  if (count === 1) break

  const sizes = new Array(count).fill(0)
  comp.forEach(c => sizes[c]++)
  const main = sizes.indexOf(Math.max(...sizes))

  // koi aisa non-main component jis par abhi koshish nahi hui
  const startNode = comp.findIndex((c, i) => c !== main && !failed.has(i))
  if (startNode === -1) break
  const target = comp[startNode]

  const members = []
  comp.forEach((c, i) => {
    if (c === target) members.push(i)
  })

  // is component ke saare nodes se raw network mein Dijkstra
  const { dist: d2, parent } = dijkstra(raw, members.map(i => rawOf[i]))

  // bare component ka sab se qareebi node
  let bestRaw = -1
  let bestDist = Infinity
  comp.forEach((c, i) => {
    if (c === main && d2[rawOf[i]] < bestDist) {
      bestDist = d2[rawOf[i]]
      bestRaw = rawOf[i]
    }
  })

  if (bestRaw === -1 || bestDist > MAX_BRIDGE_M) {
    members.forEach(i => failed.add(i))
    console.log(
      `component (size ${members.length}) nahi juda: ` +
        (bestRaw === -1 ? 'raw network mein raasta nahi' : `raasta ${Math.round(bestDist)} m, hadd se lamba`)
    )
    continue
  }

  // raasta wapas chalo: bestRaw -> parent -> ... -> chhote component ka koi node
  let cur = bestRaw
  while (parent[cur] !== -1) {
    ensureNode(cur)
    ensureNode(parent[cur])
    cur = parent[cur]
  }
  console.log(`component (size ${members.length}) ko ${Math.round(bestDist)} m ke raaste se jora`)
}

// 6) Final stats aur file
const { comp, count } = connectedComponents(g)
const sizes = new Array(count).fill(0)
for (const c of comp) sizes[c]++

const edges = []
g.adj.forEach((list, u) => {
  for (const { to, weight } of list) {
    if (u < to) edges.push([u, to, Math.round(weight * 10) / 10])
  }
})

const inside = g.nodes.map(n => pointInPolygon(n.lat, n.lon, ring))

writeFileSync(
  'src/data/graph.json',
  JSON.stringify({ nodes: g.nodes.map(n => [n.lat, n.lon]), edges, comp, inside })
)

console.log('---')
console.log('reach (m)             :', REACH_M)
console.log('nodes                 :', g.size)
console.log('nodes outside polygon :', inside.filter(x => !x).length)
console.log('edges                 :', edges.length)
console.log('components            :', count)
console.log('component sizes       :', [...sizes].sort((a, b) => b - a).slice(0, 6))