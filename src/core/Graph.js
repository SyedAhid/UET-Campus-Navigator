export class Graph {
  constructor() {
    this.nodes = []            // index -> { osmId, lat, lon }
    this.adj = []              // index -> [{ to, weight }]
    this.indexOf = new Map()   // osmId -> index (baad mein apni HashTable se badal sakte ho)
  }

  // OSM node ko graph mein daalo; pehle se ho to wahi index wapas
  addNode(osmId, lat, lon) {
    if (this.indexOf.has(osmId)) return this.indexOf.get(osmId)
    const idx = this.nodes.length
    this.nodes.push({ osmId, lat, lon })
    this.adj.push([])
    this.indexOf.set(osmId, idx)
    return idx
  }

  // do-tarfa raasta (paidal dono taraf chal sakta hai)
  addEdge(u, v, weight) {
    if (u === v) return
    if (this.adj[u].some(e => e.to === v)) return   // duplicate nahi
    this.adj[u].push({ to: v, weight })
    this.adj[v].push({ to: u, weight })
  }

  get size() {
    return this.nodes.length
  }

  neighbors(u) {
    return this.adj[u]
  }
}