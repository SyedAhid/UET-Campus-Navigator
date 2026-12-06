import { readFileSync, writeFileSync } from 'node:fs'

const { elements } = JSON.parse(readFileSync('src/data/campus_raw.json', 'utf8'))

const nodes = new Map()
for (const e of elements) {
  if (e.type === 'node') nodes.set(e.id, e)
}

// UET Taxila ka wikidata id (tags mein tha)
const way = elements.find(e => e.type === 'way' && e.tags?.wikidata === 'Q7895379')
if (!way) {
  console.error('Boundary way nahi mila')
  process.exit(1)
}

// aakhri point pehle ke barabar hota hai (band shape), usay hata do
const ring = way.nodes.slice(0, -1).map(id => {
  const n = nodes.get(id)
  return [n.lat, n.lon]
})

writeFileSync('src/data/campus_boundary.json', JSON.stringify(ring))
console.log('points:', ring.length)