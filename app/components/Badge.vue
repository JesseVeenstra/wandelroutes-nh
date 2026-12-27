<template>
  <span class="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold" :class="KLASSEN[toon]">
    <slot />
  </span>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ toon?: 'neutraal' | 'goed' | 'let' | 'nee' | 'info' | 'heide' }>(), { toon: 'neutraal' })
const KLASSEN = {
  neutraal: 'bg-duin-100 text-veen-600',
  goed: 'bg-den-50 text-den-700',
  let: 'bg-let-100 text-let-700',
  nee: 'bg-nee-100 text-nee-700',
  info: 'bg-zee-100 text-zee-600',
  heide: 'bg-heide-100 text-heide-600',
}
</script>
