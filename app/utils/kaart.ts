// Gedeelde Leaflet-instellingen.
import type * as Leaflet from 'leaflet'
import { KLEUREN, type Markering } from '#shared/markering'

export async function leaflet(): Promise<typeof Leaflet> {
  return (await import('leaflet')).default
}

export function basisLagen(L: typeof Leaflet, map: Leaflet.Map) {
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-bijdragers',
  }).addTo(map)
  const topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    maxZoom: 17,
    attribution: '© OpenStreetMap-bijdragers, SRTM | stijl © <a href="https://opentopomap.org">OpenTopoMap</a>',
  })
  const wmt = L.tileLayer('https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png', {
    maxZoom: 18, opacity: 0.85,
    attribution: 'wandelroutes © <a href="https://hiking.waymarkedtrails.org">Waymarked Trails</a>',
  })
  L.control.layers({ 'OpenStreetMap': osm, 'Topografisch': topo }, { 'Alle gemarkeerde routes (Waymarked Trails)': wmt }, { position: 'topright' }).addTo(map)
  L.control.scale({ imperial: false }).addTo(map)
}

export function lijnHex(m: Markering): string {
  const k = m.lijnkleur
  if (!k) return '#5b6b62'
  if (k === 'white') return '#8c8c8c'
  if (k === 'yellow') return '#e0b000'
  return KLEUREN[k].hex
}

export const NH_BOUNDS: [[number, number], [number, number]] = [[52.17, 4.45], [53.2, 5.35]]

// OSM-namen zijn door iedereen te bewerken: escapen voordat ze in Leaflet-HTML (tooltips, popups) gaan.
export const esc = (v: unknown) => String(v ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!)

// Alleen http(s)-links uit OSM-tags tonen; geen javascript:- of data:-URL's.
export function veiligeUrl(u: string | null | undefined): string | null {
  if (!u) return null
  try {
    const url = new URL(u.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}
