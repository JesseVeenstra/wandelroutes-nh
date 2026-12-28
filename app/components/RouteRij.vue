<template>
  <NuxtLink :to="`/route/${route.id}`" class="flex gap-3 border-b border-duin-100 px-4 py-3 hover:bg-white">
    <MarkeringPlaatje :markering="route.markering" :size="40" class="mt-0.5" />
    <div class="min-w-0 flex-1">
      <div class="flex items-baseline gap-2">
        <h3 class="truncate font-semibold text-veen-900">{{ route.naam }}</h3>
        <span v-if="notitie?.favoriet" class="text-let-700" title="Favoriet">★</span>
      </div>
      <div class="mt-0.5 text-xs text-veen-600">
        <strong class="text-veen-800">{{ kmGetal(route.km) }} km</strong>
        <template v-if="route.rondje"> · rondje</template>
        · {{ SOORT_KORT[route.soort] }}
        <template v-if="route.beheerder"> · {{ route.beheerder }}</template>
      </div>
      <div v-if="route.plaatsen?.length || route.omgeving?.length" class="truncate text-xs text-veen-400">
        <template v-if="route.plaatsen?.length">bij {{ route.plaatsen.slice(0, 3).join(', ') }}</template>
        <template v-if="route.plaatsen?.length && route.omgeving?.length"> · </template>
        <template v-if="route.omgeving?.length">{{ route.omgeving.slice(0, 2).map((o) => o.naam).join(', ') }}</template>
      </div>
      <div class="mt-1.5 flex flex-wrap gap-1">
        <Badge v-if="route.zonderLijn && !notitie?.lijn" toon="neutraal">alleen startpunt</Badge>
        <Badge v-if="route.toegang === 'kaart'" toon="let">🎫 kaart nodig</Badge>
        <Badge v-if="route.hond === 'nee'" toon="nee">geen honden</Badge>
        <Badge v-else-if="route.hond === 'aangelijnd' || route.hond === 'ja'" toon="goed">hond mag</Badge>
        <Badge v-if="route.station && route.station.m <= 2000" toon="info">🚆 {{ km(route.station.m) }}</Badge>
        <Badge v-if="route.horeca" toon="neutraal">☕ {{ route.horeca }}</Badge>
        <Badge v-if="route.modder === 'hoog'" toon="let">modderkans</Badge>
        <Badge v-if="cijfer" toon="heide">{{ '★'.repeat(Math.round(cijfer)) }} {{ ervaringen!.length }}× gelopen</Badge>
        <Badge v-else-if="ervaringen?.length" toon="heide">{{ ervaringen.length }}× gelopen</Badge>
        <Badge v-for="t in notitie?.tags ?? []" :key="t" toon="heide"># {{ t }}</Badge>
      </div>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { RouteSamenvatting, RouteNotitie, Ervaring } from '~/utils/types'

const props = defineProps<{ route: RouteSamenvatting; notitie?: RouteNotitie; ervaringen?: Ervaring[] }>()
const cijfer = computed(() => {
  const c = (props.ervaringen ?? []).map((e) => e.cijfer).filter((x): x is number => x != null)
  return c.length ? c.reduce((a, b) => a + b, 0) / c.length : null
})
</script>
