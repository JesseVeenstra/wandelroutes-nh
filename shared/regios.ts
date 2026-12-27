// Indeling van de Noord-Hollandse gemeenten (2026) in regio's, voor het regiofilter.
export type Regio = { id: string; naam: string; plaatsen: string; gemeenten: string[] }

export const REGIOS: Regio[] = [
  { id: 'texel', naam: 'Texel', plaatsen: 'Den Burg, De Koog, De Cocksdorp', gemeenten: ['Texel'] },
  { id: 'kop', naam: 'Kop van Noord-Holland', plaatsen: 'Den Helder, Schagen, Petten, Callantsoog', gemeenten: ['Den Helder', 'Schagen', 'Hollands Kroon'] },
  { id: 'westfriesland', naam: 'West-Friesland', plaatsen: 'Hoorn, Enkhuizen, Medemblik', gemeenten: ['Hoorn', 'Medemblik', 'Enkhuizen', 'Drechterland', 'Stede Broec', 'Koggenland', 'Opmeer'] },
  { id: 'noordkennemerland', naam: 'Alkmaar, Bergen en Egmond', plaatsen: 'Alkmaar, Bergen, Schoorl, Egmond, Castricum, Heiloo', gemeenten: ['Alkmaar', 'Bergen', 'Bergen (NH)', 'Castricum', 'Heiloo', 'Dijk en Waard', 'Uitgeest'] },
  { id: 'ijmond', naam: 'IJmond', plaatsen: 'Beverwijk, Heemskerk, IJmuiden, Velsen', gemeenten: ['Beverwijk', 'Heemskerk', 'Velsen'] },
  { id: 'zuidkennemerland', naam: 'Haarlem en Zuid-Kennemerland', plaatsen: 'Haarlem, Bloemendaal, Zandvoort, Heemstede', gemeenten: ['Haarlem', 'Bloemendaal', 'Heemstede', 'Zandvoort'] },
  { id: 'haarlemmermeer', naam: 'Haarlemmermeer', plaatsen: 'Hoofddorp, Nieuw-Vennep, Badhoevedorp', gemeenten: ['Haarlemmermeer'] },
  { id: 'zaanwaterland', naam: 'Zaanstreek en Waterland', plaatsen: 'Zaandam, Purmerend, Edam, Volendam, Monnickendam', gemeenten: ['Zaanstad', 'Wormerland', 'Oostzaan', 'Landsmeer', 'Purmerend', 'Waterland', 'Edam-Volendam'] },
  { id: 'amsterdam', naam: 'Amsterdam en Amstelland', plaatsen: 'Amsterdam, Weesp, Amstelveen, Aalsmeer, Uithoorn', gemeenten: ['Amsterdam', 'Diemen', 'Ouder-Amstel', 'Amstelveen', 'Aalsmeer', 'Uithoorn'] },
  { id: 'gooi', naam: 'Gooi en Vechtstreek', plaatsen: 'Hilversum, Naarden, Bussum, Huizen, Laren', gemeenten: ['Hilversum', 'Gooise Meren', 'Huizen', 'Blaricum', 'Laren', 'Wijdemeren'] },
]

const PER_GEMEENTE = new Map(REGIOS.flatMap((r) => r.gemeenten.map((g) => [g, r.id] as const)))
export const regioVanGemeente = (g: string): string | null => PER_GEMEENTE.get(g) ?? null
export const regioNaam = (id: string) => REGIOS.find((r) => r.id === id)?.naam ?? id
