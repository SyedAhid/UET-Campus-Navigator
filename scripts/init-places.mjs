import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { pointInPolygon } from '../src/core/geometry.js'

const OUT = 'src/data/places.source.json'
if (existsSync(OUT)) {
  console.log(`${OUT} pehle se hai, overwrite nahi kiya.`)
  process.exit(0)
}

const { elements } = JSON.parse(readFileSync('src/data/campus_raw.json', 'utf8'))
const ring = JSON.parse(readFileSync('src/data/campus_boundary.json', 'utf8'))

// OSM ke naam ki ghaltiyan (aap yahan aur bhi daal sakte hain)
const FIX = {
  'UET Taxila Gat': 'UET Taxila Gate',
  'UET Taxila Gate no. 1': 'UET Taxila Gate No. 1',
  'UET Girls hostle': 'UET Girls Hostel',
  'computer engineering department': 'Computer Engineering Department',
  'Mechanical Engineering department': 'Mechanical Engineering Department',
  'جامع مسجد': 'Jamia Masjid',
}

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const places = elements
  .filter(
    e =>
      e.type === 'node' &&
      e.tags?.name &&
      (pointInPolygon(e.lat, e.lon, ring) || /gat/i.test(e.tags.name))
  )
  .map(e => {
    const name = FIX[e.tags.name] ?? e.tags.name
    return {
      id: slug(name),
      name,
      aliases: [],
      category: e.tags.amenity || e.tags.leisure || 'other',
      pos: [+e.lat.toFixed(6), +e.lon.toFixed(6)],
    }
  })

writeFileSync(OUT, JSON.stringify(places, null, 2))
console.log('places likhe:', places.length)