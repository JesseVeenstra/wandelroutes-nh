<template>
  <div ref="el" class="h-full w-full" />
</template>

<script setup lang="ts">
import type * as Leaflet from 'leaflet'
import type { Punt } from '#shared/geo'
import type { RouteSamenvatting } from '~/utils/types'

const props = defineProps<{ routes: RouteSamenvatting[]; lijnen: Record<string, Punt[][]>; actief?: string | null }>()
const emit = defineEmits<{ bounds: [[number, number, number, number]]; kies: [string]; hover: [string | null] }>()

const el = ref<HTMLElement>()
let L: typeof Leaflet
let map: Leaflet.Map
let laag: Leaflet.LayerGroup
const perRoute = new Map<string, Leaflet.Polyline[]>()

onMounted(async () => {
  L = await leaflet()
  map = L.map(el.value!, { preferCanvas: true, zoomControl: true }).fitBounds(NH_BOUNDS)
  basisLagen(L, map)
  laag = L.layerGroup().addTo(map)
  const meld = () => { const b = map.getBounds(); emit('bounds', [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]) }
  map.on('moveend', meld)
  teken()
  meld()
})
onBeforeUnmount(() => map?.remove())

function teken() {
  if (!map) return
  laag.clearLayers()
  perRoute.clear()
  const renderer = L.canvas({ tolerance: 6 })
  for (const r of props.routes) {
    const segs = props.lijnen[r.id]
    if (!segs) continue
    const kleur = lijnHex(r.markering)
    const rand = L.polyline(segs, { color: '#ffffff', weight: 5.5, opacity: 0.9, renderer, interactive: false })
    const lijn = L.polyline(segs, { color: kleur, weight: 3, opacity: 0.95, renderer })
    lijn.bindTooltip(`<strong>${esc(r.naam)}</strong><br>${kmGetal(r.km)} km · ${SOORT_KORT[r.soort]}`, { sticky: true })
    lijn.on('click', () => emit('kies', r.id))
    lijn.on('mouseover', () => emit('hover', r.id))
    lijn.on('mouseout', () => emit('hover', null))
    laag.addLayer(rand).addLayer(lijn)
    perRoute.set(r.id, [rand, lijn])
  }
}

watch(() => [props.routes, props.lijnen], teken)
watch(() => props.actief, (id, oud) => {
  if (oud) perRoute.get(oud)?.[1]?.setStyle({ weight: 3 })
  if (id) { const l = perRoute.get(id); l?.[1]?.setStyle({ weight: 7 }); l?.[0]?.bringToFront(); l?.[1]?.bringToFront() }
})

defineExpose({ naar: (bbox: [number, number, number, number]) => map?.fitBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], { maxZoom: 14, padding: [30, 30] }) })
</script>
