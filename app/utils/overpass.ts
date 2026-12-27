// Live POI's rond een eigen route ophalen bij Overpass (de vaste routes hebben die al in hun JSON).
import { bemonster, vereenvoudig, afstand, type Punt } from '#shared/geo'
import type { Poi, EigenRoute } from '~/utils/types'

const SOORT: Record<string, string> = { cafe: 'café', restaurant: 'restaurant', pub: 'kroeg', bar: 'bar', biergarten: 'biertuin', ice_cream: 'ijs' }

export async function haalPoisRondom(segmenten: Punt[][]): Promise<NonNullable<EigenRoute['pois']>> {
  // Overpass accepteert een lijn als "around": lat,lon,lat,lon,…
  const lijn = segmenten.flatMap((s) => vereenvoudig(s, 60)).slice(0, 400)
  const ll = lijn.map(([a, b]) => `${a.toFixed(5)},${b.toFixed(5)}`).join(',')
  const q = `[out:json][timeout:60];(
    nwr["amenity"~"^(cafe|restaurant|pub|bar|biergarten|ice_cream)$"](around:250,${ll});
    nwr["amenity"="toilets"](around:250,${ll});
    nwr["amenity"="parking"]["access"!~"^(private|customers|no|permit)$"](around:350,${ll});
    node["highway"="bus_stop"](around:400,${ll});
    node["railway"="tram_stop"](around:400,${ll});
  );out center tags;`
  const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }) })
  if (!res.ok) throw new Error(`Overpass gaf ${res.status}. Probeer het later opnieuw.`)
  const els = (await res.json()).elements as any[]
  const samples = bemonster(segmenten, 40)
  const poi = (e: any): Poi => {
    const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon
    let d = Infinity, idx = 0
    samples.forEach((p, i) => { const dk = afstand(p, [lat, lon]); if (dk < d) { d = dk; idx = i } })
    return { lat, lon, naam: e.tags.name ?? null, osm: `${e.type}/${e.id}`, afstand: Math.round(d), pos: idx / Math.max(1, samples.length - 1) }
  }
  const op = (a: Poi, b: Poi) => a.afstand - b.afstand
  const horecaLijst = els.filter((e) => SOORT[e.tags.amenity]).map((e) => ({ ...poi(e), soort: SOORT[e.tags.amenity], open: e.tags.opening_hours ?? null, hond: e.tags.dog ?? null, site: e.tags.website ?? null })).sort(op).slice(0, 20)
  const toilettenLijst = els.filter((e) => e.tags.amenity === 'toilets').map((e) => ({ ...poi(e), fee: e.tags.fee ?? null })).sort(op).slice(0, 6)
  const parkerenLijst = els.filter((e) => e.tags.amenity === 'parking').map((e) => ({ ...poi(e), fee: e.tags.fee ?? null, plekken: +e.tags.capacity || null })).sort(op).slice(0, 8)
  const haltes = els.filter((e) => e.tags.highway === 'bus_stop' || e.tags.railway === 'tram_stop').map((e) => ({ ...poi(e), soort: e.tags.railway ? 'tram' : 'bus' })).sort(op)
  const haltesLijst: Poi[] = []
  for (const h of haltes) if (!haltesLijst.some((o) => o.naam && o.naam === h.naam)) haltesLijst.push(h)
  return { horecaLijst, toilettenLijst, parkerenLijst, haltesLijst: haltesLijst.slice(0, 6), opgehaald: new Date().toISOString() }
}
