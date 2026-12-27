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
const perRoute = new Map<string, Leaflet.Path[]>()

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
    const kleur = lijnHex(r.markering)
    const tip = `<strong>${esc(r.naam)}</strong><br>${kmGetal(r.km)} km · ${SOORT_KORT[r.soort]}`
    if (!segs) {
      // route zonder lijn: alleen het startpunt
      if (!r.zonderLijn) continue
      const stip = L.circleMarker(r.start, { radius: 6, color: '#ffffff', weight: 2, fillColor: kleur, fillOpacity: 1, renderer })
      stip.bindTooltip(`${tip}<br><em>alleen startpunt bekend</em>`)
      stip.on('click', () => emit('kies', r.id))
      stip.on('mouseover', () => emit('hover', r.id))
      stip.on('mouseout', () => emit('hover', null))
      laag.addLayer(stip)
      perRoute.set(r.id, [stip, stip])
      continue
    }
    const rand = L.polyline(segs, { color: '#ffffff', weight: 5.5, opacity: 0.9, renderer, interactive: false })
    const lijn = L.polyline(segs, { color: kleur, weight: 3, opacity: 0.95, renderer })
    lijn.bindTooltip(tip, { sticky: true })
    lijn.on('click', () => emit('kies', r.id))
    lijn.on('mouseover', () => emit('hover', r.id))
    lijn.on('mouseout', () => emit('hover', null))
    laag.addLayer(rand).addLayer(lijn)
    perRoute.set(r.id, [rand, lijn])
  }
}

watch(() => [props.routes, props.lijnen], teken)
const dik = (p: Leaflet.Path | undefined, aan: boolean) => {
  if (p instanceof L.CircleMarker) p.setRadius(aan ? 10 : 6)
  else p?.setStyle({ weight: aan ? 7 : 3 })
}
watch(() => props.actief, (id, oud) => {
  if (oud) dik(perRoute.get(oud)?.[1], false)
  if (id) { const l = perRoute.get(id); dik(l?.[1], true); l?.[0]?.bringToFront(); l?.[1]?.bringToFront() }
})

defineExpose({ naar: (bbox: [number, number, number, number]) => map?.fitBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], { maxZoom: 14, padding: [30, 30] }) })
</script>
