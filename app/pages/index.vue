<template>
  <div class="lg:grid lg:h-[calc(100dvh-52px)] lg:grid-cols-[420px_1fr]">
    <!-- linkerkolom: filters + lijst -->
    <section class="flex min-h-0 flex-col border-duin-200 lg:border-r" :class="mobiel === 'kaart' ? 'hidden lg:flex' : 'flex'">
      <div class="border-b border-duin-200 bg-white px-4 pb-3 pt-3">
        <div class="flex gap-2">
          <input v-model="f.zoek" type="search" placeholder="Zoek op naam, plaats of gebied"
            class="w-full rounded-lg border border-duin-300 bg-duin-50 px-3 py-2 text-sm outline-none focus:border-den-500 focus:bg-white">
          <button type="button" class="relative shrink-0 rounded-lg border px-3 text-sm font-semibold"
            :class="filtersOpen ? 'border-den-700 bg-den-700 text-white' : 'border-duin-300 bg-white text-den-800'"
            @click="filtersOpen = !filtersOpen">
            Filters
            <span v-if="aantalActief" class="ml-1 rounded-full bg-heide-600 px-1.5 text-[11px] text-white">{{ aantalActief }}</span>
          </button>
        </div>

        <div v-if="filtersOpen" class="mt-3 space-y-3 text-sm">
          <FilterGroep label="Regio">
            <Chip v-for="r in REGIOS" :key="r.id" :aan="f.regios.includes(r.id)" :title="r.plaatsen" @click="wissel(f.regios, r.id)">
              {{ r.naam }} <span class="opacity-60">{{ perRegio[r.id] ?? 0 }}</span>
            </Chip>
          </FilterGroep>
          <FilterGroep v-if="gemeenteOpties.length" label="Gemeente">
            <select v-model="f.gemeente" class="rounded-lg border border-duin-300 bg-white px-2 py-1.5">
              <option value="">Alle gemeenten{{ f.regios.length ? ' in deze regio' : '' }}</option>
              <option v-for="g in gemeenteOpties" :key="g" :value="g">{{ g }}</option>
            </select>
          </FilterGroep>
          <FilterGroep label="Soort route">
            <Chip v-for="s in soortOpties" :key="s" :aan="f.soorten.includes(s)" @click="wissel(f.soorten, s)">{{ SOORT_KORT[s] }}</Chip>
          </FilterGroep>
          <FilterGroep label="Lengte">
            <Chip v-for="l in LENGTES" :key="l.id" :aan="f.lengte.includes(l.id)" @click="wissel(f.lengte, l.id)">{{ l.label }}</Chip>
            <Chip :aan="f.rondje" @click="f.rondje = !f.rondje">↻ Alleen rondjes</Chip>
          </FilterGroep>
          <FilterGroep label="Kleur van de markering">
            <button v-for="k in KLEUR_OPTIES" :key="k" type="button" :title="KLEUREN[k].naam"
              class="h-7 w-7 rounded-full border-2 transition" :class="f.kleuren.includes(k) ? 'scale-110 border-den-800 ring-2 ring-den-200' : 'border-white shadow-[0_0_0_1px_#d6c39f]'"
              :style="{ background: KLEUREN[k].hex }" @click="wissel(f.kleuren, k)" />
          </FilterGroep>
          <FilterGroep label="Markering">
            <Chip :aan="f.markering === 'vorm'" @click="f.markering = f.markering === 'vorm' ? 'alle' : 'vorm'">Vorm bekend</Chip>
            <Chip :aan="f.markering === 'gecontroleerd'" @click="f.markering = f.markering === 'gecontroleerd' ? 'alle' : 'gecontroleerd'">Ter plekke gecontroleerd</Chip>
          </FilterGroep>
          <FilterGroep label="Praktisch">
            <Chip :aan="f.toegang === 'zonder'" @click="f.toegang = f.toegang === 'zonder' ? 'alle' : 'zonder'">Geen toegangskaart</Chip>
            <Chip :aan="f.hond" @click="f.hond = !f.hond">Hond mag mee</Chip>
            <Chip :aan="f.station" @click="f.station = !f.station">Station ≤ 2 km</Chip>
            <Chip :aan="f.halte" @click="f.halte = !f.halte">Bushalte langs route</Chip>
            <Chip :aan="f.horeca" @click="f.horeca = !f.horeca">Horeca onderweg</Chip>
            <Chip :aan="f.weinigModder" @click="f.weinigModder = !f.weinigModder">Weinig modder</Chip>
          </FilterGroep>
          <FilterGroep label="Gebied">
            <select v-model="f.gebied" class="rounded-lg border border-duin-300 bg-white px-2 py-1.5">
              <option value="">Alle gebieden</option>
              <option v-for="g in gebieden" :key="g.id" :value="g.id">{{ g.naam }}</option>
            </select>
          </FilterGroep>
          <FilterGroep label="Mijn">
            <Chip :aan="f.mijn === 'favoriet'" @click="f.mijn = f.mijn === 'favoriet' ? 'alle' : 'favoriet'">★ Favoriet</Chip>
            <Chip :aan="f.mijn === 'wilLopen'" @click="f.mijn = f.mijn === 'wilLopen' ? 'alle' : 'wilLopen'">Wil ik lopen</Chip>
            <Chip :aan="f.mijn === 'gelopen'" @click="f.mijn = f.mijn === 'gelopen' ? 'alle' : 'gelopen'">Gelopen</Chip>
            <Chip :aan="f.mijn === 'nooit'" @click="f.mijn = f.mijn === 'nooit' ? 'alle' : 'nooit'">Nog nooit gelopen</Chip>
            <Chip v-for="t in alleTags()" :key="t" :aan="f.tags.includes(t)" @click="wissel(f.tags, t)"># {{ t }}</Chip>
          </FilterGroep>
          <button v-if="aantalActief" type="button" class="text-xs font-semibold text-den-600 underline" @click="wisAlles">Alle filters wissen</button>
        </div>
      </div>

      <div class="flex items-center justify-between gap-2 border-b border-duin-200 bg-duin-50 px-4 py-2 text-xs text-veen-600">
        <span><strong class="text-veen-900">{{ zichtbaar.length }}</strong> routes<template v-if="f.inBeeld"> in beeld</template> · {{ gefilterd.length }} na filters</span>
        <div class="flex items-center gap-2">
          <label class="hidden items-center gap-1 lg:flex"><input v-model="f.inBeeld" type="checkbox" class="accent-den-600"> alleen in beeld</label>
          <select v-model="f.sort" class="rounded border border-duin-300 bg-white px-1.5 py-0.5">
            <option value="naam">Naam</option>
            <option value="kort">Kortste eerst</option>
            <option value="lang">Langste eerst</option>
            <option value="cijfer">Mijn cijfer</option>
          </select>
        </div>
      </div>

      <ul class="min-h-0 flex-1 overflow-y-auto">
        <li v-for="r in zichtbaar.slice(0, limiet)" :key="r.id">
          <RouteRij :route="r" :notitie="data.notities[r.id]" :ervaringen="ervaringenPer[r.id]"
            @mouseenter="actief = r.id" @mouseleave="actief = null" />
        </li>
        <li v-if="zichtbaar.length > limiet" class="p-4 text-center">
          <button type="button" class="rounded-lg border border-duin-300 bg-white px-4 py-2 text-sm font-semibold text-den-700" @click="limiet += 150">Toon meer ({{ zichtbaar.length - limiet }})</button>
        </li>
        <li v-if="!laden && !zichtbaar.length" class="p-8 text-center text-sm text-veen-600">
          Geen routes met deze filters<template v-if="f.inBeeld"> in dit kaartbeeld</template>.
          <button v-if="f.inBeeld" type="button" class="mt-2 block w-full font-semibold text-den-600 underline" @click="f.inBeeld = false">Zoek in heel Noord-Holland</button>
        </li>
        <li v-if="laden" class="p-8 text-center text-sm text-veen-600">Routes laden…</li>
        <li v-if="fout" class="m-4 rounded-lg bg-nee-100 p-3 text-sm text-nee-700">{{ fout }}</li>
      </ul>
    </section>

    <!-- kaart -->
    <section class="relative h-[calc(100dvh-52px-48px)] lg:h-auto" :class="mobiel === 'lijst' ? 'hidden lg:block' : 'block'">
      <OverzichtKaart v-if="lijnen" ref="kaart" :routes="gefilterd" :lijnen="alleLijnen" :actief="actief"
        @bounds="(b) => (kaartBeeld = b)" @kies="(id) => navigateTo(`/route/${id}`)" @hover="(id) => (actief = id)" />
    </section>

    <!-- mobiel: wissel lijst/kaart -->
    <div class="sticky bottom-0 z-[1000] grid grid-cols-2 border-t border-duin-200 bg-white text-sm font-semibold lg:hidden">
      <button type="button" class="py-3" :class="mobiel === 'lijst' ? 'text-den-700' : 'text-veen-400'" @click="mobiel = 'lijst'">Lijst</button>
      <button type="button" class="py-3" :class="mobiel === 'kaart' ? 'text-den-700' : 'text-veen-400'" @click="mobiel = 'kaart'">Kaart</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { KLEUREN, type Kleur } from '#shared/markering'
import { vereenvoudig, type Punt } from '#shared/geo'
import { REGIOS } from '#shared/regios'
import type { RouteSamenvatting, Soort, Gebied, Ervaring } from '~/utils/types'

const { data, alleTags } = useMijnData()

const LENGTES = [
  { id: 'k5', label: 'tot 5 km', min: 0, max: 5 },
  { id: 'k10', label: '5–10', min: 5, max: 10 },
  { id: 'k15', label: '10–15', min: 10, max: 15 },
  { id: 'k25', label: '15–25', min: 15, max: 25 },
  { id: 'k99', label: '25+', min: 25, max: 9999 },
]
const KLEUR_OPTIES: Kleur[] = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'black', 'white', 'brown']
const soortOpties: Soort[] = ['lokaal', 'streekpad', 'law', 'ns', 'eigen']

const standaard = () => ({
  zoek: '', soorten: [] as Soort[], lengte: [] as string[], rondje: false, kleuren: [] as Kleur[],
  markering: 'alle' as 'alle' | 'vorm' | 'gecontroleerd', toegang: 'alle' as 'alle' | 'zonder',
  hond: false, station: false, halte: false, horeca: false, weinigModder: false, gebied: '',
  regios: [] as string[], gemeente: '',
  mijn: 'alle' as 'alle' | 'favoriet' | 'wilLopen' | 'gelopen' | 'nooit', tags: [] as string[],
  inBeeld: true, sort: 'naam',
})
const f = useState('filters', standaard)
const filtersOpen = useState('filtersOpen', () => false)
const mobiel = ref<'lijst' | 'kaart'>('lijst')
const limiet = ref(150)
const actief = ref<string | null>(null)
const kaartBeeld = ref<[number, number, number, number] | null>(null)

const routes = ref<RouteSamenvatting[]>([])
const eigen = ref<RouteSamenvatting[]>([])
const lijnen = ref<Record<string, Punt[][]> | null>(null)
const gebieden = ref<Gebied[]>([])
const laden = ref(true)
const fout = ref('')

onMounted(async () => {
  try {
    const [idx, l, g] = await Promise.all([laadIndex(), laadLijnen(), laadGebieden()])
    routes.value = idx.routes
    lijnen.value = l
    gebieden.value = g
  } catch (e) {
    fout.value = `De routedata kon niet geladen worden. Draai eerst "npm run data". (${e})`
  } finally {
    laden.value = false
  }
})

// Eigen routes uit localStorage omzetten naar dezelfde vorm.
watch(() => data.value.eigenRoutes, async (lijst) => {
  eigen.value = await Promise.all(lijst.map(eigenSamenvatting))
}, { immediate: true, deep: true })

const alleLijnen = computed(() => {
  const extra: Record<string, Punt[][]> = {}
  for (const r of data.value.eigenRoutes) extra[r.id] = r.segmenten.map((s) => vereenvoudig(s, 30))
  // routes zonder lijn waar je zelf een GPX bij hebt gezet
  for (const [rid, n] of Object.entries(data.value.notities)) if (n.lijn?.length) extra[rid] = n.lijn.map((s) => vereenvoudig(s, 30))
  return { ...lijnen.value, ...extra }
})

const ervaringenPer = computed(() => {
  const m: Record<string, Ervaring[]> = {}
  for (const e of data.value.ervaringen) (m[e.routeId] ??= []).push(e)
  return m
})
const gemCijfer = (id: string) => {
  const c = (ervaringenPer.value[id] ?? []).map((e) => e.cijfer).filter((x): x is number => x != null)
  return c.length ? c.reduce((a, b) => a + b, 0) / c.length : -1
}

const alle = computed(() => [...eigen.value, ...routes.value].map((r) => metNotitie(r, data.value.notities[r.id])))

const gebiedNaam = computed(() => Object.fromEntries(gebieden.value.map((g) => [g.id, g.naam])))
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

const gefilterd = computed(() => {
  const q = norm(f.value.zoek.trim())
  const lengtes = LENGTES.filter((l) => f.value.lengte.includes(l.id))
  const uit = alle.value.filter((r) => {
    if (q) {
      const hooiberg = norm([r.naam, r.beheerder, r.ref, r.kenschets, ...r.plaatsen, ...r.gemeenten, ...(r.omgeving ?? []).map((o) => o.naam), ...r.gebieden.map((g) => gebiedNaam.value[g])].filter(Boolean).join(' '))
      if (!q.split(/\s+/).every((w) => hooiberg.includes(w))) return false
    }
    if (f.value.regios.length && !f.value.regios.some((x) => r.regios.includes(x))) return false
    if (f.value.gemeente && !r.gemeenten.includes(f.value.gemeente)) return false
    if (f.value.soorten.length && !f.value.soorten.includes(r.soort)) return false
    if (lengtes.length && !lengtes.some((l) => r.km >= l.min && r.km < l.max)) return false
    if (f.value.rondje && !r.rondje) return false
    if (f.value.kleuren.length) {
      const m = r.markering
      const kleuren = [m.lijnkleur, ...m.voorgrond.map((v) => v.kleur), m.voorgrond.length ? null : m.achtergrond?.kleur]
      if (!f.value.kleuren.some((k) => kleuren.includes(k))) return false
    }
    if (f.value.markering === 'vorm' && !(['osmc', 'eigen', 'wegwijzer'].includes(r.markering.bron) && r.markering.lijnkleur)) return false
    if (f.value.markering === 'gecontroleerd' && !(r.gecontroleerd || data.value.notities[r.id]?.markering)) return false
    if (f.value.toegang === 'zonder' && r.toegang === 'kaart') return false
    if (f.value.hond && !['ja', 'aangelijnd', 'deels'].includes(r.hond)) return false
    if (f.value.station && !(r.station && r.station.m <= 2000)) return false
    if (f.value.halte && !r.halte) return false
    if (f.value.horeca && !r.horeca) return false
    if (f.value.weinigModder && r.modder !== 'laag') return false
    if (f.value.gebied && !r.gebieden.includes(f.value.gebied)) return false
    const n = data.value.notities[r.id]
    const gelopen = !!ervaringenPer.value[r.id]?.length
    if (f.value.mijn === 'favoriet' && !n?.favoriet) return false
    if (f.value.mijn === 'wilLopen' && !n?.wilLopen) return false
    if (f.value.mijn === 'gelopen' && !gelopen) return false
    if (f.value.mijn === 'nooit' && gelopen) return false
    if (f.value.tags.length && !f.value.tags.every((t) => n?.tags.includes(t))) return false
    return true
  })
  const s = f.value.sort
  return uit.sort((a, b) =>
    s === 'kort' ? a.km - b.km : s === 'lang' ? b.km - a.km : s === 'cijfer' ? gemCijfer(b.id) - gemCijfer(a.id) || a.naam.localeCompare(b.naam, 'nl') : a.naam.localeCompare(b.naam, 'nl'))
})

const zichtbaar = computed(() => {
  const b = kaartBeeld.value
  if (!f.value.inBeeld || !b || mobiel.value === 'lijst' && window.innerWidth < 1024) return gefilterd.value
  return gefilterd.value.filter((r) => !(r.bbox[2] < b[0] || r.bbox[0] > b[2] || r.bbox[3] < b[1] || r.bbox[1] > b[3]))
})

// aantallen per regio en gemeentekeuze binnen de gekozen regio's
const perRegio = computed(() => {
  const m: Record<string, number> = {}
  for (const r of alle.value) for (const x of r.regios) m[x] = (m[x] ?? 0) + 1
  return m
})
const gemeenteOpties = computed(() => {
  const gekozen = REGIOS.filter((r) => !f.value.regios.length || f.value.regios.includes(r.id))
  return gekozen.flatMap((r) => r.gemeenten).filter((g) => alle.value.some((r) => r.gemeenten.includes(g))).sort((a, b) => a.localeCompare(b, 'nl'))
})
watch(() => f.value.regios.join(), () => { if (f.value.gemeente && !gemeenteOpties.value.includes(f.value.gemeente)) f.value.gemeente = '' })

// Kies je een regio of gemeente, dan zoomt de kaart erheen (anders toont "alleen in beeld" bijna niets).
const kaart = ref<{ naar: (b: [number, number, number, number]) => void } | null>(null)
watch(() => [f.value.regios.join(), f.value.gemeente], () => {
  if (!f.value.regios.length && !f.value.gemeente) return
  const rs = gefilterd.value
  if (!rs.length) return
  // grote LAW-etappes niet mee laten tellen, die trekken de kaart scheef
  const kern = rs.filter((r) => r.soort === 'lokaal' || r.soort === 'eigen')
  const b = (kern.length ? kern : rs).reduce<[number, number, number, number]>((a, r) => [Math.min(a[0], r.bbox[0]), Math.min(a[1], r.bbox[1]), Math.max(a[2], r.bbox[2]), Math.max(a[3], r.bbox[3])], [90, 180, -90, -180])
  nextTick(() => kaart.value?.naar(b))
})

const aantalActief = computed(() => {
  const s = standaard(), v = f.value
  let n = 0
  for (const k of Object.keys(s) as (keyof typeof s)[]) {
    if (k === 'zoek' || k === 'inBeeld' || k === 'sort') continue
    if (JSON.stringify(v[k]) !== JSON.stringify(s[k])) n++
  }
  return n
})
function wisAlles() { const z = f.value.zoek; f.value = { ...standaard(), zoek: z, inBeeld: f.value.inBeeld, sort: f.value.sort } }
function wissel<T>(lijst: T[], x: T) { const i = lijst.indexOf(x); if (i >= 0) lijst.splice(i, 1); else lijst.push(x) }
watch(() => f.value, () => { limiet.value = 150 }, { deep: true })
</script>
