<template>
  <div class="mx-auto max-w-6xl px-4 pb-16 pt-6">
    <h1 class="font-serif text-3xl font-semibold tracking-tight">Route toevoegen</h1>
    <p class="mt-1 max-w-2xl text-sm text-veen-600">
      Staat een route niet in OpenStreetMap? Bijvoorbeeld de paaltjesroutes in de Schoorlse Duinen, de Kennemerduinen of het Amsterdamse Bos.
      Download de GPX bij de beheerder, of teken hem in een routeplanner en exporteer die als GPX. Kies erbij welke paaltjes je volgt.
      De route blijft in deze browser.
    </p>

    <div class="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div class="space-y-4">
        <Kaartje titel="1. GPX-bestand" icoon="📁">
          <label class="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-duin-300 bg-duin-50 px-4 py-6 text-center text-sm hover:border-den-500"
            @dragover.prevent @drop.prevent="(e) => lees(e.dataTransfer?.files?.[0])">
            <input type="file" accept=".gpx,application/gpx+xml" class="sr-only" @change="(e) => lees((e.target as HTMLInputElement).files?.[0])">
            <span class="font-semibold text-den-700">{{ bestand ? bestand : 'Kies een .gpx-bestand of sleep het hierheen' }}</span>
            <span v-if="concept" class="mt-1 text-xs text-veen-600">{{ concept.segmenten.length }} stuk(ken), {{ kmGetal(voorbeeld?.km ?? 0) }} km</span>
          </label>
          <p v-if="fout" class="mt-2 rounded-lg bg-nee-100 p-2 text-sm text-nee-700">{{ fout }}</p>
        </Kaartje>

        <Kaartje titel="2. Over de route" icoon="✏️">
          <div class="space-y-3 text-sm">
            <label class="block"><span class="mb-1 block text-xs font-semibold text-veen-600">Naam</span>
              <input v-model="naam" required class="w-full rounded-lg border border-duin-300 px-3 py-2" placeholder="Bijv. Schoorlse Duinen, blauwe route"></label>
            <label class="block"><span class="mb-1 block text-xs font-semibold text-veen-600">Beheerder</span>
              <input v-model="beheerder" list="beheerders" class="w-full rounded-lg border border-duin-300 px-3 py-2" placeholder="Bijv. Staatsbosbeheer">
              <datalist id="beheerders"><option v-for="b in BEHEERDERS" :key="b" :value="b" /></datalist></label>
            <label class="block"><span class="mb-1 block text-xs font-semibold text-veen-600">Webpagina van de route (optioneel)</span>
              <input v-model="website" type="url" class="w-full rounded-lg border border-duin-300 px-3 py-2" placeholder="https://…"></label>
          </div>
        </Kaartje>

        <Kaartje titel="3. Markering" icoon="🪧">
          <label class="mb-3 flex items-center gap-2 text-sm"><input v-model="markeringBekend" type="checkbox" class="accent-den-600"> Ik weet welke paaltjes deze route heeft</label>
          <MarkeringKiezer v-if="markeringBekend" v-model="markering" />
        </Kaartje>

        <button type="button" class="w-full rounded-lg bg-den-700 px-4 py-3 font-semibold text-white hover:bg-den-800 disabled:cursor-not-allowed disabled:bg-duin-300"
          :disabled="!concept || !naam.trim() || bezig" @click="opslaan">
          {{ bezig ? 'Opslaan en horeca/parkeren ophalen…' : 'Route opslaan' }}
        </button>
      </div>

      <div>
        <div class="h-[60vh] overflow-hidden rounded-xl border border-duin-200 bg-duin-100 lg:sticky lg:top-[68px]">
          <RouteKaart v-if="voorbeeld" :key="sleutel" :route="voorbeeld" />
          <div v-else class="flex h-full items-center justify-center p-6 text-center text-sm text-veen-600">Hier verschijnt de route zodra je een GPX kiest.</div>
        </div>
        <div v-if="voorbeeld" class="mt-3 flex flex-wrap gap-1.5 text-xs">
          <Badge v-for="g in voorbeeld.gebieden" :key="g" toon="info">{{ gebiedNaam(g) }}</Badge>
          <Badge v-if="voorbeeld.toegang === 'kaart'" toon="let">toegangskaart nodig</Badge>
          <Badge v-if="voorbeeld.station" toon="info">station {{ voorbeeld.station.naam }} op {{ km(voorbeeld.station.m) }}</Badge>
          <Badge v-if="voorbeeld.knooppunten" toon="neutraal">{{ voorbeeld.knooppunten }} knooppunten onderweg</Badge>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { vereenvoudig } from '#shared/geo'
import type { EigenRoute, EigenMarkeringKeuze, RouteDetail, Gebied } from '~/utils/types'

const BEHEERDERS = ['Staatsbosbeheer', 'Natuurmonumenten', 'Landschap Noord-Holland', 'PWN', 'Waternet', 'Goois Natuurreservaat', 'Recreatie Noord-Holland', 'Gemeente Amsterdam (Amsterdamse Bos)']
const { data } = useMijnData()

const bestand = ref<string | null>(null)
const concept = ref<EigenRoute | null>(null)
const voorbeeld = ref<RouteDetail | null>(null)
const sleutel = ref(0)
const fout = ref('')
const naam = ref('')
const beheerder = ref('')
const website = ref('')
const markeringBekend = ref(true)
const markering = ref<EigenMarkeringKeuze>({ kleur: 'blue', vorm: 'vlak', achtergrond: 'white' })
const bezig = ref(false)
const gebieden = ref<Gebied[]>([])
onMounted(async () => { gebieden.value = await laadGebieden() })
const gebiedNaam = (id: string) => gebieden.value.find((g) => g.id === id)?.naam ?? id

async function lees(f?: File | null) {
  if (!f) return
  fout.value = ''
  try {
    const { naam: n, segmenten } = leesGpx(await f.text())
    // ~3 m tolerantie: scheelt veel opslag, niet zichtbaar op de kaart
    const segs = segmenten.map((s) => vereenvoudig(s, 3))
    bestand.value = f.name
    if (!naam.value && n) naam.value = n
    concept.value = { id: `eigen-${nieuwId()}`, naam: naam.value || f.name, beheerder: null, website: null, markering: null, segmenten: segs, bestand: f.name, aangemaakt: new Date().toISOString() }
    voorbeeld.value = await eigenDetail(concept.value)
    sleutel.value++
  } catch (e) {
    fout.value = e instanceof Error ? e.message : String(e)
  }
}

async function opslaan() {
  if (!concept.value) return
  bezig.value = true
  const r: EigenRoute = {
    ...concept.value,
    naam: naam.value.trim(),
    beheerder: beheerder.value.trim() || null,
    website: website.value.trim() || null,
    markering: markeringBekend.value ? { ...markering.value } : null,
  }
  try {
    r.pois = await haalPoisRondom(r.segmenten)
  } catch (e) {
    console.warn('POI ophalen mislukt, kan later op de routepagina', e)
  }
  data.value.eigenRoutes.push(r)
  bezig.value = false
  navigateTo(`/route/${r.id}`)
}
</script>
