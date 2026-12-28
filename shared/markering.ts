// Markering van een route: osmc:symbol ontleden en omzetten naar kleur, vorm en
// een Nederlandse zin ("blauwe pijl op een wit rondje").
// Spec: https://wiki.openstreetmap.org/wiki/Key:osmc:symbol
// Alleen type-annotaties die Node zelf kan strippen, zodat scripts/*.mjs dit bestand ook kan importeren.

export type Kleur =
  | 'red' | 'blue' | 'green' | 'yellow' | 'orange' | 'purple'
  | 'white' | 'black' | 'brown' | 'gray'

export type Achtergrond = { kleur: Kleur | null; vorm: 'vlak' | 'rond' | 'cirkel' | 'kader' }
export type Voorgrond = { kleur: Kleur | null; vorm: string }

export type Markering = {
  // wegwijzer: uit de omschrijving van de beheerder (natuurwegwijzer.nl); raw is dan die zin
  bron: 'osmc' | 'colour' | 'naam' | 'eigen' | 'wegwijzer' | 'geen'
  raw?: string
  lijnkleur: Kleur | null
  achtergrond: Achtergrond | null
  voorgrond: Voorgrond[]
  tekst?: string
  tekstkleur?: Kleur | null
}

export const KLEUREN: Record<Kleur, { hex: string; naam: string; bijv: string }> = {
  red: { hex: '#d62828', naam: 'rood', bijv: 'rode' },
  blue: { hex: '#1f63c6', naam: 'blauw', bijv: 'blauwe' },
  green: { hex: '#2f8f3e', naam: 'groen', bijv: 'groene' },
  yellow: { hex: '#f4c400', naam: 'geel', bijv: 'gele' },
  orange: { hex: '#f07c00', naam: 'oranje', bijv: 'oranje' },
  purple: { hex: '#7d3fa3', naam: 'paars', bijv: 'paarse' },
  white: { hex: '#ffffff', naam: 'wit', bijv: 'witte' },
  black: { hex: '#1d1d1b', naam: 'zwart', bijv: 'zwarte' },
  brown: { hex: '#7b4a22', naam: 'bruin', bijv: 'bruine' },
  gray: { hex: '#8c8c8c', naam: 'grijs', bijv: 'grijze' },
}

export const VORMEN: Record<string, { naam: string; lidwoord: 'de' | 'het' }> = {
  arrow: { naam: 'pijl', lidwoord: 'de' },
  pointer: { naam: 'pijlpunt', lidwoord: 'de' },
  bar: { naam: 'balk', lidwoord: 'de' },
  stripe: { naam: 'verticale streep', lidwoord: 'de' },
  dot: { naam: 'stip', lidwoord: 'de' },
  circle: { naam: 'cirkel', lidwoord: 'de' },
  triangle: { naam: 'driehoek', lidwoord: 'de' },
  triangle_turned: { naam: 'omgekeerde driehoek', lidwoord: 'de' },
  triangle_line: { naam: 'open driehoek', lidwoord: 'de' },
  diamond: { naam: 'ruit', lidwoord: 'de' },
  diamond_line: { naam: 'open ruit', lidwoord: 'de' },
  cross: { naam: 'kruis', lidwoord: 'het' },
  x: { naam: 'X-kruis', lidwoord: 'het' },
  rectangle: { naam: 'rechthoek', lidwoord: 'de' },
  rectangle_line: { naam: 'open rechthoek', lidwoord: 'de' },
  corner: { naam: 'hoek', lidwoord: 'de' },
  lower: { naam: 'onderste helft', lidwoord: 'de' },
  upper: { naam: 'bovenste helft', lidwoord: 'de' },
  left: { naam: 'linkerhelft', lidwoord: 'de' },
  right: { naam: 'rechterhelft', lidwoord: 'de' },
  hiker: { naam: 'wandelaartje', lidwoord: 'het' },
  L: { naam: 'L-vorm', lidwoord: 'de' },
  turned_T: { naam: 'omgekeerde T', lidwoord: 'de' },
  bowl: { naam: 'kom', lidwoord: 'de' },
  fork: { naam: 'vork', lidwoord: 'de' },
  hexagon: { naam: 'zeshoek', lidwoord: 'de' },
  shell: { naam: 'schelp', lidwoord: 'de' },
  shell_modern: { naam: 'schelp', lidwoord: 'de' },
  wheel: { naam: 'wiel', lidwoord: 'het' },
  wolfshook: { naam: 'wolfsangel', lidwoord: 'de' },
}

// Vormen die je in de app zelf kunt kiezen (eigen routes en correcties).
export const KIESBARE_VORMEN = ['arrow', 'bar', 'stripe', 'dot', 'triangle', 'diamond', 'cross', 'lower', 'circle', 'rectangle'] as const

function isKleur(s: string | undefined): s is Kleur {
  return !!s && s in KLEUREN
}

function kleurUit(s: string | undefined): Kleur | null {
  if (!s) return null
  const k = s.toLowerCase().replace('grey', 'gray')
  return isKleur(k) ? k : null
}

function parseAchtergrond(s: string | undefined): Achtergrond | null {
  if (!s) return null
  const [k, mod] = s.split('_')
  const vorm = mod === 'round' ? 'rond' : mod === 'circle' ? 'cirkel' : mod === 'frame' ? 'kader' : 'vlak'
  return { kleur: kleurUit(k), vorm }
}

function parseVoorgrond(s: string): Voorgrond | null {
  if (!s) return null
  const i = s.indexOf('_')
  if (i > 0 && isKleur(s.slice(0, i))) return { kleur: s.slice(0, i) as Kleur, vorm: s.slice(i + 1) }
  return { kleur: null, vorm: s }
}

export function parseOsmc(raw: string): Markering {
  const p = raw.split(':')
  const rest = p.slice(2)
  let tekst: string | undefined
  let tekstkleur: Kleur | null | undefined
  // Vorm: waycolor:background[:foreground][:foreground2][:text:textcolor]
  if (rest.length >= 3 && kleurUit(rest[rest.length - 1])) {
    tekstkleur = kleurUit(rest.pop())
    tekst = rest.pop() || undefined
  }
  return {
    bron: 'osmc',
    raw,
    lijnkleur: kleurUit(p[0]),
    achtergrond: parseAchtergrond(p[1]),
    voorgrond: rest.map(parseVoorgrond).filter((v): v is Voorgrond => !!v),
    tekst,
    tekstkleur,
  }
}

const NAAMKLEUREN: [RegExp, Kleur][] = [
  [/\b(rood|rode|red)\b/i, 'red'],
  [/\b(blauw|blauwe|blue)\b/i, 'blue'],
  [/\b(groen|groene|green)\b/i, 'green'],
  [/\b(geel|gele|yellow)\b/i, 'yellow'],
  [/\b(oranje|orange)\b/i, 'orange'],
  [/\b(paars|paarse|purple)\b/i, 'purple'],
  [/\b(bruin|bruine|brown)\b/i, 'brown'],
  [/\b(zwart|zwarte|black)\b/i, 'black'],
  [/\b(wit|witte|white)\b/i, 'white'],
]

// Veelgebruikte CSS-kleuren eerst: #FFA500 is oranje, ook al ligt het dichter bij ons geel.
const CSS_KLEUREN: Record<string, Kleur> = {
  ff0000: 'red', '0000ff': 'blue', '008000': 'green', '00ff00': 'green', ffff00: 'yellow', ffa500: 'orange',
  ff8000: 'orange', '800080': 'purple', a52a2a: 'brown', '000000': 'black', ffffff: 'white', '808080': 'gray',
}

function hexNaarKleur(hex: string): Kleur | null {
  const css = CSS_KLEUREN[hex.trim().replace(/^#/, '').toLowerCase()]
  if (css) return css
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return kleurUit(hex)
  const n = parseInt(m[1]!, 16)
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  let best: Kleur | null = null
  let bestD = Infinity
  for (const [k, v] of Object.entries(KLEUREN) as [Kleur, { hex: string }][]) {
    const c = parseInt(v.hex.slice(1), 16)
    const d = [(c >> 16) & 255, (c >> 8) & 255, c & 255].reduce((s, x, i) => s + (x - rgb[i]!) ** 2, 0)
    if (d < bestD) { bestD = d; best = k }
  }
  return best
}

// Markering uit OSM-tags: osmc:symbol, anders colour-tag, anders een kleurwoord in de naam.
export function markeringUitTags(tags: Record<string, string>): Markering {
  if (tags['osmc:symbol']) return parseOsmc(tags['osmc:symbol'])
  const leeg = { achtergrond: null, voorgrond: [] }
  if (tags.colour) {
    const k = hexNaarKleur(tags.colour)
    if (k) return { bron: 'colour', raw: tags.colour, lijnkleur: k, ...leeg }
  }
  for (const [re, k] of NAAMKLEUREN) {
    if (re.test(tags.name || '')) return { bron: 'naam', lijnkleur: k, ...leeg }
  }
  return { bron: 'geen', lijnkleur: null, ...leeg }
}

// Markering uit een zin als "De route is gemarkeerd door paaltjes met een gele driehoek"
// of "bruine routepaaltjes met het nummer 6". Kleuren in de volgorde waarin ze staan.
// Een zin over markering zonder kleur of vorm ("met stickers") geeft een vraagteken;
// een zin die niet over markering gaat ("Startpunt: ingang Oase") geeft null.
export function markeringUitTekst(zin: string): Markering | null {
  // samengestelde kleurwoorden splitsen: "zwartgroene" → "zwart groene"
  // alleen de eerste zin: daarna gaat het vaak over andere routes ("loopt samen met de witte route")
  const t = zin.toLowerCase().split(/\.\s/)[0]!.replace(/(zwart|rood|geel|groen|blauw|wit)(?=[a-z]{3,})/g, '$1 ')
  const raw = zin.trim()
  if (!/gemarkeerd|markering|bewegwijzer|pa{1,2}l|sticker|bord|pijl|plaatje/.test(t)) return null
  const kleuren = NAAMKLEUREN
    .map(([re, k]) => ({ k, i: t.search(new RegExp(re.source, 'i')) }))
    .filter((x) => x.i >= 0)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.k)
  const vorm = /driehoek/.test(t) ? 'triangle' : /voet/.test(t) ? 'hiker' : /pijl/.test(t) ? 'arrow' : /\b(stip|bol)/.test(t) ? 'dot'
    : /balk|stre{1,2}p/.test(t) ? 'bar' : /ruit/.test(t) ? 'diamond' : null
  const nummer = /nummer\s+(\w+)/.exec(t)?.[1]
  const paal = /pa{1,2}l/.test(t)
  if (/niet gemarkeerd|geen markering/.test(t)) return { bron: 'wegwijzer', raw, lijnkleur: null, achtergrond: null, voorgrond: [] }
  if (!kleuren.length && !nummer) return { bron: 'wegwijzer', raw, lijnkleur: null, achtergrond: null, voorgrond: [{ kleur: null, vorm: '?' }] }
  if (nummer && !vorm) {
    const k = kleuren[0] ?? 'brown'
    return { bron: 'wegwijzer', raw, lijnkleur: k, achtergrond: { kleur: k, vorm: 'vlak' }, voorgrond: [], tekst: nummer, tekstkleur: k === 'white' || k === 'yellow' ? 'black' : 'white' }
  }
  if (!vorm) {
    // twee kleuren zonder figuur ("zwart en groen"): twee helften
    if (kleuren[1]) return { bron: 'wegwijzer', raw, lijnkleur: kleuren[0]!, achtergrond: { kleur: kleuren[0]!, vorm: 'vlak' }, voorgrond: [{ kleur: kleuren[1], vorm: 'lower' }] }
    return { bron: 'wegwijzer', raw, lijnkleur: kleuren[0]!, achtergrond: { kleur: kleuren[0]!, vorm: 'vlak' }, voorgrond: [] }
  }
  // Twee kleuren ("rood-gele pijlen"): figuur in de eerste kleur op een vlak in de tweede.
  // Een paal met alleen een figuur: de figuur zit op het hout.
  const ondergrond: Kleur | null = kleuren[1] ?? (paal ? 'brown' : 'white')
  return { bron: 'wegwijzer', raw, lijnkleur: kleuren[0] ?? null, achtergrond: { kleur: ondergrond, vorm: 'vlak' }, voorgrond: [{ kleur: kleuren[0] ?? null, vorm }] }
}

// Eenvoudige markering uit kleur + vorm (eigen route of correctie in de app).
export function eigenMarkering(kleur: Kleur, vorm: string, achtergrond: Kleur | null = 'white'): Markering {
  return {
    bron: 'eigen',
    lijnkleur: kleur,
    // effen ("vlak"): de hele kop of band heeft de routekleur
    achtergrond: vorm === 'vlak' ? { kleur, vorm: 'vlak' } : achtergrond ? { kleur: achtergrond, vorm: 'vlak' } : null,
    voorgrond: vorm === 'vlak' ? [] : [{ kleur, vorm }],
  }
}

function bijv(k: Kleur | null | undefined) {
  return k ? KLEUREN[k].bijv : ''
}

// "Volg de …" — een korte zin voor op de routepagina.
export function beschrijf(m: Markering): string {
  if (m.bron === 'geen') return m.raw ?? 'Geen markering bekend in OpenStreetMap.'
  if (m.bron === 'wegwijzer' && m.raw) {
    // de zin van de beheerder zelf, zonder het vaste begin
    const z = m.raw.replace(/^de route is gemarkeerd (door|met)\s+/i, '').replace(/\.?$/, '.')
    return z.charAt(0).toUpperCase() + z.slice(1)
  }
  if (m.bron === 'colour' || m.bron === 'naam') {
    const waar = m.bron === 'colour' ? 'de kleur-tag in OSM' : 'de routenaam'
    return `Kleur ${KLEUREN[m.lijnkleur!].naam} (uit ${waar}); de vorm van de markering is onbekend.`
  }
  const bg = m.achtergrond
  const fg = m.voorgrond[0]
  const tekst = m.tekst ? ` met de letters “${m.tekst}”` : ''

  // Bekende Nederlandse systemen herkennen.
  if (fg?.vorm === 'lower' && bg?.kleur === 'white' && fg.kleur === 'red') {
    return `Wit-rode streepjes (wit boven, rood onder): de LAW-markering${tekst}.`
  }
  if (fg?.vorm === 'lower' && bg?.kleur === 'yellow' && fg.kleur === 'red') {
    return `Geel-rode streepjes (geel boven, rood onder): de streekpadmarkering${tekst}.`
  }
  if (fg?.vorm === 'lower' && bg?.kleur && fg.kleur) {
    return `Tweekleurige streepjes, ${KLEUREN[bg.kleur].naam} boven en ${KLEUREN[fg.kleur].naam} onder${tekst}.`
  }

  // "het rondje" en "het vlak" zijn het-woorden: "een wit rondje", maar "een witte cirkel".
  const ondergrond = bg?.kleur
    ? bg.vorm === 'rond' ? `een ${KLEUREN[bg.kleur].naam} rondje`
      : bg.vorm === 'cirkel' ? `een ${bijv(bg.kleur)} cirkel`
        : bg.vorm === 'kader' ? `een vlak met ${bijv(bg.kleur)} rand`
          : bg.kleur === 'brown' ? 'het houten paaltje'
            : `een ${KLEUREN[bg.kleur].naam} vlak`
    : ''

  if (!fg || !fg.vorm) {
    if (bg?.kleur) return `Effen ${KLEUREN[bg.kleur].naam}: een ${KLEUREN[bg.kleur].naam} paaltje, of een ${bijv(bg.kleur)} kop of band, zonder figuur${tekst ? `,${tekst}` : ''}.`
    return `Markering ${m.raw}${tekst}.`
  }
  const vorm = VORMEN[fg.vorm]?.naam ?? fg.vorm.replace(/_/g, ' ')
  const lw = VORMEN[fg.vorm]?.lidwoord ?? 'de'
  // Bij een het-woord vervalt de buigings-e: "een rood kruis".
  const kleur = fg.kleur ? (lw === 'het' ? KLEUREN[fg.kleur].naam : bijv(fg.kleur)) : ''
  const extra = m.voorgrond[1] ? ` en ${VORMEN[m.voorgrond[1].vorm]?.naam ?? m.voorgrond[1].vorm}` : ''
  return `Een ${[kleur, vorm].filter(Boolean).join(' ')}${extra}${ondergrond ? ` op ${ondergrond}` : ''}${tekst}.`
}

// Herkent het patroon "kleur:white_round:kleur_arrow", dat in sommige gemeenten in bulk is ingevoerd.
export function isStandaardpatroon(m: Markering) {
  return m.bron === 'osmc' && !!m.achtergrond && m.achtergrond.vorm === 'rond' && m.voorgrond.length === 1 && m.voorgrond[0]!.vorm === 'arrow' && !m.tekst
}
