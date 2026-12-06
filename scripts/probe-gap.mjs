// istemal: node scripts/probe-gap.mjs <lat> <lon> [radius_m]
import { readFileSync } from 'node:fs'
import { haversine } from '../src/core/haversine.js'
import { pointInPolygon } from '../src/core/geometry.js'

const [latArg, lonArg, radiusArg = '80'] = process.argv.slice(2)
const center = [Number(latArg), Number(lonArg)]
const R = Number(radiusArg)

const { elements } = JSON.parse(readFileSync('src/data/campus_raw.json', 'utf8'))
const ring = JSON.parse(readFileSync('src/data/campus_boundary.json', 'utf8'))

const nodes = new Map()
for (const e of elements) {
  if (e.type === 'node') nodes.set(e.id, e)
}

const rows = []
for (const w of elements) {
  if (w.type !== 'way' || !w.tags?.highway) continue

  const pts = w.nodes.map(id => nodes.get(id)).filter(Boolean)
  const near = pts.filter(p => haversine(center[0], center[1], p.lat, p.lon) <= R)
  if (near.length === 0) continue

  rows.push({
    way: w.id,
    highway: w.tags.highway,
    name: w.tags.name || '',
    access: w.tags.access || '',
    nodes: pts.length,
    near_nodes: near.length,
    inside_nodes: pts.filter(p => pointInPolygon(p.lat, p.lon, ring)).length,
  })
}

console.log(`Ways within ${R} m of ${center.join(', ')}:`)
console.table(rows)