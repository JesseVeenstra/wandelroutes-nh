// Haalt feiten over gemarkeerde routes op bij natuurwegwijzer.nl (initiatief van natuurorganisaties in
// Noord-Holland, met steun van de provincie): naam, lengte, beheerder, startpunt, parkeren en markering.
// Alleen feiten plus de kenschets van één regel; geen beschrijvingen, foto's of reacties.
// De app linkt altijd naar de bronpagina. Alleen wandelroutes (icoon "walk" in de lijst), geen fiets- of kanoroutes.
// Resultaat: data/natuurwegwijzer.json (in git).
import { writeFile } from 'node:fs/promises'

const BASIS = 'https://www.natuurwegwijzer.nl'
const UA = 'wandelroutes-nh/0.1 (persoonlijk project)'
const wacht = (ms) => new Promise((r) => setTimeout(r, ms))

async function html(pad) {
  const res = await fetch(BASIS + pad, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`${pad}: ${res.status}`)
  return res.text()
}
const ent = (s) => s.replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&nbsp;|&#160;/g, ' ')
const tokens = (h) => ent(h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, '\n')).split('\n').map((s) => s.trim()).filter(Boolean)

// 1. routelijst doorbladeren; per kaartje het pad en het icoon (walk, bike, …)
const soortVan = new Map()
for (let p = 1; p < 60; p++) {
  const h = await html(`/route?page=${p}`)
  const kaartjes = [...h.matchAll(/<article>([\s\S]*?)<\/article>/g)].map((m) => m[1])
  const nieuw = kaartjes
    .map((k) => ({ pad: /href="(\/route\/\d+\/[^"]+)"/.exec(k)?.[1], icoon: /icon icon-([a-z-]+)/.exec(k)?.[1] ?? null }))
    .filter((x) => x.pad && !soortVan.has(x.pad))
  if (!nieuw.length) break
  for (const x of nieuw) soortVan.set(x.pad, x.icoon)
  await wacht(400)
}
const iconen = {}
for (const i of soortVan.values()) iconen[i] = (iconen[i] || 0) + 1
// zonder icoon: alleen als de naam niet op fietsen, kanoën of mountainbiken wijst
const gekozen = [...soortVan].filter(([pad, i]) => (i === 'walk' || (!i && !/kano|mountainbike|fiets|mtb/.test(pad)))).map(([pad]) => pad)
console.log(`${soortVan.size} routes op natuurwegwijzer, iconen ${JSON.stringify(iconen)}, ${gekozen.length} wandelroutes`)

// 2. per route de feiten
const routes = []
for (const pad of gekozen) {
  const h = await html(pad)
  const t = tokens(h)
  const na = (label) => { const i = t.indexOf(label); return i >= 0 ? t[i + 1] : null }
  const km = t.indexOf('KM')
  const ll = /lat_lng&quot;:&quot;([\d.]+),([\d.]+)/.exec(h)
  const r = t.indexOf('Route')
  if (r < 0) { console.warn(`${pad}: geen routegegevens`); continue }
  routes.push({
    id: +pad.split('/')[2],
    url: BASIS + pad,
    naam: t[r + 1],
    regio: t[r + 3] ?? null,
    km: km > 0 ? +t[km - 1].replace(',', '.') : null,
    beheerder: na('Beheerder'),
    startpunt: na('Startpunt'),
    parkeren: na('Parkeergelegenheid'),
    markering: na('Type markering'),
    // één regel van de beheerder, bijv. "Rijke natuur in een kalkarme omgeving"
    kenschets: na('Kenschets')?.slice(0, 160) ?? null,
    start: ll ? [+ll[1], +ll[2]] : null,
  })
  await wacht(400)
}
routes.sort((a, b) => a.naam.localeCompare(b.naam, 'nl'))
await writeFile(new URL('../data/natuurwegwijzer.json', import.meta.url), JSON.stringify({ opgehaald: new Date().toISOString().slice(0, 10), bron: BASIS, routes }, null, 1))
const tel = (f) => routes.filter(f).length
console.log(`${routes.length} routes; met markering ${tel((r) => r.markering)}, met start ${tel((r) => r.start)}, met km ${tel((r) => r.km)}, met kenschets ${tel((r) => r.kenschets)}`)
