<template>
  <div class="mx-auto max-w-5xl px-4 pb-16 pt-6">
    <h1 class="font-serif text-3xl font-semibold tracking-tight">Mijn wandelingen</h1>

    <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div v-for="s in stats" :key="s.label" class="rounded-xl border border-duin-200 bg-white p-3">
        <div class="font-serif text-2xl font-semibold tabular-nums text-den-800">{{ s.waarde }}</div>
        <div class="text-xs text-veen-600">{{ s.label }}</div>
      </div>
    </div>

    <div class="mt-6 grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <Kaartje titel="Gelopen" icoon="📓">
        <p v-if="!ervaringen.length" class="text-sm text-veen-600">Nog niets vastgelegd. Open een route en voeg onderaan een ervaring toe.</p>
        <ul class="divide-y divide-duin-100">
          <li v-for="e in ervaringen" :key="e.id" class="py-2.5 text-sm">
            <div class="flex flex-wrap items-baseline gap-2">
              <span class="w-28 shrink-0 text-xs text-veen-600">{{ datumNL(e.datum) }}</span>
              <NuxtLink :to="`/route/${e.routeId}`" class="font-semibold hover:underline">{{ naamVan(e.routeId) }}</NuxtLink>
              <span v-if="e.cijfer" class="text-let-700">{{ '★'.repeat(e.cijfer) }}</span>
            </div>
            <p v-if="e.tekst" class="ml-0 mt-0.5 line-clamp-2 text-veen-600 sm:ml-30">{{ e.tekst }}</p>
          </li>
        </ul>
      </Kaartje>

      <div class="space-y-4">
        <Kaartje titel="Favorieten en wil ik lopen" icoon="★">
          <p v-if="!favorieten.length && !wilLopen.length" class="text-sm text-veen-600">Nog leeg.</p>
          <ul class="space-y-1 text-sm">
            <li v-for="id in favorieten" :key="`f${id}`"><span class="text-let-700">★</span> <NuxtLink :to="`/route/${id}`" class="hover:underline">{{ naamVan(id) }}</NuxtLink></li>
            <li v-for="id in wilLopen" :key="`w${id}`"><span class="text-den-600">→</span> <NuxtLink :to="`/route/${id}`" class="hover:underline">{{ naamVan(id) }}</NuxtLink></li>
          </ul>
        </Kaartje>

        <Kaartje titel="Eigen routes" icoon="🗺️">
          <p v-if="!data.eigenRoutes.length" class="text-sm text-veen-600">Nog geen. <NuxtLink to="/toevoegen" class="text-den-600 underline">Voeg een GPX toe</NuxtLink>.</p>
          <ul class="space-y-1.5 text-sm">
            <li v-for="r in data.eigenRoutes" :key="r.id" class="flex items-center gap-2">
              <MarkeringPlaatje :markering="r.markering ? eigenMarkering(r.markering.kleur, r.markering.vorm, r.markering.achtergrond) : geen" :size="24" />
              <NuxtLink :to="`/route/${r.id}`" class="hover:underline">{{ r.naam }}</NuxtLink>
            </li>
          </ul>
        </Kaartje>

        <Kaartje titel="Back-up" icoon="💾">
          <p class="text-sm text-veen-600">Alles staat alleen in deze browser. Maak af en toe een back-up, of zet hem over naar een ander apparaat.</p>
          <div class="mt-3 flex flex-wrap gap-2">
            <button type="button" class="rounded-lg bg-den-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-den-800" @click="exporteer">Exporteren (.json)</button>
            <label class="cursor-pointer rounded-lg border border-duin-300 bg-white px-3 py-1.5 text-sm font-semibold text-den-800 hover:border-den-500">
              Importeren
              <input type="file" accept="application/json,.json" class="sr-only" @change="importBestand">
            </label>
          </div>
          <p v-if="melding" class="mt-2 text-sm text-den-700">{{ melding }}</p>
        </Kaartje>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { eigenMarkering, type Markering } from '#shared/markering'
import { lijnLengte } from '#shared/geo'

const { data, exporteer, importeer } = useMijnData()
const geen: Markering = { bron: 'geen', lijnkleur: null, achtergrond: null, voorgrond: [] }
const namen = ref<Record<string, { naam: string; km: number }>>({})
const melding = ref('')

onMounted(async () => {
  const idx = await laadIndex()
  namen.value = Object.fromEntries(idx.routes.map((r) => [r.id, { naam: r.naam, km: r.km }]))
})
const naamVan = (id: string) => data.value.eigenRoutes.find((r) => r.id === id)?.naam ?? namen.value[id]?.naam ?? id

const ervaringen = computed(() => [...data.value.ervaringen].sort((a, b) => b.datum.localeCompare(a.datum)))
const favorieten = computed(() => Object.entries(data.value.notities).filter(([, n]) => n.favoriet).map(([id]) => id))
const wilLopen = computed(() => Object.entries(data.value.notities).filter(([, n]) => n.wilLopen).map(([id]) => id))

const stats = computed(() => {
  const routes = new Set(data.value.ervaringen.map((e) => e.routeId))
  const eigenKm = (id: string) => {
    const r = data.value.eigenRoutes.find((x) => x.id === id)
    return r ? r.segmenten.reduce((s, x) => s + lijnLengte(x), 0) / 1000 : 0
  }
  const totaalKm = data.value.ervaringen.reduce((s, e) => s + (namen.value[e.routeId]?.km ?? eigenKm(e.routeId)), 0)
  return [
    { label: 'wandelingen', waarde: data.value.ervaringen.length },
    { label: 'verschillende routes', waarde: routes.size },
    { label: 'km gelopen', waarde: kmGetal(totaalKm) },
    { label: 'eigen routes', waarde: data.value.eigenRoutes.length },
  ]
})

async function importBestand(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (!f) return
  try {
    await importeer(f, true)
    melding.value = 'Geïmporteerd en samengevoegd.'
  } catch (err) {
    melding.value = `Import mislukt: ${err instanceof Error ? err.message : err}`
  }
}
</script>
