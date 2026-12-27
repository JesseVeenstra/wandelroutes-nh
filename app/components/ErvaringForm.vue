<template>
  <form class="space-y-3 text-sm" @submit.prevent="opslaan">
    <div class="flex flex-wrap items-end gap-4">
      <label class="block">
        <span class="mb-1 block text-xs font-semibold text-veen-600">Gelopen op</span>
        <input v-model="e.datum" type="date" required class="rounded-lg border border-duin-300 px-2 py-1.5">
      </label>
      <div>
        <span class="mb-1 block text-xs font-semibold text-veen-600">Cijfer</span>
        <div class="flex">
          <button v-for="n in 5" :key="n" type="button" class="px-0.5 text-2xl leading-none"
            :class="(e.cijfer ?? 0) >= n ? 'text-let-700' : 'text-duin-300'" :aria-label="`${n} sterren`"
            @click="e.cijfer = e.cijfer === n ? null : n">★</button>
        </div>
      </div>
    </div>

    <FilterGroep label="Modder">
      <Chip v-for="(l, n) in NIVEAU.modder" :key="n" :aan="e.modder === +n" @click="e.modder = e.modder === +n ? null : (+n as Niveau)">{{ l }}</Chip>
    </FilterGroep>
    <FilterGroep label="Drukte">
      <Chip v-for="(l, n) in NIVEAU.drukte" :key="n" :aan="e.drukte === +n" @click="e.drukte = e.drukte === +n ? null : (+n as Niveau)">{{ l }}</Chip>
    </FilterGroep>
    <FilterGroep label="Hond">
      <Chip :aan="e.hond === 'mee'" @click="e.hond = e.hond === 'mee' ? null : 'mee'">mocht los/mee</Chip>
      <Chip :aan="e.hond === 'aangelijnd'" @click="e.hond = e.hond === 'aangelijnd' ? null : 'aangelijnd'">aangelijnd</Chip>
      <Chip :aan="e.hond === 'mocht-niet'" @click="e.hond = e.hond === 'mocht-niet' ? null : 'mocht-niet'">mocht niet</Chip>
    </FilterGroep>
    <FilterGroep label="Klopte de markering?">
      <Chip :aan="e.markeringKlopt === 'ja'" @click="e.markeringKlopt = e.markeringKlopt === 'ja' ? null : 'ja'">ja, goed te volgen</Chip>
      <Chip :aan="e.markeringKlopt === 'deels'" @click="e.markeringKlopt = e.markeringKlopt === 'deels' ? null : 'deels'">soms zoeken</Chip>
      <Chip :aan="e.markeringKlopt === 'nee'" @click="e.markeringKlopt = e.markeringKlopt === 'nee' ? null : 'nee'">nee, verdwaald</Chip>
    </FilterGroep>
    <textarea v-model="e.tekst" rows="3" placeholder="Hoe was het? Mooiste stuk, waar je moest zoeken, waar de koffie goed was…"
      class="w-full rounded-lg border border-duin-300 px-3 py-2" />
    <button type="submit" class="rounded-lg bg-den-700 px-4 py-2 font-semibold text-white hover:bg-den-800">Ervaring opslaan</button>
  </form>
</template>

<script setup lang="ts">
import type { Ervaring, Niveau } from '~/utils/types'

const props = defineProps<{ routeId: string }>()
const emit = defineEmits<{ opgeslagen: [] }>()
const { voegErvaringToe } = useMijnData()

const vandaag = () => new Date().toLocaleDateString('sv-SE') // JJJJ-MM-DD in lokale tijd
const leeg = (): Omit<Ervaring, 'id' | 'aangemaakt'> => ({ routeId: props.routeId, datum: vandaag(), cijfer: null, modder: null, drukte: null, hond: null, markeringKlopt: null, tekst: '' })
const e = ref(leeg())

function opslaan() {
  voegErvaringToe({ ...e.value, tekst: e.value.tekst.trim() })
  e.value = leeg()
  emit('opgeslagen')
}
</script>
