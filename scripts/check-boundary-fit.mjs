import { readFileSync } from 'node:fs'
import { pointInPolygon } from '../src/core/geometry.js'

const { elements } = JSON.parse(readFileSync('src/data/campus_raw.json', 'utf8'))
const ring = JSON.parse(readFileSync('src/data/campus_boundary.json', 'utf8'))

const nodes = new Map()
for (const e of elements) {
  if (e.type === 'node') nodes.set(e.id, e)
}

const isInside = id => {
  const n = nodes.get(id)
  return n ? pointInPolygon(n.lat, n.lon, ring) : false
}

// 1) Naam wali jagahein: andar ya bahar?
console.log('=== Places ===')
const places = elements.filter(e => e.type === 'node' && e.tags?.name)
console.table(
  places.map(p => ({
    name: p.tags.name,
    inside: pointInPolygon(p.lat, p.lon, ring),
  }))
)

// 2) Sadkain: poori andar / beech mein / poori bahar
console.log('=== Roads by type ===')
const stats = {}
for (const w of elements) {
  if (w.type !== 'way' || !w.tags?.highway) continue

  const flags = w.nodes.map(isInside)
  const count = flags.filter(Boolean).length
  const kind = count === 0 ? 'outside' : count === flags.length ? 'inside' : 'crossing'

  const type = w.tags.highway
  stats[type] ??= { inside: 0, crossing: 0, outside: 0 }
  stats[type][kind]++
}
console.table(stats)