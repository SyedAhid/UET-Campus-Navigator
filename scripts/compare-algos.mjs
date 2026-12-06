import { readFileSync } from 'node:fs'
import { loadGraph } from '../src/core/loadGraph.js'
import { dijkstra } from '../src/core/dijkstra.js'
import { astar } from '../src/core/astar.js'

const graph = loadGraph(JSON.parse(readFileSync('src/data/graph.json', 'utf8')))
const places = JSON.parse(readFileSync('src/data/places.json', 'utf8'))

const visits = log => log.filter(e => e.type === 'visit').length

let pairs = 0
let mismatches = 0
let sumD = 0
let sumA = 0

for (const a of places) {
  for (const b of places) {
    if (a.id === b.id) continue
    const logD = []
    const logA = []
    const d = dijkstra(graph, [a.node], Infinity, logD, b.node).dist[b.node]
    const s = astar(graph, a.node, b.node, logA).dist[b.node]

    pairs++
    if (Math.abs(d - s) > 1) {
      mismatches++
      console.log('MISMATCH', a.name, '->', b.name, Math.round(d), Math.round(s))
    }
    sumD += visits(logD)
    sumA += visits(logA)
  }
}

console.log('jode (pairs)       :', pairs)
console.log('farq wale jode     :', mismatches)
console.log('ausat visited nodes: Dijkstra', (sumD / pairs).toFixed(1), '| A*', (sumA / pairs).toFixed(1))