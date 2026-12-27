<!-- Getekend houten wandelpaaltje met de markering erop, zoals je het in het veld tegenkomt. -->
<template>
  <svg :width="breedte" :height="breedte * 1.9" viewBox="0 0 120 228" role="img" :aria-label="label">
    <title>{{ label }}</title>
    <defs>
      <linearGradient :id="`hout-${uid}`" x1="0" x2="1">
        <stop offset="0" stop-color="#6b4626" />
        <stop offset=".35" stop-color="#9a6a3c" />
        <stop offset=".7" stop-color="#8a5c32" />
        <stop offset="1" stop-color="#5a3a1f" />
      </linearGradient>
      <linearGradient :id="`kop-${uid}`" x1="0" x2="1">
        <stop offset="0" stop-color="#7c5330" />
        <stop offset="1" stop-color="#b4834f" />
      </linearGradient>
    </defs>

    <!-- schaduw en gras -->
    <ellipse cx="60" cy="219" rx="46" ry="7" fill="rgba(40,30,15,.18)" />
    <path d="M18 220c4-10 6-14 8-18M30 221c1-9 0-12-2-17M90 221c2-8 4-12 7-16M100 220c0-7-1-10-3-14M70 222c2-6 3-9 5-12" stroke="#4f7a3a" stroke-width="3" stroke-linecap="round" fill="none" />

    <!-- paal met afgeschuinde kop -->
    <path d="M32 30 L60 14 L88 30 L88 218 L32 218 Z" :fill="`url(#hout-${uid})`" />
    <path d="M32 30 L60 14 L88 30 Z" :fill="`url(#kop-${uid})`" />
    <path d="M44 60v150M60 40v172M75 70v140" stroke="rgba(40,22,8,.22)" stroke-width="1.5" fill="none" />
    <path d="M50 120c3 4 3 9 0 13" stroke="rgba(40,22,8,.3)" stroke-width="1.5" fill="none" />

    <!-- effen markering: gekleurde band om de paal -->
    <template v-if="effen">
      <rect x="32" y="38" width="56" height="46" :fill="bandKleur" stroke="rgba(0,0,0,.18)" stroke-width="1.5" />
      <text v-if="markering.tekst" x="60" y="68" text-anchor="middle" :font-size="Math.min(18, 84 / markering.tekst.length)" font-weight="800"
        :fill="hexTekst" font-family="system-ui, sans-serif">{{ markering.tekst }}</text>
    </template>
    <!-- anders: plaatje of sticker op de paal -->
    <g v-else transform="translate(35 40) scale(.5)">
      <MarkeringSymbool :markering="markering" />
    </g>
  </svg>
</template>

<script setup lang="ts">
import { beschrijf, KLEUREN, type Markering } from '#shared/markering'

const props = withDefaults(defineProps<{ markering: Markering; breedte?: number }>(), { breedte: 110 })
const uid = Math.random().toString(36).slice(2, 8)
const label = computed(() => beschrijf(props.markering))

// "yellow:yellow" e.d.: geen figuur, alleen een kleur → een gekleurde band om de paal.
const effen = computed(() => ['osmc', 'wegwijzer', 'eigen'].includes(props.markering.bron) && !props.markering.voorgrond.length && props.markering.achtergrond?.vorm === 'vlak' && !!props.markering.achtergrond.kleur)
const bandKleur = computed(() => KLEUREN[props.markering.achtergrond?.kleur ?? 'white'].hex)
const hexTekst = computed(() => KLEUREN[props.markering.tekstkleur ?? 'black'].hex)
</script>
