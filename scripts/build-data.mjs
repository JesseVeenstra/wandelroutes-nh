// Zet de ruwe Overpass-data (data/raw/) om naar compacte bestanden voor de app (public/data/).
//   routes.json         index met samenvatting per route (voor lijst en filters)
//   lijnen.json         vereenvoudigde lijnen voor de overzichtskaart
//   route/<id>.json     volledige lijn + praktische info per route
//   gebieden.json       gebieden met regels + vereenvoudigde grens
//   knooppunten.json    wandelknooppunten
//   stations.json       treinstations (voor eigen routes)
//   dekking.json        hoe compleet osmc:symbol en de routes zijn
import { readFileSync } from 'node:fs'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import { markeringUitTags, isStandaardpatroon } from '../shared/markering.ts'
import { afstand, lijnLengte, r5, vereenvoudig, bemonster, binnen, bboxVan } from '../shared/geo.ts'
import { regioVanGemeente, REGIOS } from '../shared/regios.ts'
import { existsSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const lees = (p) => JSON.parse(readFileSync(new URL(p, root)))
const raw = lees('data/raw/routes.json').elements
const pois = lees('data/raw/pois.json').elements
const knRaw = lees('data/raw/knooppunten.json').elements
const gebRaw = lees('data/raw/gebieden.json').elements
const gemRaw = lees('data/raw/gemeenten.json').elements
const plRaw = lees('data/raw/plaatsen.json').elements
const gebiedRegels = lees('data/gebieden.json')
const osmTijd = lees('data/raw/routes.json').osm3s?.timestamp_osm_base
const geschiedenis = existsSync(new URL('data/osmc-geschiedenis.json', root)) ? lees('data/osmc-geschiedenis.json') : {}

// ---------- geometrie ----------
// Ways in volgorde aan elkaar rijgen tot zo lang mogelijke segmenten.
function rijg(ways) {
  const segs = []
  let cur = null
  let aantal = 0 // ways in het huidige segment
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1]
  for (const w of ways) {
    const g = w.pts
    if (!cur) { cur = [...g]; segs.push(cur); aantal = 1; continue }
    const end = cur[cur.length - 1], start = cur[0]
    if (eq(end, g[0])) cur.push(...g.slice(1))
    else if (eq(end, g[g.length - 1])) cur.push(...[...g].reverse().slice(1))
    else if (aantal === 1 && (eq(start, g[0]) || eq(start, g[g.length - 1]))) {
      // eerste way van het segment stond verkeerd om
      cur.reverse()
      if (eq(cur[cur.length - 1], g[0])) cur.push(...g.slice(1))
      else cur.push(...[...g].reverse().slice(1))
    } else { cur = [...g]; segs.push(cur); aantal = 0 }
    aantal++
  }
  return segs
}

// ---------- ruimtelijke index voor POI's ----------
const CEL = 0.005
const celKey = (lat, lon) => `${Math.floor(lat / CEL)}:${Math.floor(lon / (CEL * 1.6))}`
function maakIndex(items) {
  const m = new Map()
  for (const it of items) {
    const k = celKey(it.lat, it.lon)
    if (!m.has(k)) m.set(k, [])
    m.get(k).push(it)
  }
  return m
}
// Alle items binnen maxM van de route, met kleinste afstand en positie langs de route (0..1).
function nabij(index, samples, maxM) {
  const best = new Map()
  const bereik = Math.ceil(maxM / 550)
  samples.forEach((p, si) => {
    const ci = Math.floor(p[0] / CEL), cj = Math.floor(p[1] / (CEL * 1.6))
    for (let di = -bereik; di <= bereik; di++)
      for (let dj = -bereik; dj <= bereik; dj++) {
        const lijst = index.get(`${ci + di}:${cj + dj}`)
        if (!lijst) continue
        for (const it of lijst) {
          const d = afstand(p, [it.lat, it.lon])
          if (d <= maxM) {
            const b = best.get(it)
            if (!b || d < b.d) best.set(it, { d, si })
          }
        }
      }
  })
  return [...best.entries()].map(([it, { d, si }]) => ({ ...it, afstand: Math.round(d), pos: samples.length > 1 ? si / (samples.length - 1) : 0 }))
}

// ---------- POI's ----------
const poiPunt = (e) => (e.type === 'node' ? { lat: e.lat, lon: e.lon } : e.center ? { lat: e.center.lat, lon: e.center.lon } : null)
const SOORT = { cafe: 'café', restaurant: 'restaurant', pub: 'kroeg', bar: 'bar', biergarten: 'biertuin', ice_cream: 'ijs' }
const horeca = [], toiletten = [], parkeren = [], halte = [], stations = [], veer = []
for (const e of pois) {
  const p = poiPunt(e)
  if (!p) continue
  const t = e.tags
  const basis = { ...p, naam: t.name || null, osm: `${e.type}/${e.id}` }
  if (SOORT[t.amenity]) {
    if (t.disused || t['disused:amenity']) continue
    horeca.push({ ...basis, soort: SOORT[t.amenity], open: t.opening_hours || null, hond: t.dog || null, site: t.website || t['contact:website'] || null })
  } else if (t.amenity === 'toilets') {
    toiletten.push({ ...basis, fee: t.fee || null, open: t.opening_hours || null })
  } else if (t.amenity === 'parking') {
    parkeren.push({ ...basis, fee: t.fee || null, plekken: t.capacity ? +t.capacity || null : null })
  } else if (t.amenity === 'ferry_terminal') {
    veer.push({ ...basis })
  } else if (t.railway === 'station' || t.railway === 'halt') {
    if (t.station === 'subway' || t.station === 'light_rail') halte.push({ ...basis, soort: 'metro' })
    else stations.push({ ...basis, soort: 'trein' })
  } else if (t.highway === 'bus_stop') {
    halte.push({ ...basis, soort: 'bus' })
  } else if (t.railway === 'tram_stop') {
    halte.push({ ...basis, soort: 'tram' })
  }
}
const idx = { horeca: maakIndex(horeca), toiletten: maakIndex(toiletten), parkeren: maakIndex(parkeren), halte: maakIndex(halte), veer: maakIndex(veer) }

// Treinstations: dubbele punten (station-node + -gebied) samenvoegen op naam.
const stationsUniek = []
for (const s of stations) {
  if (!stationsUniek.some((o) => o.naam && o.naam === s.naam && afstand([o.lat, o.lon], [s.lat, s.lon]) < 500)) stationsUniek.push(s)
}

// ---------- knooppunten ----------
const knooppunten = knRaw.map((n) => ({ lat: r5(n.lat), lon: r5(n.lon), nr: n.tags.rwn_ref, osm: `node/${n.id}` }))
const knIndex = maakIndex(knooppunten)

// ---------- gebieden: ringen samenstellen ----------
function ringen(el) {
  if (el.type === 'way') return [el.geometry.map((g) => [g.lat, g.lon])]
  const delen = el.members.filter((m) => m.type === 'way' && m.geometry).map((m) => m.geometry.map((g) => [g.lat, g.lon]))
  const out = []
  const eq = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9
  while (delen.length) {
    let ring = delen.shift()
    let groeit = true
    while (!eq(ring[0], ring[ring.length - 1]) && groeit) {
      groeit = false
      for (let i = 0; i < delen.length; i++) {
        const d = delen[i], end = ring[ring.length - 1]
        if (eq(end, d[0])) ring = ring.concat(d.slice(1))
        else if (eq(end, d[d.length - 1])) ring = ring.concat([...d].reverse().slice(1))
        else continue
        delen.splice(i, 1); groeit = true; break
      }
    }
    if (ring.length > 3) out.push(ring)
  }
  return out
}
const gebieden = gebiedRegels.map((g) => {
  const el = gebRaw.find((e) => e.type === g.osm.type && e.id === g.osm.id)
  if (!el) { console.warn(`gebied ${g.id} niet gevonden in OSM`); return { ...g, rings: [] } }
  const rings = ringen(el)
  const bbox = rings.flat().reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [90, 180, -90, -180])
  return { ...g, rings, bbox }
})

// ---------- gemeenten en plaatsen ----------
const gemeenten = gemRaw.map((el) => {
  const rings = ringen(el).map((r) => vereenvoudig(r, 15))
  return { naam: el.tags.name, regio: regioVanGemeente(el.tags.name), rings, bbox: bboxVan(rings.flat()) }
})
// Dorpen en steden; gehuchten alleen als ze heel dichtbij liggen.
const plaatsen = plRaw.filter((n) => n.tags.name).map((n) => ({ lat: n.lat, lon: n.lon, naam: n.tags.name, soort: n.tags.place }))
const plIndex = maakIndex(plaatsen)

function gemeentenVan(samples, bbox) {
  const stap = Math.max(1, Math.floor(samples.length / 150))
  const tel = new Map()
  let totaal = 0
  for (let i = 0; i < samples.length; i += stap) {
    totaal++
    const p = samples[i]
    for (const g of gemeenten) {
      const [s, w, n, e] = g.bbox
      if (p[0] < s || p[0] > n || p[1] < w || p[1] > e) continue
      if (binnen(p, g.rings)) { tel.set(g, (tel.get(g) || 0) + 1); break }
    }
  }
  return [...tel.entries()].filter(([, n]) => n / totaal >= 0.1).sort((a, b) => b[1] - a[1]).map(([g]) => g)
}
function plaatsenBij(samples) {
  return nabij(plIndex, samples, 1500)
    .filter((p) => p.soort !== 'hamlet' || p.afstand < 400)
    .sort((a, b) => a.afstand - b.afstand)
    .slice(0, 4)
    .map((p) => p.naam)
}

// ---------- ondergrond ----------
function ondergrond(t) {
  const s = t.surface
  if (['asphalt', 'paved', 'concrete', 'concrete:plates', 'paving_stones', 'sett', 'bricks', 'cobblestone', 'unhewn_cobblestone', 'metal', 'wood', 'chipseal'].includes(s)) return 'verhard'
  if (['compacted', 'fine_gravel', 'gravel', 'pebblestone', 'shells', 'rock'].includes(s)) return 'halfverhard'
  if (['sand'].includes(s)) return 'zand'
  if (['ground', 'dirt', 'earth', 'grass', 'mud', 'unpaved', 'woodchips', 'grass_paver', 'soil'].includes(s)) return 'onverhard'
  if (!s) {
    if (t.tracktype === 'grade1') return 'verhard'
    if (['grade4', 'grade5'].includes(t.tracktype)) return 'onverhard'
    if (['residential', 'tertiary', 'secondary', 'unclassified', 'living_street', 'service', 'cycleway', 'primary'].includes(t.highway)) return 'verhard'
  }
  return 'onbekend'
}

// ---------- routes ----------
const ways = new Map(raw.filter((e) => e.type === 'way').map((w) => [w.id, w]))
const rels = new Map(raw.filter((e) => e.type === 'relation').map((r) => [r.id, r]))

function soort(t, m) {
  const naam = t.name || ''
  if (/\bNS[- ]?wandel/i.test(naam) || /^NS/.test(m.tekst || '') || /\bNS\b/.test(t.operator || '')) return 'ns'
  if (t.network === 'nwn') return 'law'
  if (t.network === 'rwn') return 'streekpad'
  if (t.network === 'lwn') return 'lokaal'
  return 'overig'
}

const ZIJ = new Set(['approach', 'alternative', 'alternate', 'excursion', 'connection', 'alternate start', 'link'])
function verzamelWays(rel, rol = '', gezien = new Set()) {
  if (gezien.has(rel.id)) return []
  gezien.add(rel.id)
  const out = []
  for (const m of rel.members || []) {
    if (m.type === 'way') {
      const w = ways.get(m.ref)
      if (w?.geometry) out.push({ w, zij: ZIJ.has(m.role) || ZIJ.has(rol), pts: w.geometry.map((g) => [r5(g.lat), r5(g.lon)]) })
    } else if (m.type === 'relation' && rels.has(m.ref)) {
      out.push(...verzamelWays(rels.get(m.ref), m.role, gezien))
    }
  }
  return out
}

const dekking = { totaal: 0, perSoort: {}, bron: {}, standaardpatroon: 0, gecontroleerd: 0, vormen: {}, gebieden: {}, gebiedenLokaal: {}, regios: {}, route: {} }
const index = []
const lijnen = {}
await rm(new URL('public/data/route/', root), { recursive: true, force: true })
await mkdir(new URL('public/data/route/', root), { recursive: true })

const kort = (arr, n) => arr.sort((a, b) => a.afstand - b.afstand).slice(0, n)
const zonder = ({ pos, ...rest }) => rest

for (const rel of rels.values()) {
  const t = rel.tags || {}
  if (!['hiking', 'foot', 'walking'].includes(t.route)) continue
  if (t['network:type'] === 'node_network') continue
  // geen fiets-/kanonetwerk, geen verbindingsstukken tussen knooppunten, geen busoverstap
  if (t.network === 'lcn' || /verbin|bus transfer/i.test(t.name || '')) continue
  // naamloze regionale stukjes zijn knooppuntsegmenten zonder tag
  if (!t.name && !t.ref && (t.network === 'rwn' || !t['osmc:symbol'])) continue
  const ws = verzamelWays(rel)
  const hoofd = ws.filter((w) => !w.zij)
  if (!hoofd.length) continue

  const segHoofd = rijg(hoofd)
  const segZij = rijg(ws.filter((w) => w.zij))
  const uniekeWays = new Map(hoofd.map((w) => [w.w.id, w]))
  const lengteM = [...uniekeWays.values()].reduce((s, w) => s + lijnLengte(w.pts), 0)
  if (lengteM < 200) continue

  // ondergrond, gewogen naar lengte
  const og = {}
  for (const w of uniekeWays.values()) og[ondergrond(w.w.tags || {})] = (og[ondergrond(w.w.tags || {})] || 0) + lijnLengte(w.pts)
  for (const k in og) og[k] = Math.round((og[k] / lengteM) * 100)
  const bekend = 100 - (og.onbekend || 0)
  // Modderkans: aandeel onverhard (grond, gras) van het bekende deel; zand en schelpen tellen niet.
  const modder = bekend < 30 ? null : (og.onverhard || 0) / bekend > 0.4 ? 'hoog' : (og.onverhard || 0) / bekend > 0.15 ? 'middel' : 'laag'

  const samples = bemonster(segHoofd)
  const samplesAll = segZij.length ? samples.concat(bemonster(segZij)) : samples
  const start = segHoofd[0][0]
  const eind = segHoofd[segHoofd.length - 1].at(-1)
  const rondje = t.roundtrip === 'yes' || afstand(start, eind) < 300

  // bbox
  const alle = segHoofd.flat()
  const bbox = alle.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [90, 180, -90, -180])

  // gebieden
  const inGebied = []
  for (const g of gebieden) {
    if (!g.rings.length) continue
    const [s, w, n, e] = g.bbox
    if (bbox[2] < s || bbox[0] > n || bbox[3] < w || bbox[1] > e) continue
    const stap = Math.max(1, Math.floor(samples.length / 300))
    let tel = 0, totaal = 0
    for (let i = 0; i < samples.length; i += stap) { totaal++; if (binnen(samples[i], g.rings)) tel++ }
    if (tel / totaal > 0.05) inGebied.push({ id: g.id, aandeel: Math.round((tel / totaal) * 100) })
  }
  const regels = inGebied.map((x) => gebiedRegels.find((g) => g.id === x.id))
  const toegang = regels.some((g) => g.toegang.status === 'kaart') ? 'kaart' : regels.some((g) => g.toegang.status === 'gratis') ? 'gratis' : 'onbekend'
  const hondVolgorde = ['nee', 'deels', 'aangelijnd', 'ja']
  let hond = 'onbekend'
  for (const st of hondVolgorde) if (regels.some((g) => g.hond.status === st)) { hond = st; break }
  if (t.dog) hond = t.dog === 'no' ? 'nee' : t.dog === 'leashed' ? 'aangelijnd' : t.dog === 'yes' ? 'ja' : hond

  // nabijheid
  const hor = nabij(idx.horeca, samplesAll, 250)
  const toil = nabij(idx.toiletten, samplesAll, 250)
  const park = nabij(idx.parkeren, samplesAll, 350)
  const hal = nabij(idx.halte, samplesAll, 400)
  const ferry = nabij(idx.veer, samples, 600).filter((v) => /veer|pont|ferry|TESO|haven/i.test(v.naam || ''))
  const kn = nabij(knIndex, samples, 25).sort((a, b) => a.pos - b.pos)
  const stap = Math.max(1, Math.floor(samples.length / 200))
  const st = stationsUniek
    .map((s) => {
      let d = Infinity
      for (let i = 0; i < samples.length; i += stap) d = Math.min(d, afstand(samples[i], [s.lat, s.lon]))
      return { ...s, afstand: Math.round(d) }
    })
    .filter((s) => s.afstand < 5000)
    .sort((a, b) => a.afstand - b.afstand)
    .slice(0, 3)

  // haltes ontdubbelen op naam (beide richtingen hebben een eigen paal)
  const halUniek = []
  for (const h of hal.sort((a, b) => a.afstand - b.afstand)) if (!halUniek.some((o) => o.naam && o.naam === h.naam && o.soort === h.soort)) halUniek.push(h)

  const m = markeringUitTags(t)
  const srt = soort(t, m)
  const gems = gemeentenVan(samples, bbox)
  const id = String(rel.id)
  const naam = t.name || [t.ref, t.from && t.to ? `${t.from} – ${t.to}` : null].filter(Boolean).join(' ') || `Route ${rel.id}`

  const samenvatting = {
    id,
    naam,
    soort: srt,
    ref: t.ref || null,
    km: Math.round(lengteM / 100) / 10,
    rondje,
    beheerder: t.operator || null,
    markering: m,
    gecontroleerd: t['survey:date'] || null,
    standaard: isStandaardpatroon(m),
    gebieden: inGebied.map((g) => g.id),
    gemeenten: gems.map((g) => g.naam),
    regios: [...new Set(gems.map((g) => g.regio).filter(Boolean))],
    plaatsen: plaatsenBij(samples),
    toegang,
    hond,
    modder,
    horeca: hor.length,
    station: st[0] ? { naam: st[0].naam, m: st[0].afstand } : null,
    halte: halUniek.length > 0,
    parkeren: park.length > 0,
    knooppunten: kn.length,
    bbox: bbox.map(r5),
    start: start,
  }
  index.push(samenvatting)
  lijnen[id] = segHoofd.map((s) => vereenvoudig(s, 30))

  const detail = {
    ...samenvatting,
    tags: t,
    segmenten: segHoofd.map((s) => vereenvoudig(s, 2)),
    zijsegmenten: segZij.map((s) => vereenvoudig(s, 2)),
    eind,
    ondergrond: og,
    gebiedenDetail: inGebied,
    horecaLijst: kort(hor, 20),
    toilettenLijst: kort(toil, 6).map(zonder),
    parkerenLijst: kort(park, 8).map(zonder),
    haltesLijst: halUniek.slice(0, 6).map(zonder),
    veerLijst: kort(ferry, 3).map(zonder),
    stationsLijst: st,
    knooppuntenLijst: kn.map(({ nr, lat, lon, osm }) => ({ nr, lat, lon, osm })),
    osmcGeschiedenis: geschiedenis[rel.id] || null,
    osmTijd,
  }
  await writeFile(new URL(`public/data/route/${id}.json`, root), JSON.stringify(detail))

  // dekking
  dekking.totaal++
  dekking.perSoort[srt] ??= { totaal: 0, osmc: 0, colour: 0, naam: 0, geen: 0, standaard: 0, gecontroleerd: 0 }
  const ps = dekking.perSoort[srt]
  ps.totaal++
  ps[m.bron]++
  dekking.bron[m.bron] = (dekking.bron[m.bron] || 0) + 1
  if (isStandaardpatroon(m)) { dekking.standaardpatroon++; ps.standaard++ }
  if (t['survey:date']) { dekking.gecontroleerd++; ps.gecontroleerd++ }
  for (const fg of m.voorgrond) dekking.vormen[fg.vorm] = (dekking.vormen[fg.vorm] || 0) + 1
  if (m.bron === 'osmc' && !m.voorgrond.length) dekking.vormen['(effen)'] = (dekking.vormen['(effen)'] || 0) + 1
  for (const g of inGebied) dekking.gebieden[g.id] = (dekking.gebieden[g.id] || 0) + 1
  if (srt === 'lokaal') for (const g of inGebied) dekking.gebiedenLokaal[g.id] = (dekking.gebiedenLokaal[g.id] || 0) + 1
  if (srt === 'lokaal') for (const r of samenvatting.regios) dekking.regios[r] = (dekking.regios[r] || 0) + 1
  dekking.route[t.route] = (dekking.route[t.route] || 0) + 1
}

index.sort((a, b) => a.naam.localeCompare(b.naam, 'nl'))
dekking.osmTijd = osmTijd
dekking.gebiedenZonderRoutes = gebieden.filter((g) => !dekking.gebieden[g.id]).map((g) => g.id)

const schrijf = (p, d) => writeFile(new URL(`public/data/${p}`, root), JSON.stringify(d))
await schrijf('routes.json', { osmTijd, routes: index })
await schrijf('lijnen.json', lijnen)
await schrijf('knooppunten.json', knooppunten)
await schrijf('stations.json', stationsUniek.map(({ lat, lon, naam }) => ({ lat: r5(lat), lon: r5(lon), naam })))
await schrijf('gebieden.json', gebieden.map(({ rings, bbox, ...g }) => ({ ...g, bbox, rings: rings.map((r) => vereenvoudig(r, 25).map((p) => [r5(p[0]), r5(p[1])])) })))
await schrijf('dekking.json', dekking)
await schrijf('gemeenten.json', gemeenten.map((g) => ({ naam: g.naam, regio: g.regio, bbox: g.bbox.map(r5), rings: g.rings.map((r) => vereenvoudig(r, 60).map((p) => [r5(p[0]), r5(p[1])])) })))
await schrijf('plaatsen.json', plaatsen.map((p) => ({ lat: r5(p.lat), lon: r5(p.lon), naam: p.naam, soort: p.soort })))

console.log(`${index.length} routes`, JSON.stringify(dekking.bron), `standaardpatroon ${dekking.standaardpatroon}, gecontroleerd ${dekking.gecontroleerd}`)
console.log('per soort', JSON.stringify(dekking.perSoort))
console.log('route-tag', JSON.stringify(dekking.route), 'lokale routes per regio', JSON.stringify(dekking.regios))
console.log('gebieden', JSON.stringify(dekking.gebieden), 'zonder routes:', dekking.gebiedenZonderRoutes.join(', '))
