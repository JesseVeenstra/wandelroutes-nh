import type { Soort, Hond, Toegang, Modder, Niveau } from '~/utils/types'

export const SOORT_LABEL: Record<Soort, string> = {
  lokaal: 'Lokale route',
  streekpad: 'Streekpad',
  law: 'LAW-etappe',
  ns: 'NS-wandeling',
  overig: 'Overig',
  eigen: 'Eigen route',
}
export const SOORT_KORT: Record<Soort, string> = { lokaal: 'Lokaal', streekpad: 'Streekpad', law: 'LAW', ns: 'NS', overig: 'Overig', eigen: 'Eigen' }

export const HOND_LABEL: Record<Hond, string> = {
  ja: 'Hond welkom',
  aangelijnd: 'Hond aangelijnd',
  deels: 'Hond deels toegestaan',
  nee: 'Geen honden',
  onbekend: 'Hond: onbekend',
}
export const TOEGANG_LABEL: Record<Toegang, string> = {
  kaart: 'Toegangskaart nodig',
  gratis: 'Gratis toegang',
  onbekend: 'Toegang: onbekend',
}
export const MODDER_LABEL: Record<Exclude<Modder, null>, string> = { laag: 'Weinig modder', middel: 'Soms modderig', hoog: 'Modderkans hoog' }

export const NIVEAU: Record<'modder' | 'drukte', Record<Niveau, string>> = {
  modder: { 0: 'droog', 1: 'paar plassen', 2: 'modderig', 3: 'laarzen nodig' },
  drukte: { 0: 'uitgestorven', 1: 'rustig', 2: 'gezellig druk', 3: 'mierenhoop' },
}

export const km = (m: number) => (m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`)
export const kmGetal = (k: number) => k.toFixed(1).replace('.', ',')

export const datumNL = (d: string) => new Date(d).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })
