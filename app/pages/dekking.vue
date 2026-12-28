<template>
  <div class="mx-auto max-w-4xl px-4 pb-16 pt-6">
    <h1 class="font-serif text-3xl font-semibold tracking-tight">Over de data</h1>
    <p class="mt-2 text-veen-800">
      De routes komen uit <a href="https://www.openstreetmap.org" class="text-den-600 underline" target="_blank" rel="noopener">OpenStreetMap</a>:
      alle wandelrelaties (<code class="code">route=hiking</code>, <code class="code">foot</code> of <code class="code">walking</code>) met minstens één stuk in Noord-Holland.
      Let op: rond Bergen en Egmond zijn veel routes als <code class="code">route=foot</code> getagd; wie alleen op <code class="code">hiking</code> zoekt, mist ze.
      De markering komt uit <code class="code">osmc:symbol</code>.
      <template v-if="d"> Stand van de gegevens: {{ datumNL(d.osmTijd) }}.</template>
    </p>

    <template v-if="d">
      <!-- kern -->
      <div class="mt-6 grid gap-3 sm:grid-cols-4">
        <div v-for="b in blokken" :key="b.label" class="rounded-xl border border-duin-200 bg-white p-3">
          <div class="font-serif text-2xl font-semibold tabular-nums" :class="b.kleur">{{ b.waarde }}</div>
          <div class="mt-0.5 text-xs leading-snug text-veen-600">{{ b.label }}</div>
        </div>
      </div>

      <Kaartje class="mt-6" titel="Hoe betrouwbaar is de markering?" icoon="🪧">
        <div class="flex h-4 overflow-hidden rounded-full">
          <div v-for="l in lagen" :key="l.label" :style="{ width: `${(l.n / d.totaal) * 100}%`, background: l.kleur }" :title="`${l.label}: ${l.n}`" />
        </div>
        <ul class="mt-4 space-y-3 text-sm">
          <li v-for="l in lagen" :key="l.label" class="flex gap-3">
            <span class="mt-1 h-3 w-3 shrink-0 rounded-sm" :style="{ background: l.kleur }" />
            <div><strong>{{ l.label }}: {{ l.n }} routes ({{ pct(l.n) }})</strong><br><span class="text-veen-600">{{ l.uitleg }}</span></div>
          </li>
        </ul>
      </Kaartje>

      <Kaartje class="mt-4" titel="Per soort route" icoon="📊">
        <div class="overflow-x-auto">
          <table class="w-full text-sm tabular-nums">
            <thead class="text-left text-xs text-veen-400">
              <tr><th class="py-1 pr-3 font-semibold">Soort</th><th class="pr-3 text-right">Routes</th><th class="pr-3 text-right">osmc:symbol</th><th class="pr-3 text-right">waarvan standaard</th><th class="pr-3 text-right">alleen kleur</th><th class="pr-3 text-right">niets</th><th class="text-right">ter plekke gecontroleerd</th></tr>
            </thead>
            <tbody class="divide-y divide-duin-100">
              <tr v-for="(s, k) in d.perSoort" :key="k">
                <td class="py-1.5 pr-3 font-semibold">{{ SOORT_LABEL[k as Soort] ?? k }}</td>
                <td class="pr-3 text-right">{{ s.totaal }}</td>
                <td class="pr-3 text-right">{{ s.osmc }}</td>
                <td class="pr-3 text-right text-let-700">{{ s.standaard || '' }}</td>
                <td class="pr-3 text-right">{{ (s.colour + s.naam) || '' }}</td>
                <td class="pr-3 text-right">{{ s.geen || '' }}</td>
                <td class="text-right text-den-700">{{ s.gecontroleerd || '' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mt-3 text-xs text-veen-600">
          Vormen in osmc:symbol:
          <span v-for="(n, v) in d.vormen" :key="v" class="mr-2 whitespace-nowrap">{{ VORMEN[v]?.naam ?? v }} {{ n }}×</span>.
          Echte "balk", "stip" of "driehoek" komen bijna niet voor. De meeste routes in OSM zijn pijlen (Wandelnetwerk) of streepjes (LAW en streekpaden).
        </p>
      </Kaartje>

      <Kaartje class="mt-4" titel="Waar de gaten zitten" icoon="🕳️">
        <p class="text-sm text-veen-800">
          Juist de bekende paaltjesroutes van de terreinbeheerders ontbreken vaak als routerelatie in OSM.
          Dit is het aantal <strong>lokale</strong> routes (geen LAW of streekpad) per gebied:
        </p>
        <ul class="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <li v-for="g in gebiedenGesorteerd" :key="g.id" class="flex justify-between border-b border-duin-100 py-1">
            <span>{{ g.naam }}</span>
            <strong :class="(d.gebiedenLokaal[g.id] ?? 0) <= 2 ? 'text-nee-700' : 'text-veen-800'">{{ d.gebiedenLokaal[g.id] ?? 0 }}</strong>
          </li>
        </ul>
        <p class="mt-4 text-sm text-veen-800">Lokale routes per regio:</p>
        <ul class="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <li v-for="r in REGIOS" :key="r.id" class="flex justify-between border-b border-duin-100 py-1" :title="r.plaatsen">
            <span>{{ r.naam }}</span><strong>{{ d.regios?.[r.id] ?? 0 }}</strong>
          </li>
        </ul>
        <p v-if="d.wegwijzer" class="mt-3 text-sm text-veen-800">
          Van de {{ d.wegwijzer.totaal }} wandelroutes op natuurwegwijzer.nl staan er {{ d.wegwijzer.gekoppeld }} in OSM.
          Heeft OSM daar alleen een kleur, dan geldt de markering van natuurwegwijzer.
          De andere {{ d.wegwijzer.zonderLijn }} staan erin met alleen hun startpunt; {{ d.wegwijzer.markering }} daarvan met een markering.
          Zet er zelf een GPX bij als je ze gelopen hebt.
          <template v-if="d.wegwijzer.zonderStart?.length">Zonder startpunt op natuurwegwijzer, en dus niet in de app: {{ d.wegwijzer.zonderStart.join(', ') }}. Een deel daarvan staat wel in OSM.</template>
        </p>
        <p class="mt-3 text-sm text-veen-800">
          De paaltjesroutes van Staatsbosbeheer in de Schoorlse Duinen staan niet in OSM, en Staatsbosbeheer biedt ze alleen als pdf aan.
          Ook het Amsterdamse Bos heeft bijna geen eigen routes in OSM.
          Voor die routes: <NuxtLink to="/toevoegen" class="font-semibold text-den-600 underline">voeg ze zelf toe met een GPX</NuxtLink> en kies de paaltjes.
          Of zet ze in OpenStreetMap, dan heeft iedereen er iets aan.
        </p>
      </Kaartje>

      <Kaartje class="mt-4" titel="Bronnen" icoon="📚">
        <ul class="space-y-2 text-sm text-veen-800">
          <li><strong>OpenStreetMap</strong> (via Overpass): routes, ondergrond, horeca, parkeren, OV-haltes, toiletten en {{ knooppunten }} wandelknooppunten. © OpenStreetMap-bijdragers, licentie ODbL.</li>
          <li><strong>OSM-geschiedenis</strong>: voor routes met het standaardpatroon is de eerdere osmc-waarde opgezocht. Die staat op de routepagina als die echt iets anders zegt.</li>
          <li><strong>Natuurwegwijzer.nl</strong> (natuurorganisaties in Noord-Holland, met steun van de provincie): naam, lengte, beheerder, startpunt, parkeren, markering en de kenschets van één regel, voor alle {{ d.wegwijzer?.totaal ?? '' }} wandelroutes (geen fiets- en kanoroutes). Alleen die feiten; voor de beschrijving linkt de routepagina naar natuurwegwijzer.</li>
          <li><strong>Omgeving</strong>: benoemde natuurgebieden, bossen, heides en parken (vanaf 5 ha) uit OSM. Bij een route zonder lijn: wat rond het startpunt ligt.</li>
          <li><strong>Wandelnet</strong> (LAW, streekpaden, NS-wandelingen): heeft geen open API. De etappes staan goed in OSM, met een link naar Wandelnet via de website-tag.</li>
          <li><strong>Toegang en honden</strong>: per gebied handmatig vastgelegd in <code class="code">data/gebieden.json</code>, met bron. AWD (Waternet) en NHD (PWN-duinkaart) zijn nagezocht; de rest is een indicatie.</li>
          <li><strong>Reviews</strong>: Komoot heeft geen open API en Google-reviews mag je niet opslaan. Daarom houd je je eigen ervaringen bij, en linkt de routepagina naar Google Maps.</li>
        </ul>
        <p class="mt-3 rounded-lg bg-duin-100 p-3 text-xs text-veen-600">
          Verversen: <code class="code">npm run data</code> haalt alles opnieuw op bij Overpass en bouwt <code class="code">public/data</code>.
          <code class="code">node scripts/fetch-history.mjs</code> vult de OSM-geschiedenis aan voor nieuwe routes.
          <code class="code">node scripts/fetch-natuurwegwijzer.mjs</code> haalt de natuurwegwijzer-gegevens opnieuw op.
        </p>
      </Kaartje>
    </template>
  </div>
</template>

<script setup lang="ts">
import { VORMEN } from '#shared/markering'
import { REGIOS } from '#shared/regios'
import type { Gebied, Soort } from '~/utils/types'

const d = ref<Record<string, any> | null>(null)
const gebieden = ref<Gebied[]>([])
const knooppunten = ref(0)
onMounted(async () => {
  const [dek, g, k] = await Promise.all([laadDekking(), laadGebieden(), laadKnooppunten()])
  d.value = dek
  gebieden.value = g
  knooppunten.value = k.length
})

const pct = (n: number) => `${Math.round((n / d.value!.totaal) * 100)}%`
const blokken = computed(() => {
  const x = d.value!
  return [
    { label: 'wandelroutes in OSM', waarde: x.totaal, kleur: 'text-den-800' },
    { label: 'met osmc:symbol', waarde: pct(x.bron.osmc), kleur: 'text-den-800' },
    { label: 'daarvan het bulkpatroon van het Wandelnetwerk', waarde: x.standaardpatroon, kleur: 'text-let-700' },
    { label: 'ter plekke gecontroleerd (survey:date)', waarde: x.gecontroleerd, kleur: 'text-den-700' },
  ]
})
const lagen = computed(() => {
  const x = d.value!
  const specifiek = x.bron.osmc - x.standaardpatroon
  return [
    { label: 'Specifiek symbool', n: specifiek, kleur: '#2f664c', uitleg: `LAW (wit-rood), streekpaden (geel-rood), NS-wandelingen en lokale routes met een eigen symbool. ${x.gecontroleerd} routes hebben een survey:date, vooral LAW-etappes. Dit klopt meestal.` },
    { label: 'Standaardpatroon Wandelnetwerk', n: x.standaardpatroon, kleur: '#e0a030', uitleg: 'Gekleurde pijl op een witte ronde sticker. In 2024–2025 per gemeente in bulk ingevoerd ("WNW … gekleurde routes inleggen", bron Wandelnet). Dat past bij hoe het Wandelnetwerk zijn gekleurde routes markeert, maar het is niet ter plekke gecontroleerd. Een paar specifiekere oude waarden zijn daarbij overschreven.' },
    { label: 'Alleen een kleur', n: x.bron.colour + x.bron.naam, kleur: '#c9b38a', uitleg: 'Uit de colour-tag of uit de naam ("Petten rood 7,9 km"). Je weet de kleur, maar niet de vorm.' },
    { label: 'Niets', n: x.bron.geen, kleur: '#e2dccf', uitleg: 'Vooral oudere streekpadtrajecten en ommetjes. Leg zelf vast wat je ziet; dat gaat voor OSM.' },
  ]
})
const gebiedenGesorteerd = computed(() => [...gebieden.value].sort((a, b) => (d.value!.gebiedenLokaal[a.id] ?? 0) - (d.value!.gebiedenLokaal[b.id] ?? 0)))
</script>

<style scoped>
@reference "../assets/css/main.css";
.code { @apply rounded bg-duin-100 px-1 text-[0.85em]; }
</style>
