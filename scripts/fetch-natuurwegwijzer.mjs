// Haalt feiten over gemarkeerde routes op bij natuurwegwijzer.nl (initiatief van natuurorganisaties in
// Noord-Holland, met steun van de provincie): naam, lengte, beheerder, startpunt, parkeren en markering.
// Alleen feiten, geen beschrijvende teksten; de app linkt altijd naar de bronpagina.
// Beperkt tot de duinen van Bergen, Egmond, Bakkum en Castricum: daar ontbreken de PWN-routes in OSM.
// Resultaat: data/natuurwegwijzer.json (in git).
import { writeFile } from 'node:fs/promises'

const BASIS = 'https://www.natuurwegwijzer.nl'
const UA = 'wandelroutes-nh/0.1 (persoonlijk project)'
const SELECTIE = /duinen-bij-(bergen|egmond|bakkum|castricum)|bergerbos|monnikenpad/
const wacht = (ms) => new Promise((r) => setTimeout(r, ms))

async function html(pad) {
  const res = await fetch(BASIS + pad, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`${pad}: ${res.status}`)
  return res.text()
}
const ent = (s) => s.replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&nbsp;|&#160;/g, ' ')
const tokens = (h) => ent(h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, '\n')).split('\n').map((s) => s.trim()).filter(Boolean)

// 1. routelijst doorbladeren
const paden = new Set()
for (let p = 1; p < 50; p++) {
  const h = await html(`/route?page=${p}`)
  const nieuw = [...h.matchAll(/href="(\/route\/\d+\/[^"]+)"/g)].map((m) => m[1]).filter((x) => !paden.has(x))
  if (!nieuw.length) break
  nieuw.forEach((x) => paden.add(x))
  await wacht(400)
}
const gekozen = [...paden].filter((p) => SELECTIE.test(p) && !/kano|mountainbike|fiets/.test(p))
console.log(`${paden.size} routes op natuurwegwijzer, ${gekozen.length} geselecteerd`)

// 2. per route de feiten
const routes = []
for (const pad of gekozen) {
  const h = await html(pad)
  const t = tokens(h)
  const na = (label) => { const i = t.indexOf(label); return i >= 0 ? t[i + 1] : null }
  const km = t.indexOf('KM')
  const ll = /lat_lng&quot;:&quot;([\d.]+),([\d.]+)/.exec(h)
  const r = t.indexOf('Route')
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
    start: ll ? [+ll[1], +ll[2]] : null,
  })
  await wacht(400)
}
routes.sort((a, b) => a.naam.localeCompare(b.naam, 'nl'))
await writeFile(new URL('../data/natuurwegwijzer.json', import.meta.url), JSON.stringify({ opgehaald: new Date().toISOString().slice(0, 10), bron: BASIS, routes }, null, 1))
for (const r of routes) console.log(`${r.naam} | ${r.km} km | ${r.beheerder} | ${r.markering}`)
