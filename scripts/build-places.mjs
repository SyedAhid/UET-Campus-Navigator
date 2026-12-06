import { readFileSync, writeFileSync } from 'node:fs'
import { nearestNode } from '../src/core/nearest.js'

const graph = JSON.parse(readFileSync('src/data/graph.json', 'utf8'))
const source = JSON.parse(readFileSync('src/data/places.source.json', 'utf8'))

const WARN_M = 100 // is se door ho to khabardar karo

const ids = new Set()
const places = source.map(p => {
  if (ids.has(p.id)) throw new Error('duplicate id: ' + p.id)
  ids.add(p.id)

  const target = p.entry ?? p.pos // entry ho to wahi, warna pos
  const { index, dist } = nearestNode(graph.nodes, target[0], target[1])
  return { ...p, node: index, snap_m: Math.round(dist), comp: graph.comp[index] }
})

writeFileSync('src/data/places.json', JSON.stringify(places, null, 2))

console.table(
  places.map(p => ({ name: p.name, category: p.category, node: p.node, snap_m: p.snap_m, comp: p.comp }))
)

const far = places.filter(p => p.snap_m > WARN_M)
if (far.length) {
  console.log(`\n${WARN_M} m se door: ${far.map(p => p.name).join(', ')}  (inhein "entry" do)`)
}