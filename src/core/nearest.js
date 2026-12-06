import { haversine } from './haversine.js'

// nodes: [[lat, lon], ...]  (graph.json ka nodes array)
// Linear scan: O(N). Baad mein KD-tree se tez kar sakte hain.
export function nearestNode(nodes, lat, lon) {
  let best = -1
  let bestD = Infinity
  for (let i = 0; i < nodes.length; i++) {
    const d = haversine(lat, lon, nodes[i][0], nodes[i][1])
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  return { index: best, dist: bestD }
}