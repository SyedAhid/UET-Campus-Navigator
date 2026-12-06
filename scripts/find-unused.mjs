// scripts/find-unused.mjs
// One-time helper: lists files under src/, scripts/ and public/ that nothing uses.
// It only REPORTS; it never deletes anything. Delete this script when you are done.
//
// Usage: node scripts/find-unused.mjs [script-entry ...]
// Without arguments it treats the data-pipeline scripts below as the scripts you keep.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'

const ROOT = process.cwd()
const normalize = path => path.replaceAll('\\', '/')
const SCAN_DIRS = ['src', 'scripts', 'public']
const CODE_EXTENSIONS = new Set(['.js', '.jsx', '.mjs'])
const RESOLVE_SUFFIXES = ['', '.js', '.jsx', '.mjs', '.json', '/index.js', '/index.jsx']

const DEFAULT_SCRIPT_ENTRIES = [
  'fetch-osm',
  'extract-boundary',
  'build-graph',
  'build-places',
  'validate-places',
  'test-heap',
  'test-search',
  'compare-algos',
  'find-unused',
]

const scriptEntries = (process.argv.length > 2 ? process.argv.slice(2) : DEFAULT_SCRIPT_ENTRIES)
  .map(name => normalize(join('scripts', name.endsWith('.mjs') ? name : `${name}.mjs`)))

const entries = ['src/main.jsx', 'src/main.js', ...scriptEntries].filter(file =>
  existsSync(join(ROOT, file))
)

function listFiles(dir) {
  const absolute = join(ROOT, dir)
  if (!existsSync(absolute)) return []
  return readdirSync(absolute).flatMap(name => {
    const path = normalize(join(dir, name))
    return statSync(join(ROOT, path)).isDirectory() ? listFiles(path) : [path]
  })
}

function resolveImport(fromFile, specifier) {
  if (!specifier.startsWith('.')) return null
  const base = resolve(ROOT, dirname(fromFile), specifier)
  for (const suffix of RESOLVE_SUFFIXES) {
    const candidate = base + suffix
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return normalize(relative(ROOT, candidate))
    }
  }
  return null
}

const IMPORT_PATTERN = /(?:from\s+|import\s+|import\(\s*|require\(\s*)['"]([^'"]+)['"]/g

// Walk the import graph starting from the entry files.
const reachable = new Set()
const reachableText = [readFileSync(join(ROOT, 'index.html'), 'utf8')]
const queue = [...entries]
while (queue.length > 0) {
  const file = queue.pop()
  if (reachable.has(file)) continue
  reachable.add(file)
  if (!CODE_EXTENSIONS.has(extname(file))) continue
  const text = readFileSync(join(ROOT, file), 'utf8')
  reachableText.push(text)
  for (const match of text.matchAll(IMPORT_PATTERN)) {
    const target = resolveImport(file, match[1])
    if (target) queue.push(target)
  }
}
const searchableText = reachableText.join('\n')

// Code files are used if imported; other files (json, svg, png, css...) are used if their
// name is mentioned in any reachable file (covers fs reads, <link href>, import.meta.glob).
const isUsed = file => {
  if (reachable.has(file)) return true
  if (CODE_EXTENSIONS.has(extname(file))) return false
  const name = basename(file)
  const stem = name.slice(0, name.length - extname(name).length)
  return searchableText.includes(name) || searchableText.includes(`${stem}.`)
}

const unused = SCAN_DIRS.flatMap(listFiles)
  .filter(file => !isUsed(file))

console.log(`Entries: ${entries.join(', ')}\n`)
if (unused.length === 0) {
  console.log('No unused files found.')
} else {
  console.log(`Unused files (${unused.length}):`)
  for (const file of unused) console.log(`  ${file}`)
}
