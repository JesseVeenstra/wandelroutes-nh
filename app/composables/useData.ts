// Laadt de statische routedata (public/data) en maakt van eigen routes hetzelfde soort objecten,
// zodat lijst, filters en routepagina geen verschil hoeven te maken.
import { eigenMarkering, type Markering } from '#shared/markering'
import { afstand, bemonster, bboxVan, binnen, lijnLengte, r5, type Punt } from '#shared/geo'
import { regioVanGemeente } from '#shared/regios'
import type { RouteSamenvatting, RouteDetail, Gebied, EigenRoute, Hond, Toegang, RouteNotitie } from '~/utils/types'

const cache = new Map<string, Promise<unknown>>()
let basis = '/'
export const zetBasis = (b: string) => { basis = b.endsWith('/') ? b : `${b}/` }

function json<T>(pad: string): Promise<T> {
  if (!cache.has(pad)) {
    cache.set(pad, fetch(basis + pad.replace(/^\//, '')).then((r) => {
      if (!r.ok) throw new Error(`${pad}: ${r.status}`)
      return r.json()
    }).catch((e) => { cache.delete(pad); throw e }))
  }
  return cache.get(pad) as Promise<T>
}

export const laadIndex = () => json<{ osmTijd: string; routes: RouteSamenvatting[] }>('/data/routes.json')
export const laadLijnen = () => json<Record<string, Punt[][]>>('/data/lijnen.json')
export const laadGebieden = () => json<Gebied[]>('/data/gebieden.json')
export const laadKnooppunten = () => json<{ lat: number; lon: number; nr: string; osm: string }[]>('/data/knooppunten.json')
export const laadStations = () => json<{ lat: number; lon: number; naam: string | null }[]>('/data/stations.json')
export const laadGemeenten = () => json<{ naam: string; regio: string | null; bbox: [number, number, number, number]; rings: Punt[][] }[]>('/data/gemeenten.json')
export const laadPlaatsen = () => json<{ lat: number; lon: number; naam: string; soort: string }[]>('/data/plaatsen.json')
export const laadDekking = () => json<Record<string, any>>('/data/dekking.json')

// Strengste regel wint: één stuk zonder honden betekent "nee".
export function regelsUitGebieden(ids: string[], gebieden: Gebied[]): { toegang: Toegang; hond: Hond } {
  const gs = gebieden.filter((g) => ids.includes(g.id))
  const toegang: Toegang = gs.some((g) => g.toegang.status === 'kaart') ? 'kaart' : gs.some((g) => g.toegang.status === 'gratis') ? 'gratis' : 'onbekend'
  const volgorde: Hond[] = ['nee', 'deels', 'aangelijnd', 'ja']
  const hond = volgorde.find((s) => gs.some((g) => g.hond.status === s)) ?? 'onbekend'
  return { toegang, hond }
}

// Markering, hond en toegang zoals jij ze hebt vastgelegd gaan voor OSM en de gebiedsregels.
export function metNotitie<T extends RouteSamenvatting>(r: T, n: RouteNotitie | undefined): T & { osmMarkering: Markering } {
  return {
    ...r,
    osmMarkering: r.markering,
    markering: n?.markering ? eigenMarkering(n.markering.kleur, n.markering.vorm, n.markering.achtergrond) : r.markering,
    hond: n?.hond ?? r.hond,
    toegang: n?.toegang ?? r.toegang,
    bbox: r.zonderLijn && n?.lijn?.length ? (bboxVan(n.lijn.flat()).map(r5) as T['bbox']) : r.bbox,
  }
}

export async function eigenDetail(r: EigenRoute): Promise<RouteDetail> {
  const [gebieden, stations, knooppunten, gemeentenAlle, plaatsenAlle] = await Promise.all([laadGebieden(), laadStations(), laadKnooppunten(), laadGemeenten(), laadPlaatsen()])
  const segs = r.segmenten
  const samples = bemonster(segs, 40)
  const km = Math.round(segs.reduce((s, x) => s + lijnLengte(x), 0) / 100) / 10
  const start = segs[0]![0]!
  const eind = segs.at(-1)!.at(-1)!
  const bbox = bboxVan(segs.flat())
  const stap = Math.max(1, Math.floor(samples.length / 300))

  const gebiedenDetail = gebieden
    .filter((g) => !(bbox[2] < g.bbox[0] || bbox[0] > g.bbox[2] || bbox[3] < g.bbox[1] || bbox[1] > g.bbox[3]))
    .map((g) => {
      let tel = 0, totaal = 0
      for (let i = 0; i < samples.length; i += stap) { totaal++; if (binnen(samples[i]!, g.rings)) tel++ }
      return { id: g.id, aandeel: Math.round((tel / totaal) * 100) }
    })
    .filter((g) => g.aandeel > 5)
  const ids = gebiedenDetail.map((g) => g.id)
  const regels = regelsUitGebieden(ids, gebieden)

  const nabijSt = stations
    .map((s) => {
      let d = Infinity
      for (let i = 0; i < samples.length; i += stap) d = Math.min(d, afstand(samples[i]!, [s.lat, s.lon]))
      return { ...s, osm: '', soort: 'trein', afstand: Math.round(d) }
    })
    .filter((s) => s.afstand < 5000).sort((a, b) => a.afstand - b.afstand).slice(0, 3)

  const kn = knooppunten
    .filter((k) => k.lat > bbox[0] - 0.001 && k.lat < bbox[2] + 0.001 && k.lon > bbox[1] - 0.001 && k.lon < bbox[3] + 0.001)
    .map((k) => {
      let d = Infinity, idx = 0
      samples.forEach((p, i) => { const dk = afstand(p, [k.lat, k.lon]); if (dk < d) { d = dk; idx = i } })
      return { ...k, d, idx }
    })
    .filter((k) => k.d < 25).sort((a, b) => a.idx - b.idx)

  // gemeenten (≥10% van de route) en de dichtstbijzijnde plaatsen
  const telGem = new Map<string, number>()
  let n = 0
  for (let i = 0; i < samples.length; i += stap) {
    n++
    const g = gemeentenAlle.find((g) => samples[i]![0] >= g.bbox[0] && samples[i]![0] <= g.bbox[2] && samples[i]![1] >= g.bbox[1] && samples[i]![1] <= g.bbox[3] && binnen(samples[i]!, g.rings))
    if (g) telGem.set(g.naam, (telGem.get(g.naam) ?? 0) + 1)
  }
  const gemeenten = [...telGem.entries()].filter(([, c]) => c / n >= 0.1).sort((a, b) => b[1] - a[1]).map(([g]) => g)
  const regios = [...new Set(gemeenten.map(regioVanGemeente).filter((x): x is string => !!x))]
  const plaatsen = plaatsenAlle
    .filter((p) => p.lat > bbox[0] - 0.02 && p.lat < bbox[2] + 0.02 && p.lon > bbox[1] - 0.03 && p.lon < bbox[3] + 0.03)
    .map((p) => ({ naam: p.naam, soort: p.soort, d: Math.min(...samples.filter((_, i) => i % stap === 0).map((s) => afstand(s, [p.lat, p.lon]))) }))
    .filter((p) => p.d < (p.soort === 'hamlet' ? 400 : 1500))
    .sort((a, b) => a.d - b.d).slice(0, 4).map((p) => p.naam)

  const p = r.pois
  return {
    id: r.id,
    naam: r.naam,
    soort: 'eigen',
    ref: null,
    km,
    rondje: afstand(start, eind) < 300,
    beheerder: r.beheerder,
    markering: r.markering ? eigenMarkering(r.markering.kleur, r.markering.vorm, r.markering.achtergrond) : { bron: 'geen', lijnkleur: null, achtergrond: null, voorgrond: [] },
    gecontroleerd: null,
    gebieden: ids,
    gemeenten,
    regios,
    plaatsen,
    toegang: regels.toegang,
    hond: regels.hond,
    modder: null,
    horeca: p ? p.horecaLijst.length : null,
    station: nabijSt[0] ? { naam: nabijSt[0].naam, m: nabijSt[0].afstand } : null,
    halte: p ? p.haltesLijst.length > 0 : null,
    parkeren: p ? p.parkerenLijst.length > 0 : null,
    knooppunten: kn.length,
    bbox: bbox.map(r5) as RouteDetail['bbox'],
    start,
    tags: r.website ? { website: r.website } : {},
    segmenten: segs,
    zijsegmenten: [],
    eind,
    ondergrond: {},
    gebiedenDetail,
    horecaLijst: p?.horecaLijst ?? [],
    toilettenLijst: p?.toilettenLijst ?? [],
    parkerenLijst: p?.parkerenLijst ?? [],
    haltesLijst: p?.haltesLijst ?? [],
    veerLijst: [],
    stationsLijst: nabijSt,
    knooppuntenLijst: kn.map(({ nr, lat, lon, osm }) => ({ nr, lat, lon, osm })),
    osmcGeschiedenis: null,
    poisLive: !!p,
  }
}

export const eigenSamenvatting = async (r: EigenRoute): Promise<RouteSamenvatting> => {
  const d = await eigenDetail(r)
  const { tags, segmenten, zijsegmenten, eind, ondergrond, gebiedenDetail, horecaLijst, toilettenLijst, parkerenLijst, haltesLijst, veerLijst, stationsLijst, knooppuntenLijst, osmcGeschiedenis, poisLive, markeringOsm, wegwijzerInfo, lijnVanJou, ...s } = d
  return s
}

export async function laadDetail(id: string): Promise<RouteDetail | null> {
  if (id.startsWith('eigen-')) {
    const r = useMijnData().eigenRoute(id)
    return r ? eigenDetail(r) : null
  }
  let d: RouteDetail
  try {
    d = await json<RouteDetail>(`/data/route/${id}.json`)
  } catch {
    return null
  }
  // Route zonder lijn: gebruik de GPX die je er zelf bij hebt gezet.
  const lijn = d.zonderLijn ? useMijnData().notitie(id).lijn : undefined
  if (!lijn?.length) return d
  return { ...d, segmenten: lijn, eind: lijn.at(-1)!.at(-1)!, bbox: bboxVan(lijn.flat()).map(r5) as RouteDetail['bbox'], lijnVanJou: true }
}
