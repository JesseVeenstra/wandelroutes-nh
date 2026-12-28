// Zet de ruwe Overpass-data (data/raw/) om naar compacte bestanden voor de app (public/data/).
//   routes.json         index met samenvatting per route (voor lijst en filters)
//   lijnen.json         vereenvoudigde lijnen voor de overzichtskaart
//   route/<id>.json     volledige lijn + praktische info per route
//   gebieden.json       gebieden met regels + vereenvoudigde grens
//   knooppunten.json    wandelknooppunten
//   stations.json       treinstations (voor eigen routes)
//   dekking.json        hoe compleet osmc:symbol en de routes zijn
// Routes van natuurwegwijzer.nl (data/natuurwegwijzer.json) verrijken de OSM-route met dezelfde naam,
// of komen erbij als route zonder lijn (alleen startpunt) als OSM ze niet heeft.
import { readFileSync } from 'node:fs'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import { markeringUitTags, markeringUitTekst, isStandaardpatroon } from '../shared/markering.ts'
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
const natuurRaw = existsSync(new URL('data/raw/natuur.json', root)) ? lees('data/raw/natuur.json').elements : []
const gebiedRegels = lees('data/gebieden.json')
const osmTijd = lees('data/raw/routes.json').osm3s?.timestamp_osm_base
const wegwijzer = existsSync(new URL('data/natuurwegwijzer.json', root)) ? lees('data/natuurwegwijzer.json').routes : []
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
function plaatsenBij(samples, maxM = 1500) {
  return nabij(plIndex, samples, maxM)
    .filter((p) => p.soort !== 'hamlet' || p.afstand < 400)
    .sort((a, b) => a.afstand - b.afstand)
    .slice(0, 4)
    .map((p) => p.naam)
}

// ---------- omgeving: benoemde natuurgebieden, bossen, heides en parken ----------
function oppervlakteHa(ring) {
  let a = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][1] + ring[i][1]) * (ring[j][0] - ring[i][0])
  const lat = ring[0][0] * Math.PI / 180
  return Math.abs(a / 2) * 111320 * 111320 * Math.cos(lat) / 10000
}
function natuurSoort(t) {
  if (t.leisure === 'park') return 'park'
  if (t.landuse === 'forest' || t.natural === 'wood') return 'bos'
  if (t.natural === 'heath') return 'heide'
  if (t.natural === 'dune') return 'duinen'
  if (t.natural === 'wetland') return 'moeras'
  return 'natuurgebied'
}
const natuurPerNaam = new Map()
for (const el of natuurRaw) {
  const t = el.tags || {}
  if (!t.name) continue
  const rings = ringen(el).map((r) => vereenvoudig(r, 20))
  const ha = rings.reduce((s, r) => s + oppervlakteHa(r), 0)
  if (ha < 5) continue // plantsoentjes en bosjes overslaan
  const soort = natuurSoort(t)
  const bestaand = natuurPerNaam.get(t.name)
  // dezelfde naam als natuurgebied én als bos: één keer, met de grootste vorm
  if (bestaand && bestaand.ha >= ha) continue
  natuurPerNaam.set(t.name, { naam: t.name, soort, ha, rings, bbox: bboxVan(rings.flat()) })
}
const natuur = [...natuurPerNaam.values()]
// Gebieden waar minstens 10% van de punten in ligt (of, met weinig punten, minstens één), grootste aandeel eerst.
function omgevingVan(punten, minAandeel = 0.1) {
  const stap = Math.max(1, Math.floor(punten.length / 120))
  const deel = punten.filter((_, i) => i % stap === 0)
  const b = bboxVan(deel)
  const tel = []
  for (const g of natuur) {
    const [s, w, n, e] = g.bbox
    if (b[2] < s || b[0] > n || b[3] < w || b[1] > e) continue
    const k = deel.filter((p) => p[0] >= s && p[0] <= n && p[1] >= w && p[1] <= e && binnen(p, g.rings)).length
    if (k && k / deel.length >= minAandeel) tel.push({ g, k })
  }
  return tel.sort((a, b) => b.k - a.k || b.g.ha - a.g.ha).slice(0, 4).map(({ g }) => ({ naam: g.naam, soort: g.soort }))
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

// Strengste regel wint: één stuk zonder honden betekent "nee".
function regelsVan(inGebied, t = {}) {
  const regels = inGebied.map((x) => gebiedRegels.find((g) => g.id === x.id))
  const toegang = regels.some((g) => g.toegang.status === 'kaart') ? 'kaart' : regels.some((g) => g.toegang.status === 'gratis') ? 'gratis' : 'onbekend'
  let hond = 'onbekend'
  for (const st of ['nee', 'deels', 'aangelijnd', 'ja']) if (regels.some((g) => g.hond.status === st)) { hond = st; break }
  if (t.dog) hond = t.dog === 'no' ? 'nee' : t.dog === 'leashed' ? 'aangelijnd' : t.dog === 'yes' ? 'ja' : hond
  return { toegang, hond }
}

// Treinstations binnen 5 km, dichtstbijzijnde eerst.
function stationsBij(samples) {
  const stap = Math.max(1, Math.floor(samples.length / 200))
  return stationsUniek
    .map((s) => {
      let d = Infinity
      for (let i = 0; i < samples.length; i += stap) d = Math.min(d, afstand(samples[i], [s.lat, s.lon]))
      return { ...s, afstand: Math.round(d) }
    })
    .filter((s) => s.afstand < 5000)
    .sort((a, b) => a.afstand - b.afstand)
    .slice(0, 3)
}
// haltes ontdubbelen op naam (beide richtingen hebben een eigen paal)
function uniekeHaltes(hal) {
  const out = []
  for (const h of hal.sort((a, b) => a.afstand - b.afstand)) if (!out.some((o) => o.naam && o.naam === h.naam && o.soort === h.soort)) out.push(h)
  return out
}

// ---------- natuurwegwijzer ----------
// "Duinen bij Bergen - De Meertjes" en "De Meertjes" zijn dezelfde route; woorden als "rondje" en "pad" tellen niet mee.
const normNaam = (s) => s.toLowerCase().replace(/^duinen bij [\p{L}-]+ - /u, '').replace(/[^\p{L}0-9 ]/gu, '').replace(/\b(rondje|route|pad|de|het|t)\b/g, ' ').replace(/\s+/g, ' ').trim()
// hele woorden: "gele" mag niet matchen met "Vogelenzang"
const bevat = (a, b) => b.length > 3 && ` ${a} `.includes(` ${b} `)
const zelfdeNaam = (a, b) => a === b || bevat(a, b) || bevat(b, a)
const wwNaam = (w) => w.naam.replace(/^Duinen bij [\p{L}-]+ - /u, '')
const wwInfo = (w) => ({ id: w.id, url: w.url, naam: w.naam, gebied: w.regio, km: w.km, beheerder: w.beheerder, startpunt: w.startpunt, parkeren: w.parkeren, kenschets: w.kenschets, markering: wwMarkering(w) })
const wwMarkering = (w) => markeringUitTekst(w.markering || '')
const gekoppeld = new Set()
// Natuurwegwijzer-route met dezelfde naam waarvan het startpunt binnen 8 km van de lijn ligt.
// De lengte moet ongeveer kloppen (OSM rekent aanlooproutes soms mee).
function wegwijzerVoor(naam, samples, km) {
  const n = normNaam(naam)
  if (n.length < 3) return null
  let best = null
  for (const w of wegwijzer) {
    const wn = normNaam(w.naam)
    if (!zelfdeNaam(wn, n)) continue
    if (w.km && Math.abs(km - w.km) / w.km > 0.5) continue
    // Zonder startpunt alleen bij precies dezelfde naam; een gedeeltelijke naam moet binnen 3 km beginnen.
    if (!w.start) { if (wn === n && !best) best = { w, d: 9999 }; continue }
    const stap = Math.max(1, Math.floor(samples.length / 300))
    let d = Infinity
    for (let i = 0; i < samples.length; i += stap) d = Math.min(d, afstand(samples[i], w.start))
    if (d < (wn === n ? 8000 : 3000) && (!best || d < best.d)) best = { w, d }
  }
  return best?.w ?? null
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

const details = []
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
  const { toegang, hond } = regelsVan(inGebied, t)

  // nabijheid
  const hor = nabij(idx.horeca, samplesAll, 250)
  const toil = nabij(idx.toiletten, samplesAll, 250)
  const park = nabij(idx.parkeren, samplesAll, 350)
  const hal = nabij(idx.halte, samplesAll, 400)
  const ferry = nabij(idx.veer, samples, 600).filter((v) => /veer|pont|ferry|TESO|haven/i.test(v.naam || ''))
  const kn = nabij(knIndex, samples, 25).sort((a, b) => a.pos - b.pos)
  const st = stationsBij(samples)
  const halUniek = uniekeHaltes(hal)

  const mOsm = markeringUitTags(t)
  const srt = soort(t, mOsm)
  const gems = gemeentenVan(samples, bbox)
  const id = String(rel.id)
  const naam = t.name || [t.ref, t.from && t.to ? `${t.from} – ${t.to}` : null].filter(Boolean).join(' ') || `Route ${rel.id}`

  // Natuurwegwijzer weet vaak de vorm als OSM alleen een kleur heeft (of het bulkpatroon).
  const ww = srt === 'lokaal' || srt === 'overig' ? wegwijzerVoor(naam, samples, lengteM / 1000) : null
  const wwM = ww ? wwMarkering(ww) : null
  // alleen een echte markering (geen "?"), en alleen als OSM niet zelf iets specifieks heeft
  const vervangen = !!wwM && !!wwM.lijnkleur && (mOsm.bron !== 'osmc' || isStandaardpatroon(mOsm))
  const m = vervangen ? wwM : mOsm

  const samenvatting = {
    id,
    naam,
    soort: srt,
    ref: t.ref || null,
    km: Math.round(lengteM / 100) / 10,
    rondje,
    beheerder: t.operator || ww?.beheerder || null,
    markering: m,
    gecontroleerd: t['survey:date'] || null,
    standaard: isStandaardpatroon(m),
    wegwijzer: ww ? ww.url : null,
    gebieden: inGebied.map((g) => g.id),
    gemeenten: gems.map((g) => g.naam),
    regios: [...new Set(gems.map((g) => g.regio).filter(Boolean))],
    plaatsen: plaatsenBij(samples),
    omgeving: omgevingVan(samples),
    kenschets: ww?.kenschets ?? null,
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
    markeringOsm: vervangen ? mOsm : null,
    wegwijzerInfo: ww ? wwInfo(ww) : null,
  }
  details.push({ detail, samenvatting, mOsm, ww })

  // dekking
  dekking.totaal++
  dekking.perSoort[srt] ??= { totaal: 0, osmc: 0, colour: 0, naam: 0, geen: 0, standaard: 0, gecontroleerd: 0 }
  const ps = dekking.perSoort[srt]
  ps.totaal++
  // dekking telt wat OSM zelf zegt, zonder de aanvulling van natuurwegwijzer
  ps[mOsm.bron]++
  dekking.bron[mOsm.bron] = (dekking.bron[mOsm.bron] || 0) + 1
  if (isStandaardpatroon(mOsm)) { dekking.standaardpatroon++; ps.standaard++ }
  if (t['survey:date']) { dekking.gecontroleerd++; ps.gecontroleerd++ }
  for (const fg of mOsm.voorgrond) dekking.vormen[fg.vorm] = (dekking.vormen[fg.vorm] || 0) + 1
  if (mOsm.bron === 'osmc' && !mOsm.voorgrond.length) dekking.vormen['(effen)'] = (dekking.vormen['(effen)'] || 0) + 1
  for (const g of inGebied) dekking.gebieden[g.id] = (dekking.gebieden[g.id] || 0) + 1
  if (srt === 'lokaal') for (const g of inGebied) dekking.gebiedenLokaal[g.id] = (dekking.gebiedenLokaal[g.id] || 0) + 1
  if (srt === 'lokaal') for (const r of samenvatting.regios) dekking.regios[r] = (dekking.regios[r] || 0) + 1
  dekking.route[t.route] = (dekking.route[t.route] || 0) + 1
}

// Eén natuurwegwijzer-route hoort bij één OSM-route: die met de best passende lengte.
const winnaar = new Map()
for (const x of details) {
  if (!x.ww) continue
  const score = Math.abs(x.samenvatting.km - (x.ww.km ?? x.samenvatting.km))
  const w = winnaar.get(x.ww.id)
  if (!w || score < w.score) winnaar.set(x.ww.id, { x, score })
}
for (const x of details) {
  if (x.ww && winnaar.get(x.ww.id).x !== x) {
    // verloren: terug naar alleen OSM
    for (const o of [x.samenvatting, x.detail]) Object.assign(o, { markering: x.mOsm, standaard: isStandaardpatroon(x.mOsm), wegwijzer: null, kenschets: null })
    Object.assign(x.detail, { markeringOsm: null, wegwijzerInfo: null })
    x.ww = null
  }
  if (x.ww) gekoppeld.add(x.ww.id)
  await writeFile(new URL(`public/data/route/${x.detail.id}.json`, root), JSON.stringify(x.detail))
}

// ---------- natuurwegwijzer-routes die niet in OSM staan: alleen een startpunt ----------
dekking.wegwijzer = { totaal: wegwijzer.length, gekoppeld: gekoppeld.size, zonderLijn: 0, zonderStart: wegwijzer.filter((w) => !w.start).map((w) => w.naam), markering: 0 }
for (const w of wegwijzer) {
  if (gekoppeld.has(w.id) || !w.start || !w.km) continue
  const start = [r5(w.start[0]), r5(w.start[1])]
  // Het startpunt ligt vaak net buiten het gebied (bij de ingang): kijk ook 400 m eromheen.
  const rondom = [start, ...Array.from({ length: 8 }, (_, i) => [start[0] + 0.0036 * Math.cos((i * Math.PI) / 4), start[1] + 0.0058 * Math.sin((i * Math.PI) / 4)])]
  const inGebied = gebieden
    .filter((g) => g.rings.length && rondom.some((p) => binnen(p, g.rings)))
    .map((g) => ({ id: g.id, aandeel: Math.round((rondom.filter((p) => binnen(p, g.rings)).length / rondom.length) * 100) }))
  const { toegang, hond } = regelsVan(inGebied)
  const samples = [start]
  const hor = nabij(idx.horeca, samples, 600)
  const toil = nabij(idx.toiletten, samples, 600)
  const park = nabij(idx.parkeren, samples, 500)
  const halUniek = uniekeHaltes(nabij(idx.halte, samples, 800))
  const st = stationsBij(samples)
  const gems = gemeentenVan(samples)
  const m = wwMarkering(w) ?? { bron: 'geen', raw: 'Natuurwegwijzer.nl noemt geen markering; misschien is de route niet bewegwijzerd.', lijnkleur: null, achtergrond: null, voorgrond: [] }
  if (m.lijnkleur) dekking.wegwijzer.markering++
  // Zonder lijn weten we niet welke kant de route op gaat: een vak rond het startpunt, ongeveer zo groot als de lus.
  const r = Math.min(0.03, Math.max(0.005, (w.km * 1000) / 3 / 111000))
  const bbox = [start[0] - r, start[1] - r * 1.6, start[0] + r, start[1] + r * 1.6].map(r5)
  // omgeving: het startpunt plus twee ringen eromheen (400 m en halverwege het vak)
  const ring = (d) => Array.from({ length: 8 }, (_, i) => [start[0] + d * Math.cos((i * Math.PI) / 4), start[1] + d * 1.6 * Math.sin((i * Math.PI) / 4)])
  const omgeving = omgevingVan([start, ...ring(0.0036), ...ring(r / 2)], 0.15)
  const id = `nww-${w.id}`
  const samenvatting = {
    id,
    naam: wwNaam(w),
    soort: 'lokaal',
    ref: null,
    km: w.km,
    // zonder lijn weten we het alleen als de naam het zegt
    rondje: /\b(rondje|ronde|rondwandeling)\b/i.test(w.naam) ? true : null,
    beheerder: w.beheerder || null,
    markering: m,
    gecontroleerd: null,
    standaard: false,
    wegwijzer: w.url,
    zonderLijn: true,
    gebieden: inGebied.map((g) => g.id),
    gemeenten: gems.map((g) => g.naam),
    regios: [...new Set(gems.map((g) => g.regio).filter(Boolean))],
    // plaats uit de titel ("Duinen bij Bergen") voorop; zonder lijn verder zoeken dan 1,5 km
    plaatsen: [...new Set([/^Duinen bij ([\p{L}-]+) - /u.exec(w.naam)?.[1], ...plaatsenBij(samples, 3000)].filter(Boolean))].slice(0, 4),
    omgeving,
    kenschets: w.kenschets ?? null,
    toegang,
    hond,
    modder: null,
    horeca: hor.length,
    station: st[0] ? { naam: st[0].naam, m: st[0].afstand } : null,
    halte: halUniek.length > 0,
    parkeren: park.length > 0 || /gratis|parkeer|parkeren/i.test(w.parkeren || ''),
    knooppunten: 0,
    bbox,
    start,
  }
  index.push(samenvatting)
  await writeFile(new URL(`public/data/route/${id}.json`, root), JSON.stringify({
    ...samenvatting,
    tags: {},
    segmenten: [],
    zijsegmenten: [],
    eind: start,
    ondergrond: {},
    gebiedenDetail: inGebied,
    horecaLijst: kort(hor, 10),
    toilettenLijst: kort(toil, 4).map(zonder),
    parkerenLijst: kort(park, 5).map(zonder),
    haltesLijst: halUniek.slice(0, 5).map(zonder),
    veerLijst: [],
    stationsLijst: st,
    knooppuntenLijst: [],
    osmcGeschiedenis: null,
    markeringOsm: null,
    wegwijzerInfo: wwInfo(w),
  }))
  dekking.wegwijzer.zonderLijn++
  for (const r of samenvatting.regios) dekking.regios[r] = (dekking.regios[r] || 0) + 1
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
console.log('natuurwegwijzer', JSON.stringify(dekking.wegwijzer))
console.log('gebieden', JSON.stringify(dekking.gebieden), 'zonder routes:', dekking.gebiedenZonderRoutes.join(', '))
