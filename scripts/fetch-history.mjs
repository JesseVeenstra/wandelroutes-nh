// Voor routes waarvan osmc:symbol het standaardpatroon heeft (kleur:white_round:kleur_arrow):
// haal de geschiedenis op bij de OSM-API en bewaar eerdere osmc-waarden + de wijzigingsopmerking.
// Resultaat: data/osmc-geschiedenis.json (in git, want traag om op te halen). Alleen nieuwe ids worden opgehaald.
import { readFileSync, existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { parseOsmc, isStandaardpatroon } from '../shared/markering.ts'

const root = new URL('../', import.meta.url)
const UA = 'wandelroutes-nh/0.1 (persoonlijk project)'
const uit = new URL('data/osmc-geschiedenis.json', root)
const cache = existsSync(uit) ? JSON.parse(readFileSync(uit)) : {}
const rels = JSON.parse(readFileSync(new URL('data/raw/routes.json', root))).elements.filter((e) => e.type === 'relation')
const doel = rels.filter((r) => r.tags?.['osmc:symbol'] && isStandaardpatroon(parseOsmc(r.tags['osmc:symbol'])))
const nieuw = doel.filter((r) => !cache[r.id] || process.argv.includes('--opnieuw'))
console.log(`${doel.length} routes met standaardpatroon, ${nieuw.length} op te halen`)

const csCache = {}
async function get(url) {
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } })
    if (res.ok) return res.json()
    await new Promise((r) => setTimeout(r, 2000 * (i + 1)))
  }
  throw new Error(url)
}
const norm = (s) => s?.replace(/;/g, ':').trim()

let n = 0
for (const r of nieuw) {
  const hist = (await get(`https://api.openstreetmap.org/api/0.6/relation/${r.id}/history.json`)).elements
  const waarden = []
  for (const v of hist) {
    const o = norm(v.tags?.['osmc:symbol'])
    if (o && waarden.at(-1)?.osmc !== o) waarden.push({ osmc: o, sinds: v.timestamp.slice(0, 10), changeset: v.changeset })
  }
  const huidig = waarden.at(-1)
  let opmerking = null
  if (huidig) {
    csCache[huidig.changeset] ??= (await get(`https://api.openstreetmap.org/api/0.6/changeset/${huidig.changeset}.json`)).changeset?.tags ?? {}
    const t = csCache[huidig.changeset]
    opmerking = { comment: t.comment || null, source: t.source || null }
  }
  cache[r.id] = {
    eerder: waarden.slice(0, -1).filter((w) => !isStandaardpatroon(parseOsmc(w.osmc))).map(({ osmc, sinds }) => ({ osmc, sinds })),
    huidigSinds: huidig?.sinds ?? null,
    wijziging: opmerking,
  }
  if (++n % 25 === 0) { console.log(n); await writeFile(uit, JSON.stringify(cache, null, 1)) }
  await new Promise((res) => setTimeout(res, 250))
}
await writeFile(uit, JSON.stringify(cache, null, 1))
const metEerder = Object.values(cache).filter((c) => c.eerder.length).length
console.log(`klaar: ${Object.keys(cache).length} routes, ${metEerder} met een eerdere, specifiekere osmc-waarde`)
