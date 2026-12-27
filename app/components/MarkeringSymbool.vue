<!-- Tekent een markering in een 100×100-vlak. Gebruik binnen een <svg>. -->
<template>
  <g>
    <defs>
      <clipPath :id="clipId">
        <circle v-if="rond" cx="50" cy="50" r="47" />
        <rect v-else x="0" y="0" width="100" height="100" :rx="radius" />
      </clipPath>
    </defs>

    <!-- ondergrond -->
    <circle v-if="rond" cx="50" cy="50" r="47" :fill="bgHex" :stroke="rand" stroke-width="3" />
    <rect v-else x="1.5" y="1.5" width="97" height="97" :rx="radius" :fill="bgHex" :stroke="rand" stroke-width="3" />
    <rect v-if="m.achtergrond?.vorm === 'kader'" x="7" y="7" width="86" height="86" :rx="radius" fill="none"
      :stroke="hex(m.achtergrond.kleur)" stroke-width="12" />

    <!-- figuren -->
    <g :clip-path="`url(#${clipId})`">
      <g v-for="(f, i) in figuren" :key="i" :transform="schaal">
        <component :is="el.tag" v-for="(el, j) in f" :key="j" v-bind="el.attrs" />
      </g>
    </g>

    <!-- alleen kleur bekend: vraagteken over de kleur -->
    <text v-if="onbekendeVorm" x="50" y="68" text-anchor="middle" font-size="52" font-weight="800"
      :fill="m.lijnkleur === 'white' || m.lijnkleur === 'yellow' ? '#3a2a1c' : '#ffffff'" font-family="system-ui, sans-serif">?</text>

    <!-- tekst (bijv. LAW-afkorting) -->
    <text v-if="m.tekst" x="50" :y="tekstY" text-anchor="middle" :font-size="tekstGrootte" font-weight="800"
      :fill="hex(m.tekstkleur ?? 'black')" paint-order="stroke" stroke="#ffffff" :stroke-width="m.voorgrond.length ? 5 : 0"
      font-family="system-ui, sans-serif" letter-spacing="-1">{{ m.tekst }}</text>
  </g>
</template>

<script setup lang="ts">
import { KLEUREN, type Kleur, type Markering } from '#shared/markering'

const props = defineProps<{ markering: Markering }>()
const m = computed(() => props.markering)
const clipId = `clip-${Math.random().toString(36).slice(2, 9)}`

const hex = (k: Kleur | null | undefined) => (k ? KLEUREN[k].hex : '#9a9a9a')
const radius = 10

const onbekendeVorm = computed(() => m.value.bron === 'colour' || m.value.bron === 'naam' || m.value.bron === 'geen')
const rond = computed(() => m.value.achtergrond?.vorm === 'rond' || m.value.achtergrond?.vorm === 'cirkel')

const bgHex = computed(() => {
  if (onbekendeVorm.value) return m.value.lijnkleur ? hex(m.value.lijnkleur) : '#d9d2c3'
  const a = m.value.achtergrond
  if (!a?.kleur || a.vorm === 'cirkel' || a.vorm === 'kader') return '#ffffff'
  return hex(a.kleur)
})
const rand = computed(() => (['#ffffff', '#f4c400'].includes(bgHex.value) ? '#b9ad96' : 'rgba(0,0,0,.25)'))
const schaal = computed(() => (rond.value ? 'translate(50 50) scale(.74) translate(-50 -50)' : undefined))

type El = { tag: string; attrs: Record<string, string | number> }
function vorm(v: string, kleur: string): El[] {
  const f = { fill: kleur }
  const s = { fill: 'none', stroke: kleur, 'stroke-width': 11, 'stroke-linejoin': 'round' }
  const poly = (points: string, a: object = f): El => ({ tag: 'polygon', attrs: { points, ...a } })
  const rect = (x: number, y: number, w: number, h: number, a: object = f): El => ({ tag: 'rect', attrs: { x, y, width: w, height: h, ...a } })
  const path = (d: string, a: object = f): El => ({ tag: 'path', attrs: { d, ...a } })
  switch (v) {
    case 'arrow': return [poly('8,40 54,40 54,18 93,50 54,82 54,60 8,60')]
    case 'pointer': return [poly('22,14 86,50 22,86')]
    case 'bar': return [rect(0, 34, 100, 32)]
    case 'stripe': return [rect(34, 0, 32, 100)]
    case 'lower': return [rect(0, 50, 100, 50)]
    case 'upper': return [rect(0, 0, 100, 50)]
    case 'left': return [rect(0, 0, 50, 100)]
    case 'right': return [rect(50, 0, 50, 100)]
    case 'dot': return [{ tag: 'circle', attrs: { cx: 50, cy: 50, r: 27, ...f } }]
    case 'circle': return [{ tag: 'circle', attrs: { cx: 50, cy: 50, r: 30, ...s, 'stroke-width': 13 } }]
    case 'triangle': return [poly('50,13 89,83 11,83')]
    case 'triangle_turned': return [poly('11,17 89,17 50,87')]
    case 'triangle_line': return [poly('50,20 82,78 18,78', s)]
    case 'diamond': return [poly('50,8 92,50 50,92 8,50')]
    case 'diamond_line': return [poly('50,16 84,50 50,84 16,50', s)]
    case 'diamond_left': return [poly('50,8 50,92 8,50')]
    case 'diamond_right': return [poly('50,8 92,50 50,92')]
    case 'cross': return [path('M40 10h20v30h30v20H60v30H40V60H10V40h30z')]
    case 'x': return [path('M18 18L82 82M82 18L18 82', { ...s, 'stroke-width': 17, 'stroke-linecap': 'square' })]
    case 'rectangle': return [rect(18, 28, 64, 44)]
    case 'rectangle_line': return [rect(22, 30, 56, 40, s)]
    case 'corner': return [poly('0,0 64,0 0,64')]
    case 'L': return [path('M26 14h18v52h32v18H26z')]
    case 'turned_T': return [path('M41 14h18v52h27v18H14V66h27z')]
    case 'hexagon': return [poly('30,14 70,14 90,50 70,86 30,86 10,50')]
    case 'hiker': return [
      { tag: 'circle', attrs: { cx: 54, cy: 18, r: 9, ...f } },
      path('M52 32L44 60M44 60L34 88M44 60L60 88M50 40L66 52M50 40L34 50', { ...s, 'stroke-width': 9, 'stroke-linecap': 'round' }),
    ]
    case 'bowl': return [path('M14 36h72c0 26-16 42-36 42S14 62 14 36z')]
    // onbekende vorm: een kleine stip in de juiste kleur
    default: return [{ tag: 'circle', attrs: { cx: 50, cy: 50, r: 18, ...f } }]
  }
}

const figuren = computed(() => {
  if (onbekendeVorm.value) return []
  return m.value.voorgrond.filter((f) => f.vorm).map((f) => vorm(f.vorm, hex(f.kleur ?? 'black')))
})

const tekstGrootte = computed(() => Math.min(44, Math.round(150 / Math.max(1, (m.value.tekst || '').length))))
const tekstY = computed(() => {
  const fg = m.value.voorgrond[0]?.vorm
  if (fg === 'lower') return 40
  if (!m.value.voorgrond.length) return 50 + tekstGrootte.value / 3
  return 94
})
</script>
