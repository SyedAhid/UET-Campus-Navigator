import { readFileSync } from 'node:fs'
import { haversine } from '../src/core/haversine.js'
import { pointInPolygon } from '../src/core/geometry.js'

const graph = JSON.parse(readFileSync('src/data/graph.json', 'utf8'))
const { elements } = JSON.parse(readFileSync('src/data/campus_raw.json', 'utf8'))
const ring = JSON.parse(readFileSync('src/data/campus_boundary.json', 'utf8'))

// Campus ki jagahein: boundary ke andar, ya naam mein "gat" (gate)
const places = elements.filter(
  e =>
    e.type === 'node' &&
    e.tags?.name &&
    (pointInPolygon(e.lat, e.lon, ring) || /gat/i.test(e.tags.name))
)

function nearestNode(lat, lon) {
  let best = -1
  let bestD = Infinity
  graph.nodes.forEach(([la, lo], i) => {
    const d = haversine(lat, lon, la, lo)
    if (d < bestD) {
      bestD = d
      best = i
    }
  })
  return { index: best, dist: bestD }
}

// 1) Components
console.log('=== Components ===')
const compIds = [...new Set(graph.comp)]
const compRows = compIds.map(c => {
  const idx = graph.comp.map((x, i) => (x === c ? i : -1)).filter(i => i >= 0)
  const lat = idx.reduce((s, i) => s + graph.nodes[i][0], 0) / idx.length
  const lon = idx.reduce((s, i) => s + graph.nodes[i][1], 0) / idx.length

  // is tukre ke qareeb kaun si jagah hai
  let near = ''
  let nearD = Infinity
  for (const p of places) {
    const d = haversine(lat, lon, p.lat, p.lon)
    if (d < nearD) {
      nearD = d
      near = p.tags.name
    }
  }
  return {
    comp: c,
    nodes: idx.length,
    lat: +lat.toFixed(5),
    lon: +lon.toFixed(5),
    nearest_place: near,
    dist_m: Math.round(nearD),
  }
})
console.table(compRows)

// 2) Snap preview
console.log('=== Snap preview ===')
console.table(
  places.map(p => {
    const { index, dist } = nearestNode(p.lat, p.lon)
    return {
      place: p.tags.name,
      node: index,
      comp: graph.comp[index],
      dist_m: Math.round(dist),
    }
  })
)