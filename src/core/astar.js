import { MinHeap } from './MinHeap.js'
import { haversine } from './haversine.js'

// A*: heap ki priority f = g + h
//   g = start se ab tak ki sadak ki doori, h = manzil tak seedhi lakeer (andaza)
export function astar(graph, source, target, log = null) {
  const goal = graph.nodes[target]
  const h = i => haversine(graph.nodes[i].lat, graph.nodes[i].lon, goal.lat, goal.lon)

  const g = new Array(graph.size).fill(Infinity)
  const parent = new Array(graph.size).fill(-1)
  const pq = new MinHeap()

  g[source] = 0
  pq.push(source, h(source))

  while (!pq.isEmpty()) {
    const { vertex: u, dist: f } = pq.pop()
    if (f > g[u] + h(u)) continue // purani (stale) entry

    if (log) {
      log.push({
        type: 'visit',
        node: u,
        dist: g[u],
        heapSize: pq.size,
        top: pq
          .snapshot(5)
          .filter(e => e.dist === g[e.vertex] + h(e.vertex))
          .map(e => ({ node: e.vertex, dist: g[e.vertex] })),
      })
    }
    if (u === target) break

    for (const { to, weight } of graph.neighbors(u)) {
      const ng = g[u] + weight
      if (ng < g[to]) {
        if (log) log.push({ type: 'relax', from: u, node: to, old: g[to], dist: ng })
        g[to] = ng
        parent[to] = u
        pq.push(to, ng + h(to))
      }
    }
  }
  return { dist: g, parent }
}