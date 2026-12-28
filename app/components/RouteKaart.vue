<template>
  <div class="relative h-full w-full">
    <div ref="el" class="h-full w-full" />
    <div class="absolute bottom-6 left-2 z-[500] flex flex-wrap gap-1.5">
      <button v-for="l in lagen" :key="l.id" type="button"
        class="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shadow-sm"
        :class="toon[l.id] ? 'border-den-700 bg-white text-den-800' : 'border-duin-300 bg-white/80 text-veen-400'"
        @click="toon[l.id] = !toon[l.id]">
        <span class="poi-pin !h-4 !w-4 !border !text-[9px]" :style="{ background: l.kleur }">{{ l.letter }}</span>
        {{ l.label }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type * as Leaflet from 'leaflet'
import type { RouteDetail, Poi } from '~/utils/types'

const props = defineProps<{ route: RouteDetail }>()
const el = ref<HTMLElement>()
let L: typeof Leaflet
let map: Leaflet.Map
const groepen: Record<string, Leaflet.LayerGroup> = {}

const lagen = [
  { id: 'knooppunten', label: 'Knooppunten', letter: '#', kleur: '#c0392b' },
  { id: 'horeca', label: 'Horeca', letter: 'H', kleur: '#d97706' },
  { id: 'parkeren', label: 'Parkeren', letter: 'P', kleur: '#2c6aa0' },
  { id: 'ov', label: 'OV', letter: 'OV', kleur: '#7d4a8f' },
  { id: 'toilet', label: 'Toilet', letter: 'WC', kleur: '#3b7a5c' },
] as const
const toon = reactive<Record<string, boolean>>({ knooppunten: true, horeca: true, parkeren: true, ov: true, toilet: false })

function pin(letter: string, kleur: string, maat = 20) {
  return L.divIcon({ className: '', html: `<div class="poi-pin" style="background:${kleur};width:${maat}px;height:${maat}px;font-size:${letter.length > 1 ? 8 : 11}px">${letter}</div>`, iconSize: [maat, maat], iconAnchor: [maat / 2, maat / 2] })
}
const naam = (p: Poi, standaard: string) => esc(p.naam || standaard)
const osmLink = (p: Poi) => /^(node|way|relation)\/\d+$/.test(p.osm) ? ` · <a href="https://www.openstreetmap.org/${p.osm}" target="_blank" rel="noopener">OSM</a>` : ''

function teken() {
  const r = props.route
  for (const g of Object.values(groepen)) g.remove()
  const lijn = L.layerGroup().addTo(map)
  const kleur = lijnHex(r.markering)
  for (const s of r.zijsegmenten) L.polyline(s, { color: kleur, weight: 3, dashArray: '6 7', opacity: 0.8 }).bindTooltip('Aanloop of variant').addTo(lijn)
  for (const s of r.segmenten) {
    L.polyline(s, { color: '#ffffff', weight: 8, opacity: 0.95 }).addTo(lijn)
    L.polyline(s, { color: kleur, weight: 4.5 }).addTo(lijn)
  }
  const startTip = r.zonderLijn ? `Startpunt volgens natuurwegwijzer.nl${r.wegwijzerInfo?.startpunt ? `: ${esc(r.wegwijzerInfo.startpunt)}` : ''}`
    : r.rondje ? 'Begin- en eindpunt in OSM (bij een rondje kun je overal instappen)' : 'Begin'
  L.marker(r.start, { icon: pin(r.rondje || r.zonderLijn ? 'S' : 'A', '#24503d', 24), zIndexOffset: 1000 }).bindTooltip(startTip).addTo(lijn)
  if (!r.rondje && r.segmenten.length) L.marker(r.eind, { icon: pin('B', '#24503d', 24), zIndexOffset: 1000 }).bindTooltip('Eind').addTo(lijn)
  groepen.lijn = lijn

  groepen.knooppunten = L.layerGroup(r.knooppuntenLijst.map((k) =>
    L.marker([k.lat, k.lon], { icon: L.divIcon({ className: '', html: `<div class="kn-label">${esc(k.nr)}</div>`, iconSize: [26, 20], iconAnchor: [13, 10] }) })
      .bindTooltip(`Knooppunt ${esc(k.nr)}`)))
  groepen.horeca = L.layerGroup(r.horecaLijst.map((p) =>
    L.marker([p.lat, p.lon], { icon: pin('H', '#d97706') }).bindPopup(`<strong>${naam(p, p.soort ?? 'Horeca')}</strong><br>${esc(p.soort)} · ${km(p.afstand)} van de route${p.open ? `<br><small>${esc(p.open)}</small>` : ''}${osmLink(p)}`)))
  groepen.parkeren = L.layerGroup(r.parkerenLijst.map((p) =>
    L.marker([p.lat, p.lon], { icon: pin('P', '#2c6aa0') }).bindPopup(`<strong>${naam(p, 'Parkeerplaats')}</strong><br>${p.fee === 'yes' ? 'betaald' : p.fee === 'no' ? 'gratis' : 'betaald/gratis onbekend'}${p.plekken ? ` · ${p.plekken} plekken` : ''}<br>${km(p.afstand)} van de route${osmLink(p)}`)))
  groepen.ov = L.layerGroup([
    ...r.stationsLijst.map((p) => L.marker([p.lat, p.lon], { icon: pin('NS', '#f4c400', 24) }).bindPopup(`<strong>Station ${esc(p.naam)}</strong><br>${km(p.afstand)} van de route`)),
    ...r.haltesLijst.map((p) => L.marker([p.lat, p.lon], { icon: pin(p.soort === 'tram' ? 'T' : p.soort === 'metro' ? 'M' : 'B', '#7d4a8f') }).bindPopup(`<strong>${naam(p, 'Halte')}</strong><br>${esc(p.soort)} · ${km(p.afstand)} van de route`)),
    ...r.veerLijst.map((p) => L.marker([p.lat, p.lon], { icon: pin('V', '#2c6aa0') }).bindPopup(`<strong>${naam(p, 'Veer')}</strong>`)),
  ])
  groepen.toilet = L.layerGroup(r.toilettenLijst.map((p) =>
    L.marker([p.lat, p.lon], { icon: pin('WC', '#3b7a5c') }).bindPopup(`<strong>Toilet</strong>${p.fee === 'yes' ? ' (betaald)' : ''}<br>${km(p.afstand)} van de route`)))
  zichtbaarheid()
}

function zichtbaarheid() {
  for (const l of lagen) {
    const g = groepen[l.id]
    if (!g) continue
    if (toon[l.id]) g.addTo(map); else g.remove()
  }
}

onMounted(async () => {
  L = await leaflet()
  map = L.map(el.value!, { zoomControl: true })
  basisLagen(L, map)
  teken()
  past()
})
function past() {
  map.fitBounds([[props.route.bbox[0], props.route.bbox[1]], [props.route.bbox[2], props.route.bbox[3]]], { padding: [24, 24] })
}
onBeforeUnmount(() => map?.remove())
watch(toon, zichtbaarheid)
watch(() => props.route, (nu, oud) => { if (!map) return; teken(); if (nu.segmenten !== oud?.segmenten) past() })

defineExpose({ toon: (lat: number, lon: number) => map?.setView([lat, lon], Math.max(map.getZoom(), 16)) })
</script>
