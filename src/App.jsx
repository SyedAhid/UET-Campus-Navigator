import { useCallback, useEffect, useMemo, useState } from 'react'
import CampusMap from './CampusMap'
import Legend from './Legend'
import { useAnimation } from './useAnimation.js'
import { categoryLabel } from './uiConfig.js'
import { dijkstra } from './core/dijkstra.js'
import { astar } from './core/astar.js'
import { buildSearchIndex, searchPlaces } from './core/search.js'
import { loadGraph } from './core/loadGraph.js'
import { findRoute } from './core/route.js'
import graphJson from './data/graph.json'
import places from './data/places.json'
import appLogo from './assets/app-logo.svg'
import './index.css'

const graph = loadGraph(graphJson)
const searchIndex = buildSearchIndex(places)
const WALK_METERS_PER_MINUTE = 80

// Built-in sort for now; to be replaced with the project's own merge sort.
const sortedPlaces = [...places].sort((a, b) => a.name.localeCompare(b.name))

const placesById = new Map(places.map(place => [place.id, place]))
const findPlace = id => placesById.get(id)

// Optional UET logo: drop a file named uet-logo.(png|svg|jpg|webp) into src/assets to enable it.
const uetLogo = Object.values(
  import.meta.glob('./assets/uet-logo.{png,svg,jpg,jpeg,webp}', { eager: true, import: 'default' })
)[0]

// Converts one algorithm log event into a human-readable sentence.
function describeStep(event) {
  if (!event) return 'Ready to start.'
  if (event.type === 'visit') {
    return `Node #${event.node} removed from the heap (distance so far: ${Math.round(event.dist)} m). Now checking its neighbours.`
  }
  const previous = event.old === Infinity ? '∞' : `${Math.round(event.old)} m`
  return `Node #${event.node}: ${previous} → ${Math.round(event.dist)} m (better path found via node #${event.from}).`
}

function App() {
  const anim = useAnimation()

  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [focusPos, setFocusPos] = useState(null)
  const [startId, setStartId] = useState('')
  const [endId, setEndId] = useState('')
  const [algo, setAlgo] = useState('dijkstra')
  const [showGraph, setShowGraph] = useState(false)

  const results = useMemo(() => searchPlaces(searchIndex, places, query), [query])
  const showNoResults = isOpen && query.trim() !== '' && results.length === 0

  // Search selection: set the destination, and move the map there if no start is chosen yet.
  const choose = place => {
    if (!place) return
    setQuery(place.name)
    setIsOpen(false)
    setEndId(place.id)
    setFocusPos(startId ? null : [...place.pos])
  }

  const handleSearchKeyDown = event => {
    if (event.key === 'Escape') {
      setIsOpen(false)
      return
    }
    if (event.key === 'Enter') {
      choose(results[activeIndex] ?? results[0])
      return
    }
    if (!results.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIsOpen(true)
      setActiveIndex(index => Math.min(index + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex(index => Math.max(index - 1, 0))
    }
  }

  // Marker click: first click sets the start, second sets the destination, third starts over.
  const pickFromMap = useCallback(
    id => {
      if (!startId || endId) {
        setStartId(id)
        setEndId('')
      } else {
        setEndId(id)
      }
    },
    [startId, endId]
  )

  const route = useMemo(() => {
    const from = findPlace(startId)
    const to = findPlace(endId)
    if (!from || !to || from.id === to.id) return null
    return findRoute(graph, from, to)
  }, [startId, endId])

  const routeCoords = useMemo(
    () => (route ? route.nodes.map(index => graphJson.nodes[index]) : null),
    [route]
  )

  const totalMeters = route ? route.roadMeters + route.extraMeters : 0
  const walkMinutes = Math.max(1, Math.round(totalMeters / WALK_METERS_PER_MINUTE))

  // Runs both algorithms silently to compare how many nodes each one visits.
  const comparison = useMemo(() => {
    const from = findPlace(startId)
    const to = findPlace(endId)
    if (!from || !to || from.id === to.id) return null

    const dijkstraLog = []
    const astarLog = []
    const dijkstraDist = dijkstra(graph, [from.node], Infinity, dijkstraLog, to.node).dist[to.node]
    const astarDist = astar(graph, from.node, to.node, astarLog).dist[to.node]
    const countVisits = log => log.filter(event => event.type === 'visit').length

    return {
      dijkstra: countVisits(dijkstraLog),
      astar: countVisits(astarLog),
      sameDistance: Math.abs(dijkstraDist - astarDist) < 1,
    }
  }, [startId, endId])

  const runAnimation = () => {
    const from = findPlace(startId)
    const to = findPlace(endId)
    if (!from || !to || from.id === to.id) return
    const log = []
    if (algo === 'astar') astar(graph, from.node, to.node, log)
    else dijkstra(graph, [from.node], Infinity, log, to.node)
    anim.load(log)
  }

  // Clear any old animation when the route inputs change.
  useEffect(() => {
    anim.clear()
  }, [startId, endId, algo, anim.clear])

  // Derive visited nodes, explored edges and the latest visit from the events shown so far.
  const view = useMemo(() => {
    const shown = anim.steps.slice(0, anim.idx)
    const visited = []
    const explored = []
    let lastVisit = null
    for (const event of shown) {
      if (event.type === 'visit') {
        visited.push(event.node)
        lastVisit = event
      } else {
        explored.push([event.from, event.node])
      }
    }
    return { visited, explored, lastVisit, last: shown[shown.length - 1] ?? null }
  }, [anim.steps, anim.idx])

  const isAnimating = anim.steps.length > 0 && anim.idx < anim.steps.length
  const sameLocation = startId && endId && startId === endId
  const noRouteFound = startId && endId && startId !== endId && !route

  return (
    <div className="app">
      <header className="navbar">
        <div className="brand">
          <img className="brand-logo" src={appLogo} alt="" width="44" height="44" />
          <div>
            <p className="brand-name">Campus Navigator</p>
            <p className="brand-sub">UET Taxila</p>
          </div>
        </div>
        <div className="nav-right">
          <span className="nav-label">SMART CAMPUS GUIDE</span>
          {uetLogo && <img className="uet-logo" src={uetLogo} alt="UET Taxila logo" height="44" />}
        </div>
      </header>

      <main className="main-content">
        <section className="welcome">
          <span className="eyebrow">YOUR CAMPUS, SIMPLIFIED</span>
          <h1>
            Find your way around <span>UET Taxila.</span>
          </h1>
          <p>
            Discover departments, locate campus facilities, and plan walking routes
            on an interactive map.
          </p>
        </section>

        <div className="workspace">
          <div className="panel">
            {/* ---------- Search ---------- */}
            <section className="card" aria-labelledby="search-title">
              <h2 id="search-title" className="card-title">Where do you want to go?</h2>
              <div className="field-row">
                <div className="search-box">
                  <input
                    id="destination"
                    type="text"
                    role="combobox"
                    aria-label="Search campus locations"
                    aria-expanded={isOpen && results.length > 0}
                    aria-controls="suggestion-list"
                    aria-autocomplete="list"
                    aria-activedescendant={
                      isOpen && results[activeIndex] ? `suggestion-${results[activeIndex].id}` : undefined
                    }
                    value={query}
                    autoComplete="off"
                    placeholder="Search campus locations..."
                    onChange={event => {
                      setQuery(event.target.value)
                      setActiveIndex(0)
                      setIsOpen(true)
                    }}
                    onFocus={() => setIsOpen(true)}
                    onBlur={() => setIsOpen(false)}
                    onKeyDown={handleSearchKeyDown}
                  />
                  {isOpen && results.length > 0 && (
                    <ul className="suggestions" id="suggestion-list" role="listbox">
                      {results.map((place, index) => (
                        <li
                          key={place.id}
                          id={`suggestion-${place.id}`}
                          role="option"
                          aria-selected={index === activeIndex}
                          className={index === activeIndex ? 'is-active' : undefined}
                          onMouseDown={() => choose(place)}
                        >
                          <strong>{place.name}</strong>
                          <span>{categoryLabel(place.category)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {showNoResults && (
                    <div className="suggestions no-results" role="status">
                      No matching location. Try a name or category such as “library”, “hostel” or “gate”.
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!results.length}
                  onClick={() => choose(results[activeIndex] ?? results[0])}
                >
                  Find
                </button>
              </div>
              <p className="helper-text">
                Search by name, alias or category (for example “lib”, “dep”, “gate”).
              </p>
            </section>

            {/* ---------- Route ---------- */}
            <section className="card" aria-labelledby="route-title">
              <h2 id="route-title" className="card-title">Plan a route</h2>

              <div className="route-fields">
                <select
                  aria-label="Start location"
                  value={startId}
                  onChange={event => setStartId(event.target.value)}
                >
                  <option value="">From...</option>
                  {sortedPlaces.map(place => (
                    <option key={place.id} value={place.id}>{place.name}</option>
                  ))}
                </select>
                <select
                  aria-label="Destination"
                  value={endId}
                  onChange={event => setEndId(event.target.value)}
                >
                  <option value="">To...</option>
                  {sortedPlaces.map(place => (
                    <option key={place.id} value={place.id}>{place.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setStartId(endId)
                    setEndId(startId)
                  }}
                >
                  Swap locations
                </button>
              </div>

              <label className="toggle">
                <input
                  type="checkbox"
                  checked={showGraph}
                  onChange={event => setShowGraph(event.target.checked)}
                />
                Show campus graph
              </label>

              {route && (
                <dl className="stats">
                  <div>
                    <dt>Road distance</dt>
                    <dd>{Math.round(route.roadMeters)} m</dd>
                  </div>
                  <div>
                    <dt>Total estimate</dt>
                    <dd>{Math.round(totalMeters)} m</dd>
                  </div>
                  <div>
                    <dt>Walking time</dt>
                    <dd>~{walkMinutes} min</dd>
                  </div>
                </dl>
              )}

              {sameLocation && (
                <p className="message" role="status">Start and destination are the same location.</p>
              )}
              {noRouteFound && (
                <p className="message" role="status">No route found between these locations.</p>
              )}
              {!startId || !endId ? (
                <p className="helper-text">Choose a start and a destination to see the route.</p>
              ) : null}

              {/* ---------- Algorithm visualisation ---------- */}
              <div className="algo-section">
                <h3 className="card-subtitle">Algorithm visualisation</h3>
                <div className="field-row">
                  <select
                    aria-label="Algorithm"
                    value={algo}
                    onChange={event => setAlgo(event.target.value)}
                  >
                    <option value="dijkstra">Dijkstra</option>
                    <option value="astar">A* (heuristic search)</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={runAnimation}
                    disabled={!startId || !endId || startId === endId}
                  >
                    Animate
                  </button>
                </div>

                {comparison && (
                  <p className="compare">
                    Nodes visited — Dijkstra <strong>{comparison.dijkstra}</strong> · A*{' '}
                    <strong>{comparison.astar}</strong>
                    {!comparison.sameDistance && ' (distances differ)'}
                  </p>
                )}

                {anim.steps.length > 0 && (
                  <div className="anim-panel">
                    <div className="anim-controls">
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        onClick={anim.playing ? anim.pause : anim.resume}
                      >
                        {anim.playing ? 'Pause' : 'Resume'}
                      </button>
                      <button type="button" className="btn btn-secondary btn-small" onClick={anim.next}>
                        Step
                      </button>
                      <button type="button" className="btn btn-secondary btn-small" onClick={runAnimation}>
                        Replay
                      </button>
                      <button type="button" className="btn btn-secondary btn-small" onClick={anim.clear}>
                        Close
                      </button>
                      <label className="speed">
                        Speed
                        <input
                          type="range"
                          min="20"
                          max="600"
                          step="20"
                          value={620 - anim.speed}
                          onChange={event => anim.setSpeed(620 - Number(event.target.value))}
                        />
                      </label>
                    </div>
                    <p>
                      Step {Math.min(anim.idx, anim.steps.length)} / {anim.steps.length} · visited{' '}
                      <strong>{view.visited.length}</strong> · heap size{' '}
                      <strong>{view.lastVisit?.heapSize ?? 0}</strong>
                    </p>
                    <p className="anim-note" aria-live="polite">{describeStep(view.last)}</p>
                    {view.lastVisit && (
                      <p>
                        Heap minimum:{' '}
                        {view.lastVisit.top
                          .map(item => `#${item.node} (${Math.round(item.dist)} m)`)
                          .join(', ') || '—'}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* ---------- Map ---------- */}
          <section className="card map-card" aria-labelledby="map-title">
            <div className="map-heading">
              <div>
                <h2 id="map-title" className="card-title">Explore the campus</h2>
                <p className="helper-text">
                  Click a marker to set the start, then another to set the destination.
                </p>
              </div>
              <span className="map-status">INTERACTIVE MAP</span>
            </div>

            <CampusMap
              places={places}
              startId={startId}
              endId={endId}
              focusPos={focusPos}
              routeCoords={isAnimating ? null : routeCoords}
              exploredEdges={view.explored}
              visitedNodes={view.visited}
              currentNode={view.lastVisit ? view.lastVisit.node : null}
              showGraph={showGraph}
              onPick={pickFromMap}
            />

            <Legend />
          </section>
        </div>

        <footer>
          <p>UET Taxila Campus Navigator</p>
          <p>Built to make every destination easier to find.</p>
        </footer>
      </main>
    </div>
  )
}

export default App