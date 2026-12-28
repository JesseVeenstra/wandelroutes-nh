import type { Markering, Kleur } from '#shared/markering'
import type { Punt, BBox } from '#shared/geo'

export type Soort = 'lokaal' | 'streekpad' | 'law' | 'ns' | 'overig' | 'eigen'
export type Toegang = 'kaart' | 'gratis' | 'onbekend'
export type Hond = 'ja' | 'aangelijnd' | 'deels' | 'nee' | 'onbekend'
export type Modder = 'laag' | 'middel' | 'hoog' | null

export type RouteSamenvatting = {
  id: string
  naam: string
  soort: Soort
  ref: string | null
  km: number
  rondje: boolean | null // null: onbekend (route zonder lijn)
  beheerder: string | null
  markering: Markering
  gecontroleerd: string | null
  standaard?: boolean
  gebieden: string[]
  gemeenten: string[]
  regios: string[]
  plaatsen: string[]
  toegang: Toegang
  hond: Hond
  modder: Modder
  horeca: number | null
  station: { naam: string | null; m: number } | null
  halte: boolean | null
  parkeren: boolean | null
  knooppunten: number
  bbox: BBox
  start: Punt
  omgeving?: { naam: string; soort: string }[] // benoemde natuurgebieden, bossen, parken uit OSM
  kenschets?: string | null // één regel van de beheerder (natuurwegwijzer.nl)
  wegwijzer?: string | null // url op natuurwegwijzer.nl
  zonderLijn?: boolean // alleen startpunt bekend (route staat niet in OSM)
}

export type WegwijzerInfo = { id: number; url: string; naam: string; gebied: string | null; km: number | null; beheerder: string | null; startpunt: string | null; parkeren: string | null; kenschets: string | null; markering: Markering | null }

export type Poi = { lat: number; lon: number; naam: string | null; osm: string; afstand: number; pos?: number; soort?: string; fee?: string | null; plekken?: number | null; open?: string | null; hond?: string | null; site?: string | null }

export type RouteDetail = RouteSamenvatting & {
  tags: Record<string, string>
  segmenten: Punt[][]
  zijsegmenten: Punt[][]
  eind: Punt
  ondergrond: Record<string, number>
  gebiedenDetail: { id: string; aandeel: number }[]
  horecaLijst: Poi[]
  toilettenLijst: Poi[]
  parkerenLijst: Poi[]
  haltesLijst: Poi[]
  veerLijst: Poi[]
  stationsLijst: Poi[]
  knooppuntenLijst: { nr: string; lat: number; lon: number; osm: string }[]
  osmcGeschiedenis: { eerder: { osmc: string; sinds: string }[]; huidigSinds: string | null; wijziging: { comment: string | null; source: string | null } | null } | null
  osmTijd?: string
  poisLive?: boolean // voor eigen routes: POI's live opgehaald
  markeringOsm?: Markering | null // wat OSM zegt, als natuurwegwijzer het beter wist
  wegwijzerInfo?: WegwijzerInfo | null
  lijnVanJou?: boolean // lijn uit je eigen GPX (route zonder lijn)
}

export type Gebied = {
  id: string
  naam: string
  beheerder: string
  toegang: { status: Toegang; tekst: string }
  hond: { status: Hond; tekst: string }
  zekerheid: 'bron' | 'indicatie' | 'onbekend'
  bron: string
  kaartUrl?: string
  bbox: BBox
  rings: Punt[][]
}

// ---------- eigen gegevens (localStorage) ----------
export type Niveau = 0 | 1 | 2 | 3 // geen / weinig / flink / extreem

export type Ervaring = {
  id: string
  routeId: string
  datum: string // JJJJ-MM-DD
  cijfer: number | null // 1–5
  modder: Niveau | null
  drukte: Niveau | null
  hond: 'mee' | 'aangelijnd' | 'mocht-niet' | null
  markeringKlopt: 'ja' | 'deels' | 'nee' | null
  tekst: string
  aangemaakt: string
}

export type EigenMarkeringKeuze = { kleur: Kleur; vorm: string; achtergrond: Kleur | null }

export type RouteNotitie = {
  tags: string[]
  favoriet?: boolean
  wilLopen?: boolean
  markering?: EigenMarkeringKeuze // jouw waarneming, gaat voor OSM
  hond?: Hond
  toegang?: Toegang
  praktisch?: { parkeren?: string; ov?: string; horeca?: string; overig?: string }
  lijn?: Punt[][] // eigen GPX-lijn voor een route zonder lijn
  lijnBestand?: string
}

export type EigenRoute = {
  id: string // 'eigen-…'
  naam: string
  beheerder: string | null
  website: string | null
  markering: EigenMarkeringKeuze | null
  segmenten: Punt[][]
  bestand: string | null
  aangemaakt: string
  pois?: Pick<RouteDetail, 'horecaLijst' | 'toilettenLijst' | 'parkerenLijst' | 'haltesLijst'> & { opgehaald: string }
}

export type MijnData = {
  versie: 1
  ervaringen: Ervaring[]
  notities: Record<string, RouteNotitie>
  eigenRoutes: EigenRoute[]
}
