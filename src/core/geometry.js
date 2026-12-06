// ring: [[lat, lon], ...]  (band shape, aakhri point repeat nahi hota)
export function pointInPolygon(lat, lon, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [latI, lonI] = ring[i]
    const [latJ, lonJ] = ring[j]

    // kya point ki lat is deewar (edge) ki lat-range ke beech hai,
    // aur point deewar ke "baayen" taraf hai?
    const crosses =
      (latI > lat) !== (latJ > lat) &&
      lon < ((lonJ - lonI) * (lat - latI)) / (latJ - latI) + lonI

    if (crosses) inside = !inside   // har guzar pe andar/bahar ulat do
  }
  return inside
}
// lat/lon ko meters mein badlo (chhote ilaqe ke liye kaafi sahi)
// x = mashriq (east), y = shimal (north), origin = (lat0, lon0)
function toMeters(lat, lon, lat0, lon0) {
  const kLat = 111320                                   // 1 degree lat ~ 111.32 km
  const kLon = 111320 * Math.cos((lat0 * Math.PI) / 180) // lon ka degree chhota hota jata hai
  return [(lon - lon0) * kLon, (lat - lat0) * kLat]
}

// point se segment (a -> b) tak sab se kam doori (meters)
export function distanceToSegment(lat, lon, a, b) {
  // point ko origin (0, 0) maan lo
  const [ax, ay] = toMeters(a[0], a[1], lat, lon)
  const [bx, by] = toMeters(b[0], b[1], lat, lon)

  const dx = bx - ax
  const dy = by - ay
  const len2 = dx * dx + dy * dy

  // origin ki parchhaayi segment pe: t = 0 (a) se t = 1 (b)
  let t = len2 === 0 ? 0 : (-ax * dx - ay * dy) / len2
  t = Math.max(0, Math.min(1, t)) // segment ke andar rakho

  const cx = ax + t * dx
  const cy = ay + t * dy
  return Math.hypot(cx, cy) // origin se parchhaayi tak
}

// point se polygon ki sab se qareebi deewar tak doori (meters)
export function distanceToPolygon(lat, lon, ring) {
  let best = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    best = Math.min(best, distanceToSegment(lat, lon, ring[j], ring[i]))
  }
  return best
}