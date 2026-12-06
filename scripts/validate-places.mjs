// scripts/validate-places.mjs
// Validates src/data/places.source.json before build-places runs.
// Usage: node scripts/validate-places.mjs

import { readFileSync } from "node:fs";

const SOURCE_PATH = new URL("../src/data/places.source.json", import.meta.url);

// Rough bounding box around UET Taxila; catches swapped or mistyped coordinates.
const BOUNDS = { latMin: 33.75, latMax: 33.78, lngMin: 72.81, lngMax: 72.84 };

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const errors = [];
const warnings = [];

const places = JSON.parse(readFileSync(SOURCE_PATH, "utf8"));
const seenIds = new Set();
const categoryVariants = new Map(); // lowercase category -> first spelling seen
const seenLabels = new Map(); // normalized name/alias -> owner id

const normalize = (text) => text.trim().toLowerCase().replace(/\s+/g, " ");

function claimLabel(label, ownerId, kind) {
  const key = normalize(label);
  const owner = seenLabels.get(key);
  if (owner && owner !== ownerId) {
    warnings.push(`${kind} "${label}" of "${ownerId}" is also used by "${owner}"`);
  } else if (owner === ownerId && kind === "alias") {
    warnings.push(`Alias "${label}" of "${ownerId}" duplicates its name or another alias`);
  }
  seenLabels.set(key, ownerId);
}

for (const place of places) {
  const id = place.id ?? "<missing id>";

  if (typeof place.id !== "string" || !ID_PATTERN.test(place.id)) {
    errors.push(`${id}: id must be lowercase kebab-case`);
  } else if (seenIds.has(place.id)) {
    errors.push(`${id}: duplicate id`);
  }
  seenIds.add(place.id);

  if (typeof place.name !== "string" || place.name.trim() === "") {
    errors.push(`${id}: name is required`);
  } else {
    claimLabel(place.name, id, "name");
  }

  if (typeof place.category !== "string" || place.category.trim() === "") {
    errors.push(`${id}: category is required`);
  } else {
    const key = place.category.trim().toLowerCase();
    const first = categoryVariants.get(key);
    if (first && first !== place.category) {
      warnings.push(`${id}: category "${place.category}" differs only in casing from "${first}"`);
    }
    categoryVariants.set(key, first ?? place.category);
  }

  if (!Array.isArray(place.aliases)) {
    errors.push(`${id}: aliases must be an array`);
  } else {
    for (const alias of place.aliases) claimLabel(alias, id, "alias");
  }

  const [lat, lng] = Array.isArray(place.pos) ? place.pos : [];
  const validPos = Number.isFinite(lat) && Number.isFinite(lng);
  if (!validPos) {
    errors.push(`${id}: pos must be [lat, lng]`);
  } else if (
    lat < BOUNDS.latMin || lat > BOUNDS.latMax ||
    lng < BOUNDS.lngMin || lng > BOUNDS.lngMax
  ) {
    errors.push(`${id}: pos [${lat}, ${lng}] is outside the campus bounding box`);
  }
}

// Two places sharing the exact same position usually means a copy-paste mistake.
const positions = new Map();
for (const place of places) {
  const key = (place.pos ?? []).join(",");
  if (positions.has(key)) {
    errors.push(`${place.id}: same pos as "${positions.get(key)}"`);
  }
  positions.set(key, place.id);
}

for (const message of warnings) console.warn(`WARN  ${message}`);
for (const message of errors) console.error(`ERROR ${message}`);

if (errors.length > 0) {
  console.error(`\nValidation failed: ${errors.length} error(s).`);
  process.exit(1);
}

console.log(`OK: ${places.length} places validated.`);
