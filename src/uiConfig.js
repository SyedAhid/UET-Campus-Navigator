// Shared UI configuration: map colors and human-readable category labels.
// Raw categories in places.json stay untouched; labels are applied at display time only.

export const MAP_COLORS = {
  boundary: '#1f6b4a',
  graph: '#d9480f',
  place: '#1f6b4a',
  start: '#2b8a3e',
  end: '#e03131',
  route: '#1c7ed6',
  explored: '#f59f00',
  visited: '#7048e8',
  visitedStroke: '#5f3dc4',
  current: '#e03131',
}

const CATEGORY_LABELS = {
  administration: 'Administration',
  bank: 'Bank',
  cafe: 'Cafe',
  department: 'Department',
  'enterance gate': 'Gate',
  'entrance gate': 'Gate',
  fitness_centre: 'Sports',
  hostel: 'Hostel',
  library: 'Library',
  other: 'Facility',
  place_of_worship: 'Mosque',
  playground: 'Sports',
}

const toTitleCase = text =>
  text.replace(/[_-]+/g, ' ').replace(/\b\w/g, char => char.toUpperCase())

/** Returns a clean display label for a raw category string. */
export function categoryLabel(rawCategory = '') {
  const key = rawCategory.trim().toLowerCase()
  return CATEGORY_LABELS[key] ?? toTitleCase(key)
}
