import { dijkstra, reconstructPath } from './dijkstra.js'

// from, to: places.json ki entries (jin mein node aur snap_m hain)
export function findRoute(graph, from, to) {
  const { dist, parent } = dijkstra(graph, [from.node], Infinity, null, to.node)
  if (dist[to.node] === Infinity) return null // raasta nahi

  return {
    nodes: reconstructPath(parent, to.node), // graph ke node indexes
    roadMeters: dist[to.node],
    extraMeters: from.snap_m + to.snap_m,    // imarat <-> sadak (seedhi lakeer)
  }
}