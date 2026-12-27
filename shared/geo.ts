// Kleine geo-hulpfuncties, gedeeld door het buildscript en de app. Punten zijn [lat, lon].
export type Punt = [number, number]

const R = 6371008.8
const rad = (d: number) => (d * Math.PI) / 180

export function afstand(a: Punt, b: Punt): number {
  // equirectangulair: ruim nauwkeurig genoeg op provincieschaal
  const x = rad(b[1] - a[1]) * Math.cos(rad((a[0] + b[0]) / 2))
  const y = rad(b[0] - a[0])
  return Math.sqrt(x * x + y * y) * R
}

export const lijnLengte = (pts: Punt[]) => pts.reduce((s, p, i) => (i ? s + afstand(pts[i - 1]!, p) : 0), 0)
export const r5 = (n: number) => Math.round(n * 1e5) / 1e5

// Douglas-Peucker met tolerantie in meters.
export function vereenvoudig(pts: Punt[], tol: number): Punt[] {
  if (pts.length < 3) return pts
  const lat0 = rad(pts[0]![0])
  const xy = pts.map((p) => [rad(p[1]) * Math.cos(lat0) * R, rad(p[0]) * R] as const)
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack: [number, number][] = [[0, pts.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()!
    let max = 0, idx = -1
    const [ax, ay] = xy[a]!, [bx, by] = xy[b]!
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy
    for (let i = a + 1; i < b; i++) {
      const [px, py] = xy[i]!
      let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0
      t = Math.max(0, Math.min(1, t))
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
      if (d > max) { max = d; idx = i }
    }
    if (max > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]) }
  }
  return pts.filter((_, i) => keep[i])
}

// Punten om de ~stap meter langs de lijn, voor nabijheidszoeken.
export function bemonster(segs: Punt[][], stap = 40): Punt[] {
  const out: Punt[] = []
  for (const s of segs) {
    for (let i = 0; i < s.length; i++) {
      if (i === 0) { out.push(s[0]!); continue }
      const a = s[i - 1]!, b = s[i]!
      const n = Math.floor(afstand(a, b) / stap)
      for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / (n + 1), a[1] + ((b[1] - a[1]) * k) / (n + 1)])
      out.push(b)
    }
  }
  return out
}

// Punt-in-polygoon, even-odd over alle ringen (gaten gaan vanzelf goed).
export function binnen(p: Punt, rings: Punt[][]): boolean {
  let inside = false
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [yi, xi] = ring[i]!, [yj, xj] = ring[j]!
      if (yi > p[0] !== yj > p[0] && p[1] < ((xj - xi) * (p[0] - yi)) / (yj - yi) + xi) inside = !inside
    }
  }
  return inside
}

export type BBox = [number, number, number, number] // zuid, west, noord, oost
export function bboxVan(pts: Punt[]): BBox {
  return pts.reduce<BBox>((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [90, 180, -90, -180])
}

// Kleinste afstand van een punt tot een reeks (bemonsterde) routepunten, plus de index van dat punt.
export function dichtstbij(p: Punt, samples: Punt[], stap = 1): { d: number; i: number } {
  let d = Infinity, i = 0
  for (let k = 0; k < samples.length; k += stap) {
    const dk = afstand(samples[k]!, p)
    if (dk < d) { d = dk; i = k }
  }
  return { d, i }
}
