import { memo, useEffect, useMemo } from 'react'
import {
  MapContainer,
  TileLayer,
  Polygon,
  Polyline,
  CircleMarker,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

import boundary from './data/campus_boundary.json'
import graphJson from './data/graph.json'
import { MAP_COLORS } from './uiConfig.js'

const CAMPUS_CENTER = [33.766944, 72.824444]
const DEFAULT_ZOOM = 16
const FOCUS_ZOOM = 18

// Static road graph as one multi-segment line (a single SVG path instead of one layer per edge).
const GRAPH_SEGMENTS = graphJson.edges.map(([u, v]) => [graphJson.nodes[u], graphJson.nodes[v]])

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Development helper: logs the clicked [lat, lng] so new places can be added easily.
function ClickLogger() {
  useMapEvents({
    click(event) {
      if (!import.meta.env.DEV) return
      const { lat, lng } = event.latlng
      console.log(`[${lat.toFixed(6)}, ${lng.toFixed(6)}]`)
    },
  })
  return null
}

// Zooms the map to the route whenever it changes.
function FitRoute({ coords }) {
  const map = useMap()
  useEffect(() => {
    if (coords && coords.length > 1) map.fitBounds(coords, { padding: [40, 40] })
  }, [coords, map])
  return null
}

// Moves the map to a place chosen from the search box.
function FlyTo({ target }) {
  const map = useMap()
  useEffect(() => {
    if (!target) return
    if (prefersReducedMotion()) {
      map.setView(target, FOCUS_ZOOM, { animate: false })
    } else {
      map.flyTo(target, FOCUS_ZOOM, { duration: 0.8 })
    }
  }, [target, map])
  return null
}

function CampusMap({
  places,
  startId,
  endId,
  routeCoords,
  onPick,
  showGraph,
  focusPos,
  exploredEdges = [],
  visitedNodes = [],
  currentNode = null,
}) {
  const start = places.find(p => p.id === startId)
  const end = places.find(p => p.id === endId)
  const exploredSegments = useMemo(
    () => exploredEdges.map(([u, v]) => [graphJson.nodes[u], graphJson.nodes[v]]),
    [exploredEdges]
  )

  return (
    <div className="campus-map" role="region" aria-label="Campus map">
      <MapContainer
        center={CAMPUS_CENTER}
        zoom={DEFAULT_ZOOM}
        scrollWheelZoom
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickLogger />
        <FitRoute coords={routeCoords} />
        <FlyTo target={focusPos} />

        <Polygon
          positions={boundary}
          pathOptions={{ color: MAP_COLORS.boundary, weight: 2, fillOpacity: 0.06 }}
        />

        {/* Optional overlay of the full road graph */}
        {showGraph && (
          <Polyline
            positions={GRAPH_SEGMENTS}
            pathOptions={{ color: MAP_COLORS.graph, weight: 2, opacity: 0.6 }}
          />
        )}

        {/* Algorithm animation: explored roads, visited nodes, current node */}
        {exploredSegments.length > 0 && (
          <Polyline
            positions={exploredSegments}
            pathOptions={{ color: MAP_COLORS.explored, weight: 4, opacity: 0.8, interactive: false }}
          />
        )}
        {visitedNodes.map(node => (
          <CircleMarker
            key={`visited-${node}`}
            center={graphJson.nodes[node]}
            radius={4}
            pathOptions={{
              color: MAP_COLORS.visitedStroke,
              fillColor: MAP_COLORS.visited,
              fillOpacity: 1,
              weight: 1,
              interactive: false,
            }}
          />
        ))}
        {currentNode !== null && (
          <CircleMarker
            center={graphJson.nodes[currentNode]}
            radius={11}
            pathOptions={{ color: MAP_COLORS.current, weight: 3, fillOpacity: 0.2, interactive: false }}
          />
        )}

        {/* Final route */}
        {routeCoords && (
          <Polyline positions={routeCoords} pathOptions={{ color: MAP_COLORS.route, weight: 6 }} />
        )}

        {/* Dashed connector from each building to its nearest road node */}
        {routeCoords &&
          [start, end].map(
            place =>
              place && (
                <Polyline
                  key={`connector-${place.id}`}
                  positions={[place.entry ?? place.pos, graphJson.nodes[place.node]]}
                  pathOptions={{ color: MAP_COLORS.route, weight: 3, dashArray: '4 6' }}
                />
              )
          )}

        {/* All campus places */}
        {places.map(place => {
          const isStart = place.id === startId
          const isEnd = place.id === endId
          const fillColor = isStart ? MAP_COLORS.start : isEnd ? MAP_COLORS.end : MAP_COLORS.place
          return (
            <CircleMarker
              key={place.id}
              center={place.pos}
              radius={isStart || isEnd ? 9 : 6}
              pathOptions={{ color: '#ffffff', weight: 2, fillOpacity: 1, fillColor }}
              eventHandlers={{ click: () => onPick(place.id) }}
            >
              <Tooltip>{place.name}</Tooltip>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}

// Memoised: typing in the search box no longer re-renders the whole map.
export default memo(CampusMap)