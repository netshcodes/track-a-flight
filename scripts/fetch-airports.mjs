/**
 * Downloads williamkapke/airports JSON, strips to essential fields, and writes
 * public/airports/ as small ICAO-prefix shards plus an IATA → ICAO index.
 *
 * A lookup only ever needs 2 airports, so the client fetches the one or two shards
 * those codes live in (~1-25 KB) instead of one 3 MB blob.
 *
 * Layout:
 *   public/airports/KJ.json     { "KJFK": ["JFK", "New York", 40.6398, -73.7789], … }
 *   public/airports/_iata.json  { "JFK": "KJFK", … }
 *
 * Run once: node scripts/fetch-airports.mjs
 */
import https from 'node:https';
import fs   from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const URL     = 'https://raw.githubusercontent.com/williamkapke/airports/refs/heads/master/airports.json';
const ROOT    = path.resolve(fileURLToPath(import.meta.url), '../..');
const OUT_DIR = path.join(ROOT, 'public/airports');
const LEGACY  = path.join(ROOT, 'public/airports-db.json');

const PREFIX_RE = /^[A-Z0-9]{2}$/;
const IATA_RE   = /^[A-Z0-9]{3}$/;

function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        return resolve(get(res.headers.location));
      }
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => resolve(body));
      res.on('error', reject);
    }).on('error', reject);
  });
}

console.log('Downloading airports.json …');
const raw = await get(URL);
const full = JSON.parse(raw);

// Keep only entries with a real ICAO (4-letter) code and valid coordinates.
// Note: source is an array, each entry has an `icao` field — key by that.
// Fields are stored as a [iata, city, lat, lng] tuple (the old `name` field was never
// read) and coordinates rounded to 4 decimals (~11 m) — plenty for a world map.
const shards  = {};   // 2-char ICAO prefix → { icao: [iata, city, lat, lng] }
const iataIdx = {};   // iata → icao
let count = 0;
const entries = Array.isArray(full) ? full : Object.values(full);
for (const a of entries) {
  const icao = a.icao;
  if (!icao || icao.length !== 4) continue;
  const prefix = icao.slice(0, 2);
  if (!PREFIX_RE.test(prefix)) continue;   // the prefix doubles as a filename
  const lat = parseFloat(a.lat);
  const lon = parseFloat(a.lon);
  if (!isFinite(lat) || !isFinite(lon)) continue;

  const iata = a.iata || '';
  (shards[prefix] ??= {})[icao] = [
    iata,
    a.city || a.name || icao,
    Math.round(lat * 1e4) / 1e4,
    Math.round(lon * 1e4) / 1e4,
  ];
  if (IATA_RE.test(iata)) iataIdx[iata] = icao;
  count++;
}

// Rewrite the directory from scratch so stale shards can't linger
fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

let bytes = 0;
for (const [prefix, group] of Object.entries(shards)) {
  const json = JSON.stringify(group);
  bytes += Buffer.byteLength(json);
  fs.writeFileSync(path.join(OUT_DIR, `${prefix}.json`), json);
}
const iataJson = JSON.stringify(iataIdx);
bytes += Buffer.byteLength(iataJson);
fs.writeFileSync(path.join(OUT_DIR, '_iata.json'), iataJson);

// The old single-file DB is not fetched by anything any more
fs.rmSync(LEGACY, { force: true });

const shardCount = Object.keys(shards).length;
console.log(
  `Done. ${count} airports → ${shardCount} shards + IATA index in ${OUT_DIR} ` +
  `(${Math.round(bytes / 1024)} KB total, none of it loaded up front)`
);
