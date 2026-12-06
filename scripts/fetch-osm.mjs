import { writeFileSync, mkdirSync } from 'node:fs'

const query = `
[out:json][timeout:60];
(
  way["highway"](around:1500,33.766944,72.824444);
  nwr["name"](around:1500,33.766944,72.824444);
);
out body; >; out skel qt;`

// Pehle main server, phir mirrors
const endpoints = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
]

const headers = {
  // yahan apna GitHub link ya email likho (project ki pehchan)
  'User-Agent': 'uet-campus-navigator/0.1 (student learning project; contact: syedahid28@gmail.com)',
  'Accept': '*/*',
}

let data = null
for (const url of endpoints) {
  try {
    console.log('Trying:', url)
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: new URLSearchParams({ data: query }),
    })
    if (!res.ok) {
      console.log('  failed with status', res.status)
      continue
    }
    data = await res.json()
    console.log('  success')
    break
  } catch (err) {
    console.log('  error:', err.message)
  }
}

if (!data) {
  console.error('Saare servers fail ho gaye. Thori der baad dobara try karo.')
  process.exit(1)
}

mkdirSync('src/data', { recursive: true })
writeFileSync('src/data/campus_raw.json', JSON.stringify(data))

const roads = data.elements.filter(e => e.type === 'way' && e.tags?.highway)
const named = data.elements.filter(e => e.tags?.name)

console.log('---')
console.log('road ways:', roads.length)
console.log('named features:', named.length)
console.log('---')
console.log(named.map(e => e.tags.name).join('\n'))