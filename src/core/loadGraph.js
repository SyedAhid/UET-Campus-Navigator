import { Graph } from './Graph.js'

// graph.json -> Graph object (browser mein bhi wohi class jo scripts mein thi)
export function loadGraph(json) {
  const g = new Graph()
  json.nodes.forEach(([lat, lon], i) => g.addNode(i, lat, lon)) // osmId ki jagah index
  json.edges.forEach(([u, v, w]) => g.addEdge(u, v, w))
  return g
}