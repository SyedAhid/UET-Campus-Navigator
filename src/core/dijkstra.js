import { MinHeap } from './MinHeap.js'

// sources: [index, ...]   maxDist: cutoff (Infinity = koi hadd nahi)
// log: animation ke liye events ki list (optional)
// target: ye node milte hi ruk jao (-1 = poora chalao)
export function dijkstra(graph, sources, maxDist = Infinity, log = null, target = -1) {
  const dist = new Array(graph.size).fill(Infinity)
  const parent = new Array(graph.size).fill(-1)
  const pq = new MinHeap()

  for (const s of sources) {
    dist[s] = 0
    pq.push(s, 0)
  }

  while (!pq.isEmpty()) {
    const { vertex: u, dist: d } = pq.pop()
    if (d > dist[u]) continue // purani (stale) entry

    if (log) {
      log.push({
        type: 'visit',
        node: u,
        dist: d,
        heapSize: pq.size,
        // heap ke sab se chhote (valid) entries
        top: pq
          .snapshot(5)
          .filter(e => e.dist === dist[e.vertex])
          .map(e => ({ node: e.vertex, dist: e.dist })),
      })
    }
    if (u === target) break // manzil mil gayi, uski doori ab final hai

    for (const { to, weight } of graph.neighbors(u)) {
      const nd = d + weight
      if (nd <= maxDist && nd < dist[to]) {
        if (log) log.push({ type: 'relax', from: u, node: to, old: dist[to], dist: nd })
        dist[to] = nd
        parent[to] = u
        pq.push(to, nd)
      }
    }
  }
  return { dist, parent }
}
// parent array se start se end tak ka raasta (node indexes ki list)
export function reconstructPath(parent, end) {
  const path = []
  for (let cur = end; cur !== -1; cur = parent[cur]) path.push(cur)
  return path.reverse()
}