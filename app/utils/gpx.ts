import type { Punt } from '#shared/geo'

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!)

// GPX 1.1 met één track; elk aaneengesloten stuk wordt een eigen segment.
export function maakGpx(naam: string, segmenten: Punt[][], omschrijving = '', link = ''): string {
  const segs = segmenten
    .map((s) => `    <trkseg>\n${s.map(([lat, lon]) => `      <trkpt lat="${lat}" lon="${lon}"/>`).join('\n')}\n    </trkseg>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="wandelroutes-nh" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${esc(naam)}</name>
    <desc>${esc(omschrijving)}</desc>
    <copyright author="OpenStreetMap-bijdragers"><license>https://opendatacommons.org/licenses/odbl/</license></copyright>
  </metadata>
  <trk>
    <name>${esc(naam)}</name>
    <desc>${esc(omschrijving)}</desc>${link ? `\n    <link href="${esc(link)}"/>` : ''}
${segs}
  </trk>
</gpx>
`
}

export function downloadTekst(bestandsnaam: string, inhoud: string, type = 'application/gpx+xml') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([inhoud], { type }))
  a.download = bestandsnaam
  a.click()
  URL.revokeObjectURL(a.href)
}

export const bestandsnaam = (naam: string) => naam.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'route'

// Leest tracks (trkseg) of anders routes (rte) uit een GPX-bestand.
export function leesGpx(xml: string): { naam: string | null; segmenten: Punt[][] } {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error('Dit is geen geldig GPX-bestand.')
  const pt = (el: Element): Punt => [+el.getAttribute('lat')!, +el.getAttribute('lon')!]
  let segmenten = [...doc.getElementsByTagName('trkseg')].map((s) => [...s.getElementsByTagName('trkpt')].map(pt))
  if (!segmenten.some((s) => s.length > 1)) segmenten = [...doc.getElementsByTagName('rte')].map((r) => [...r.getElementsByTagName('rtept')].map(pt))
  segmenten = segmenten.filter((s) => s.length > 1 && s.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])))
  if (!segmenten.length) throw new Error('Geen track of route gevonden in dit bestand.')
  const naam = doc.querySelector('trk > name, rte > name, metadata > name')?.textContent?.trim() || null
  return { naam, segmenten }
}
