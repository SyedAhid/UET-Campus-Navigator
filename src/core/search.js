import { Trie } from './Trie.js'

// text ko lafzon mein todo (Urdu aur English dono chalte hain)
export function tokenize(text) {
  return String(text ?? '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

// har jagah ke naam, aliases aur category ke lafz Trie mein daalo
export function buildSearchIndex(places) {
  const trie = new Trie()
  for (const p of places) {
    const words = new Set([
      ...tokenize(p.name),
      ...(p.aliases ?? []).flatMap(tokenize),
      ...tokenize(p.category),
    ])
    for (const w of words) trie.insert(w, p.id)
  }
  return trie
}

export function searchPlaces(trie, places, query, limit = 6) {
  const tokens = tokenize(query)
  if (tokens.length === 0) return []

  // har lafz ke liye ids ka set, phir sab ka intersection (AND)
  let ids = null
  for (const t of tokens) {
    const found = trie.search(t)
    ids = ids === null ? new Set(found) : new Set([...ids].filter(id => found.has(id)))
    if (ids.size === 0) return []
  }

  // jin ka naam seedha query se shuru ho wo pehle (abhi built-in sort)
  const q = query.trim().toLowerCase()
  const rank = p => (p.name.toLowerCase().startsWith(q) ? 0 : 1)
  return places
    .filter(p => ids.has(p.id))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
    .slice(0, limit)
}