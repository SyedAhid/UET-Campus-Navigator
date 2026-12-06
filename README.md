# UET Campus Navigator

Interactive campus map of UET Taxila with search, shortest-path routing and a
step-by-step algorithm visualiser. Built with React, Vite and Leaflet.

## Features
- Place search with autocomplete (own Trie): name, alias or category
- Shortest walking route between any two places (own Dijkstra and A*)
- Animated algorithm replay: visited nodes, relaxations, heap contents
- Dijkstra vs A* visited-node comparison

## Data structures and algorithms (all hand-written, in `src/core`)
| Part | File |
|---|---|
| Graph (adjacency list) | `Graph.js` |
| Min-Heap (priority queue) | `MinHeap.js` |
| Dijkstra, multi-source with cutoff | `dijkstra.js` |
| A* with Haversine heuristic | `astar.js` |
| Trie prefix search | `Trie.js`, `search.js` |
| BFS connected components | `components.js` |
| Haversine, point-in-polygon, point-to-segment | `haversine.js`, `geometry.js` |

## Data pipeline (`scripts/`)
OpenStreetMap (Overpass) -> campus boundary polygon -> walkable road graph
(road-distance reach + shortest-path bridging + manual edges) -> places snapped to graph nodes.

    npm run data:rebuild   # graph.json + places.json from the saved raw data

## Run locally
    npm install
    npm run dev

## Credits
Map tiles and road data © OpenStreetMap contributors (ODbL).