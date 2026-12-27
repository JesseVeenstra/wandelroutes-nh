<!-- Alleen het markeringsplaatje, voor lijsten, filters en de kaart. -->
<template>
  <svg :width="size" :height="size" viewBox="-4 -4 108 108" role="img" :aria-label="label" class="inline-block shrink-0">
    <title>{{ label }}</title>
    <MarkeringSymbool :markering="markering" />
  </svg>
</template>

<script setup lang="ts">
import { beschrijf, type Markering } from '#shared/markering'

const props = withDefaults(defineProps<{ markering: Markering; size?: number }>(), { size: 32 })
const label = computed(() => beschrijf(props.markering))
</script>
