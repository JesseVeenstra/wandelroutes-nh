<!-- Kies kleur, vorm en ondergrond van een markering, met live paaltje. -->
<template>
  <div class="flex gap-4">
    <Paaltje :markering="voorbeeld" :breedte="76" class="shrink-0" />
    <div class="space-y-3 text-sm">
      <FilterGroep label="Kleur">
        <button v-for="k in KLEUR_OPTIES" :key="k" type="button" :title="KLEUREN[k].naam"
          class="h-7 w-7 rounded-full border-2" :class="model.kleur === k ? 'scale-110 border-den-800 ring-2 ring-den-200' : 'border-white shadow-[0_0_0_1px_#d6c39f]'"
          :style="{ background: KLEUREN[k].hex }" @click="model.kleur = k" />
      </FilterGroep>
      <FilterGroep label="Vorm">
        <button v-for="v in vormen" :key="v" type="button" :title="v === 'vlak' ? 'effen kleur' : VORMEN[v]?.naam"
          class="rounded-lg border p-0.5" :class="model.vorm === v ? 'border-den-700 ring-2 ring-den-200' : 'border-duin-300'"
          @click="model.vorm = v">
          <MarkeringPlaatje :markering="eigenMarkering(model.kleur, v, v === 'vlak' ? model.kleur : model.achtergrond)" :size="30" />
        </button>
      </FilterGroep>
      <FilterGroep v-if="model.vorm !== 'vlak'" label="Ondergrond">
        <Chip :aan="model.achtergrond === 'white'" @click="model.achtergrond = 'white'">wit plaatje</Chip>
        <Chip :aan="model.achtergrond === 'brown'" @click="model.achtergrond = 'brown'">direct op hout</Chip>
        <Chip :aan="model.achtergrond === 'yellow'" @click="model.achtergrond = 'yellow'">geel</Chip>
      </FilterGroep>
      <p class="text-xs text-veen-600">{{ beschrijf(voorbeeld) }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { KLEUREN, VORMEN, KIESBARE_VORMEN, eigenMarkering, beschrijf, type Kleur } from '#shared/markering'
import type { EigenMarkeringKeuze } from '~/utils/types'

const model = defineModel<EigenMarkeringKeuze>({ required: true })
const KLEUR_OPTIES: Kleur[] = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'black', 'white', 'brown']
const vormen = ['vlak', ...KIESBARE_VORMEN]
const voorbeeld = computed(() => eigenMarkering(model.value.kleur, model.value.vorm, model.value.vorm === 'vlak' ? model.value.kleur : model.value.achtergrond))
</script>
