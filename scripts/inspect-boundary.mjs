import { readFileSync } from 'node:fs'
import { haversine } from '../src/core/haversine.js'

const { elements } = JSON.parse(readFileSync('src/data/campus_raw.json', 'utf8'))

const nodes = new Map()
for (const e of elements) {
  if (e.type === 'node') nodes.set(e.id, e)
}

// naam wale ways jo sadak nahi hain (outline/building/area)
const candidates = elements.filter(
  e => e.type === 'way' && e.tags?.name && !e.tags.highway
)

for (const w of candidates) {
  const pts = w.nodes.map(id => nodes.get(id)).filter(Boolean)
  if (pts.length === 0) continue

  const lats = pts.map(p => p.lat)
  const lons = pts.map(p => p.lon)
  const minLat = Math.min(...lats), maxLat = Math.max(...lats)
  const minLon = Math.min(...lons), maxLon = Math.max(...lons)

  console.log('-----')
  console.log('name   :', w.tags.name)
  console.log('tags   :', JSON.stringify(w.tags))
  console.log('nodes  :', w.nodes.length, '| closed:', w.nodes[0] === w.nodes[w.nodes.length - 1])
  console.log('bbox   :', { minLat, maxLat, minLon, maxLon })
  console.log('height :', Math.round(haversine(minLat, minLon, maxLat, minLon)), 'm')
  console.log('width  :', Math.round(haversine(minLat, minLon, minLat, maxLon)), 'm')
}