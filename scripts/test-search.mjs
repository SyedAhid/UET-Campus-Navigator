import { readFileSync } from 'node:fs'
import { buildSearchIndex, searchPlaces } from '../src/core/search.js'

const places = JSON.parse(readFileSync('src/data/places.json', 'utf8'))
const trie = buildSearchIndex(places)

for (const q of ['lib', 'dep', 'central lib', 'gate', 'hostel', 'se', 'xyz']) {
  console.log(q.padEnd(12), '->', searchPlaces(trie, places, q).map(p => p.name))
}