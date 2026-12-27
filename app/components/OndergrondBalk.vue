<template>
  <div>
    <div class="flex h-3 overflow-hidden rounded-full bg-duin-100">
      <div v-for="d in delen" :key="d.id" :style="{ width: `${d.pct}%`, background: d.kleur }" :title="`${d.label}: ${d.pct}%`" />
    </div>
    <ul class="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-veen-600">
      <li v-for="d in delen" :key="d.id" class="flex items-center gap-1">
        <span class="h-2.5 w-2.5 rounded-sm" :style="{ background: d.kleur }" />{{ d.label }} {{ d.pct }}%
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ ondergrond: Record<string, number> }>()
const SOORTEN = [
  { id: 'verhard', label: 'verhard', kleur: '#7b8794' },
  { id: 'halfverhard', label: 'halfverhard/schelpen', kleur: '#c9b38a' },
  { id: 'zand', label: 'zand', kleur: '#ecd18c' },
  { id: 'onverhard', label: 'onverhard (grond/gras)', kleur: '#8a5a2b' },
  { id: 'onbekend', label: 'onbekend', kleur: '#e2dccf' },
]
const delen = computed(() => SOORTEN.map((s) => ({ ...s, pct: props.ondergrond[s.id] ?? 0 })).filter((d) => d.pct > 0))
</script>
