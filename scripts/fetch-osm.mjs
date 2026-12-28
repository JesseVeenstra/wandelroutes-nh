// Haalt ruwe OSM-data op via Overpass en bewaart die in data/raw/ (niet in git).
// Gebruik: node scripts/fetch-osm.mjs [routes|pois|knooppunten|gemeenten|plaatsen|natuur|gebieden]
import { mkdir, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]
const UA = 'wandelroutes-nh/0.1 (persoonlijk project)'
const NH = 'area["name"="Noord-Holland"]["admin_level"="4"]->.nh;'
const gebieden = JSON.parse(readFileSync(new URL('../data/gebieden.json', import.meta.url)))

const QUERIES = {
  // Alle wandelrelaties met minstens één lid in Noord-Holland, plus hun kinderen
  // (superroutes) en ouders, en alle ways met geometrie en tags (voor ondergrond).
  // route=foot en walking ook: rond Bergen, Schoorl en Egmond zijn veel routes zo getagd.
  // Knooppuntsegmenten (network:type=node_network) niet: dat zijn er duizenden en het zijn geen wandelingen.
  routes: `[out:json][timeout:600];${NH}
    rel["route"~"^(hiking|foot|walking)$"]["network:type"!="node_network"](area.nh)->.r;
    (.r; rel(r.r)["route"~"^(hiking|foot|walking)$"];)->.all;
    .all out body;
    way(r.all); out tags geom;`,

  // Horeca, toiletten, parkeren en OV in Noord-Holland (punten / middelpunten).
  pois: `[out:json][timeout:600];${NH}
    (
      nwr["amenity"~"^(cafe|restaurant|pub|bar|biergarten|ice_cream)$"](area.nh);
      nwr["amenity"="toilets"](area.nh);
      nwr["amenity"="parking"]["access"!~"^(private|customers|no|permit)$"]["parking"!~"^(street_side|lane|on_kerb|half_on_kerb)$"](area.nh);
      nwr["railway"~"^(station|halt)$"]["station"!~"^(subway|light_rail)$"](area.nh);
      node["highway"="bus_stop"](area.nh);
      node["railway"="tram_stop"](area.nh);
      node["railway"="station"]["station"~"^(subway|light_rail)$"](area.nh);
      node["amenity"="ferry_terminal"](area.nh);
    );
    out center tags;`,

  // Wandelknooppunten (genummerde paaltjes van de knooppuntnetwerken).
  knooppunten: `[out:json][timeout:300];${NH}
    node["rwn_ref"](area.nh); out;`,

  // Gemeentegrenzen (voor het regiofilter) en plaatsnamen ("bij Schoorl").
  gemeenten: `[out:json][timeout:300];${NH}
    rel["boundary"="administrative"]["admin_level"="8"](area.nh); out geom;`,
  plaatsen: `[out:json][timeout:300];${NH}
    node["place"~"^(city|town|village|hamlet)$"](area.nh); out;`,

  // Benoemde natuurgebieden, bossen, heides en parken: "door welke omgeving gaat de route?"
  natuur: `[out:json][timeout:600];${NH}
    (
      wr["leisure"="nature_reserve"]["name"](area.nh);
      wr["boundary"~"^(protected_area|national_park)$"]["name"](area.nh);
      wr["landuse"="forest"]["name"](area.nh);
      wr["natural"~"^(wood|heath|dune|wetland)$"]["name"](area.nh);
      wr["leisure"="park"]["name"](area.nh);
    );
    out geom;`,

  // Grenzen van gebieden met eigen regels (toegangskaart, honden).
  gebieden: `[out:json][timeout:300];
    (${gebieden.map((g) => `${g.osm.type}(${g.osm.id});`).join('')});
    out geom;`,
}

async function overpass(query) {
  let lastErr
  for (const url of ENDPOINTS) {
    for (let poging = 1; poging <= 3; poging++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ data: query }),
        })
        if (res.ok) return await res.text()
        lastErr = new Error(`${url}: HTTP ${res.status}`)
        if (res.status === 429 || res.status === 504) await new Promise((r) => setTimeout(r, 20000 * poging))
        else break
      } catch (e) {
        lastErr = e
      }
    }
  }
  throw lastErr
}

const welke = process.argv.slice(2)
const namen = welke.length ? welke : Object.keys(QUERIES)
await mkdir(new URL('../data/raw/', import.meta.url), { recursive: true })
for (const naam of namen) {
  const t0 = Date.now()
  process.stdout.write(`${naam}… `)
  const text = await overpass(QUERIES[naam])
  const json = JSON.parse(text)
  if (json.remark) console.warn(`\n  opmerking Overpass: ${json.remark}`)
  await writeFile(new URL(`../data/raw/${naam}.json`, import.meta.url), text)
  console.log(`${json.elements.length} elementen, ${(text.length / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s`)
}
