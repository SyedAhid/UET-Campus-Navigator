import { readFileSync } from 'node:fs'
import { haversine } from '../src/core/haversine.js'

const graph = JSON.parse(readFileSync('src/data/graph.json', 'utf8'))

// har component ka size, aur sab se bara wala
const sizes = {}
for (const c of graph.comp) sizes[c] = (sizes[c] || 0) + 1
const mainComp = Number(Object.keys(sizes).sort((a, b) => sizes[b] - sizes[a])[0])

const fmt = ([lat, lon]) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`
const rows = []

for (const c of Object.keys(sizes).map(Number)) {
  if (c === mainComp) continue

  const members = []
  graph.comp.forEach((ci, i) => {
    if (ci === c) members.push(i)
  })

  // chhote tukre ka koi bhi node <-> bare component ka koi bhi node: sab se kam doori
  let best = { dist: Infinity, small: -1, main: -1 }
  for (const i of members) {
    graph.comp.forEach((cj, j) => {
      if (cj !== mainComp) return
      const d = haversine(...graph.nodes[i], ...graph.nodes[j])
      if (d < best.dist) best = { dist: d, small: i, main: j }
    })
  }

  rows.push({
    comp: c,
    nodes: sizes[c],
    gap_m: Math.round(best.dist),
    small_node: fmt(graph.nodes[best.small]),
    main_node: fmt(graph.nodes[best.main]),
  })

  console.log(`--- component ${c} ke saare nodes ---`)
  console.log(members.map(i => fmt(graph.nodes[i])).join('\n'))
}

console.log('=== Gap report (bare component se sab se kam doori) ===')
console.table(rows)