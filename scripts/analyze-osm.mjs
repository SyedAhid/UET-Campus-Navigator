import { readFileSync } from 'node:fs'
import { haversine } from '../src/core/haversine.js'

const CENTER = [33.766944, 72.824444]
const { elements } = JSON.parse(readFileSync('src/data/campus_raw.json', 'utf8'))

// node id -> [lat, lon]
const nodes = new Map()
for (const e of elements) {
  if (e.type === 'node') nodes.set(e.id, [e.lat, e.lon])
}

// 1) Kis qism ki sadkain kitni hain
const types = {}
for (const e of elements) {
  if (e.type === 'way' && e.tags?.highway) {
    types[e.tags.highway] = (types[e.tags.highway] || 0) + 1
  }
}
console.log('Highway types:')
console.table(types)

// 2) Naam wali cheezein: kahan hain aur center se kitni door
function position(e) {
  if (e.type === 'node') return [e.lat, e.lon]
  if (e.type === 'way') return nodes.get(e.nodes[0])
  return null
}

const rows = []
for (const e of elements) {
  if (!e.tags?.name) continue
  const p = position(e)
  rows.push({
    type: e.type,
    name: e.tags.name,
    kind: e.tags.highway || e.tags.building || e.tags.amenity || e.tags.leisure || '',
    dist_m: p ? Math.round(haversine(CENTER[0], CENTER[1], p[0], p[1])) : null,
  })
}
rows.sort((a, b) => (a.dist_m ?? 1e9) - (b.dist_m ?? 1e9))
console.log('Named features (center se doori ke hisab se):')
console.table(rows)