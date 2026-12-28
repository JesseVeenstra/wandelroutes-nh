<template>
  <div v-if="laden" class="p-10 text-center text-veen-600">Route laden…</div>
  <div v-else-if="!route" class="mx-auto max-w-xl p-10 text-center">
    <p class="text-lg font-semibold">Deze route bestaat niet (meer).</p>
    <NuxtLink to="/" class="mt-3 inline-block text-den-600 underline">Terug naar alle routes</NuxtLink>
  </div>

  <div v-else class="mx-auto max-w-7xl px-4 pb-16 pt-4">
    <NuxtLink to="/" class="text-sm font-semibold text-den-600 hover:underline">← Alle routes</NuxtLink>

    <!-- kop -->
    <header class="mt-2 flex flex-wrap items-start gap-4">
      <div class="w-full min-w-0 sm:w-auto sm:flex-1">
        <h1 class="font-serif text-3xl font-semibold leading-tight tracking-tight text-veen-900 sm:text-4xl">{{ route.naam }}</h1>
        <p class="mt-1.5 space-x-1.5 text-sm leading-relaxed text-veen-600">
          <Badge :toon="route.soort === 'eigen' ? 'heide' : 'goed'">{{ SOORT_LABEL[route.soort] }}</Badge>
          <strong class="text-veen-900">{{ kmGetal(route.km) }} km</strong>
          <span v-if="route.rondje !== null">{{ route.rondje ? 'rondwandeling' : route.tags.from && route.tags.to ? `van ${route.tags.from} naar ${route.tags.to}` : 'lijnroute' }}</span>
          <span v-if="route.beheerder">· {{ route.beheerder }}</span>
          <span v-if="route.plaatsen?.length">· bij {{ route.plaatsen.join(', ') }}</span>
          <span v-for="g in gebiedenVanRoute" :key="g.id">· {{ g.naam }}</span>
        </p>
        <p v-if="route.kenschets || omgevingTekst" class="mt-1 text-sm text-veen-800">
          <template v-if="route.kenschets"><span class="italic">“{{ route.kenschets }}”</span><span class="text-xs text-veen-600"> (natuurwegwijzer)</span></template>
          <template v-if="route.kenschets && omgevingTekst"> · </template>
          <template v-if="omgevingTekst">{{ route.zonderLijn && !route.lijnVanJou ? 'Rond de start' : 'Door' }}: {{ omgevingTekst }}</template>
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="knop" :class="notitie.favoriet && 'knop-aan'" @click="zetNotitie(id, (n) => (n.favoriet = !n.favoriet))">★ Favoriet</button>
        <button type="button" class="knop" :class="notitie.wilLopen && 'knop-aan'" @click="zetNotitie(id, (n) => (n.wilLopen = !n.wilLopen))">Wil ik lopen</button>
        <button v-if="route.segmenten.length" type="button" class="knop knop-primair" @click="gpx">⤓ GPX</button>
      </div>
    </header>

    <div class="mt-5 grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <!-- linkerkolom -->
      <div class="order-2 space-y-4 lg:order-1">
        <!-- route zonder lijn -->
        <Kaartje v-if="route.zonderLijn" :titel="route.lijnVanJou ? 'Lijn uit jouw GPX' : 'Alleen het startpunt is bekend'" icoon="📍">
          <template v-if="!route.lijnVanJou">
            <p class="text-sm leading-relaxed text-veen-800">
              Deze route staat niet in OpenStreetMap en er is geen lijn als open data,
              dus hier staan alleen het startpunt en de gegevens van
              <a :href="route.wegwijzerInfo?.url" target="_blank" rel="noopener" class="font-semibold text-den-600 underline">natuurwegwijzer.nl</a>.
              <template v-if="route.markering.lijnkleur">Ter plekke volg je de markering.</template>
              <template v-else>Een markering wordt niet genoemd: neem de routebeschrijving van natuurwegwijzer mee.</template>
            </p>
          </template>
          <p v-else class="text-sm text-veen-800">Je hebt zelf een lijn toegevoegd<template v-if="notitie.lijnBestand"> ({{ notitie.lijnBestand }})</template>. Die staat alleen in deze browser.</p>
          <ul v-if="route.wegwijzerInfo" class="mt-2 space-y-1 text-sm">
            <li v-if="route.wegwijzerInfo.startpunt"><span class="text-veen-600">Start:</span> {{ route.wegwijzerInfo.startpunt }}</li>
            <li v-if="route.wegwijzerInfo.parkeren"><span class="text-veen-600">Parkeren:</span> {{ route.wegwijzerInfo.parkeren }}</li>
          </ul>
          <div class="mt-3 flex flex-wrap items-center gap-2 border-t border-duin-100 pt-3">
            <label class="knop cursor-pointer">
              {{ route.lijnVanJou ? 'Andere GPX kiezen' : 'GPX toevoegen' }}
              <input type="file" accept=".gpx,application/gpx+xml" class="sr-only" @change="(e) => leesLijn((e.target as HTMLInputElement).files?.[0])">
            </label>
            <button v-if="route.lijnVanJou" type="button" class="text-xs font-semibold text-nee-700 underline" @click="wisLijn">lijn weghalen</button>
            <span v-else class="text-xs text-veen-600">Bijv. na het lopen uit je horloge, of zelf getekend.</span>
          </div>
          <p v-if="lijnFout" class="mt-2 text-xs text-nee-700">{{ lijnFout }}</p>
        </Kaartje>

        <!-- markering -->
        <Kaartje titel="Wat volg je?" icoon="🪧">
          <div class="flex gap-4">
            <Paaltje :markering="effectieveMarkering" :breedte="96" class="shrink-0" />
            <div class="min-w-0 space-y-2 text-sm">
              <p class="text-base font-semibold leading-snug text-veen-900">{{ beschrijf(effectieveMarkering) }}</p>
              <p v-if="notitie.markering" class="text-xs text-heide-600">
                Dit is jouw waarneming. Volgens {{ route.markering.bron === 'wegwijzer' ? 'natuurwegwijzer.nl' : 'OSM' }}: {{ beschrijf(route.markering) }}
                <button type="button" class="underline" @click="zetNotitie(id, (n) => delete n.markering)">wissen</button>
              </p>
              <ul class="space-y-1 text-xs text-veen-600">
                <li v-if="route.markering.bron === 'wegwijzer'">
                  Bron: <a :href="route.wegwijzerInfo?.url ?? route.wegwijzer ?? ''" target="_blank" rel="noopener" class="text-den-600 underline">natuurwegwijzer.nl</a><template v-if="route.wegwijzerInfo?.beheerder">, gegevens van {{ route.wegwijzerInfo.beheerder }}</template>.
                  De tekening is uit die zin afgeleid.
                </li>
                <li v-else-if="route.markering.raw && (route.markering.bron === 'osmc' || route.markering.bron === 'colour')">Bron: <code class="rounded bg-duin-100 px-1">{{ route.markering.bron === 'osmc' ? 'osmc:symbol' : 'colour' }}={{ route.markering.raw }}</code></li>
                <li v-if="route.markeringOsm">OSM zegt alleen: {{ beschrijf(route.markeringOsm) }}</li>
                <li v-if="wegwijzerAnders" class="rounded-lg bg-let-100 p-2 text-let-700">
                  <strong>Bronnen verschillen.</strong> Natuurwegwijzer.nl:
                  <span class="inline-flex items-center gap-1 align-middle"><MarkeringPlaatje :markering="route.wegwijzerInfo!.markering!" :size="18" /> {{ beschrijf(route.wegwijzerInfo!.markering!) }}</span>
                  Leg vast wat je zelf ziet.
                </li>
                <li v-if="route.gecontroleerd" class="text-den-700">✓ Ter plekke gecontroleerd in OSM ({{ route.gecontroleerd }})</li>
                <li v-if="route.knooppuntenLijst.length">Langs de route staan {{ route.knooppuntenLijst.length }} knooppuntpaaltjes, die je als houvast kunt gebruiken.</li>
              </ul>
              <div v-if="route.standaard" class="rounded-lg bg-let-100 p-2.5 text-xs leading-relaxed text-let-700">
                <strong>Let op:</strong> dit is het vaste patroon voor de gekleurde routes van het Wandelnetwerk:
                een gekleurde pijl op een witte ronde sticker, meestal op de knooppuntpaaltjes.
                Het is in bulk ingevoerd<template v-if="route.osmcGeschiedenis?.huidigSinds"> ({{ route.osmcGeschiedenis.huidigSinds.slice(0, 7) }})</template>
                vanuit Wandelnet-gegevens en niet ter plekke gecontroleerd.
                <template v-if="eerder.length">
                  <br>Eerder stond in OSM:
                  <span v-for="(x, i) in eerder" :key="i" class="mt-1 flex items-center gap-1.5">
                    <MarkeringPlaatje :markering="x.m" :size="22" /> {{ beschrijf(x.m) }} <span class="opacity-70">(sinds {{ x.sinds.slice(0, 4) }})</span>
                  </span>
                </template>
              </div>
              <button v-if="!kiezerOpen" type="button" class="text-xs font-semibold text-den-600 underline" @click="openKiezer">
                {{ notitie.markering ? 'Waarneming aanpassen' : 'Zag je iets anders? Leg vast wat er op de paaltjes staat' }}
              </button>
            </div>
          </div>
          <div v-if="kiezerOpen" class="mt-4 border-t border-duin-100 pt-4">
            <MarkeringKiezer v-model="keuze" />
            <div class="mt-3 flex gap-2">
              <button type="button" class="knop knop-primair" @click="bewaarMarkering">Opslaan</button>
              <button type="button" class="knop" @click="kiezerOpen = false">Annuleren</button>
            </div>
          </div>
        </Kaartje>

        <!-- toegang & hond -->
        <div class="grid gap-4 sm:grid-cols-2">
          <Kaartje titel="Toegang" icoon="🎫">
            <p class="font-semibold" :class="effToegang === 'kaart' ? 'text-let-700' : effToegang === 'gratis' ? 'text-den-700' : 'text-veen-600'">{{ TOEGANG_LABEL[effToegang] }}</p>
            <ul class="mt-1.5 space-y-1.5 text-xs text-veen-600">
              <li v-for="g in gebiedenVanRoute" :key="g.id">
                <strong>{{ g.naam }}</strong> <template v-if="!route.zonderLijn">({{ aandeel(g.id) }}% van de route)</template><template v-else>(bij de start)</template>: {{ g.toegang.tekst }}
                <a :href="g.kaartUrl ?? g.bron" target="_blank" rel="noopener" class="text-den-600 underline">{{ g.toegang.status === 'kaart' ? 'kaart kopen' : 'info' }}</a>
              </li>
              <li v-if="!gebiedenVanRoute.length">Geen gebied met eigen toegangsregels gevonden. De meeste routes in NH zijn vrij toegankelijk.</li>
            </ul>
            <KeuzeOverride :waarde="notitie.toegang" :opties="TOEGANG_LABEL" @zet="(v) => zetNotitie(id, (n) => (v ? (n.toegang = v as Toegang) : delete n.toegang))" />
          </Kaartje>
          <Kaartje titel="Hond" icoon="🐕">
            <p class="font-semibold" :class="effHond === 'nee' ? 'text-nee-700' : ['ja', 'aangelijnd'].includes(effHond) ? 'text-den-700' : 'text-veen-600'">{{ HOND_LABEL[effHond] }}</p>
            <ul class="mt-1.5 space-y-1.5 text-xs text-veen-600">
              <li v-for="g in gebiedenVanRoute" :key="g.id">
                <strong>{{ g.naam }}:</strong> {{ g.hond.tekst }}
                <span v-if="g.zekerheid !== 'bron'" class="italic">({{ g.zekerheid === 'indicatie' ? 'indicatie, controleer de borden' : 'niet bekend' }})</span>
                <a :href="g.bron" target="_blank" rel="noopener" class="text-den-600 underline">bron</a>
              </li>
              <li v-if="route.tags.dog">OSM: dog={{ route.tags.dog }}</li>
              <li v-if="hondErvaring">Jij, {{ datumNL(hondErvaring.datum) }}: {{ { mee: 'hond mocht mee', aangelijnd: 'aangelijnd', 'mocht-niet': 'hond mocht niet' }[hondErvaring.hond!] }}</li>
              <li v-if="!gebiedenVanRoute.length && !route.tags.dog && !hondErvaring">Geen regels bekend. Buiten natuurgebieden is aangelijnd meestal prima.</li>
            </ul>
            <KeuzeOverride :waarde="notitie.hond" :opties="HOND_LABEL" @zet="(v) => zetNotitie(id, (n) => (v ? (n.hond = v as Hond) : delete n.hond))" />
          </Kaartje>
        </div>

        <!-- ondergrond, modder, drukte -->
        <Kaartje titel="Ondergrond, modder en drukte" icoon="🥾">
          <template v-if="Object.keys(route.ondergrond).length">
            <OndergrondBalk :ondergrond="route.ondergrond" />
            <p class="mt-2 text-sm">
              <strong :class="route.modder === 'hoog' ? 'text-modder-600' : 'text-veen-800'">{{ route.modder ? MODDER_LABEL[route.modder] : 'Modderkans onbekend' }}</strong>
              <span class="text-xs text-veen-600"> · geschat uit de ondergrond in OSM (grond en gras worden modderig, zand en schelpen niet)</span>
            </p>
          </template>
          <p v-else class="text-sm text-veen-600">{{ route.zonderLijn ? 'Zonder lijn in OSM is de ondergrond niet bekend.' : 'Geen ondergrondgegevens voor eigen routes.' }}</p>
          <div class="mt-3 grid grid-cols-2 gap-3 border-t border-duin-100 pt-3 text-sm">
            <div>
              <div class="text-xs font-semibold text-veen-400">Modder volgens jou</div>
              <div v-if="laatste('modder')">{{ NIVEAU.modder[laatste('modder')!.modder!] }} <span class="text-xs text-veen-600">({{ maand(laatste('modder')!.datum) }})</span></div>
              <div v-else class="text-veen-600">nog niets vastgelegd</div>
            </div>
            <div>
              <div class="text-xs font-semibold text-veen-400">Drukte volgens jou</div>
              <div v-if="laatste('drukte')">{{ NIVEAU.drukte[laatste('drukte')!.drukte!] }} <span class="text-xs text-veen-600">({{ maand(laatste('drukte')!.datum) }})</span></div>
              <div v-else class="text-veen-600">nog niets vastgelegd</div>
            </div>
          </div>
        </Kaartje>

        <!-- horeca -->
        <Kaartje titel="Horeca onderweg" icoon="☕">
          <template v-if="route.soort === 'eigen' && !route.poisLive" #actie>
            <button type="button" class="text-xs font-semibold text-den-600 underline" :disabled="poiLaden" @click="haalPois">{{ poiLaden ? 'ophalen…' : 'ophalen uit OSM' }}</button>
          </template>
          <ul v-if="route.horecaLijst.length" class="divide-y divide-duin-100 text-sm">
            <li v-for="p in route.horecaLijst.slice(0, toonAlleHoreca ? 20 : 6)" :key="p.osm" class="flex items-baseline gap-2 py-1.5">
              <button type="button" class="truncate text-left font-semibold hover:underline" @click="kaart?.toon(p.lat, p.lon)">{{ p.naam ?? p.soort }}</button>
              <span class="shrink-0 text-xs text-veen-600">{{ p.soort }}</span>
              <span v-if="p.hond === 'yes'" class="shrink-0 text-xs" title="Honden welkom (OSM)">🐕</span>
              <span class="ml-auto shrink-0 text-xs text-veen-600">
                <template v-if="route.zonderLijn">{{ p.afstand < 50 ? 'bij de start' : `${km(p.afstand)} van de start` }}</template>
                <template v-else><template v-if="p.pos != null && !route.rondje">bij km {{ kmGetal(p.pos * route.km) }} · </template>{{ p.afstand < 30 ? 'aan de route' : `${km(p.afstand)} ernaast` }}</template>
              </span>
            </li>
          </ul>
          <p v-else class="text-sm text-veen-600">{{ route.soort === 'eigen' && !route.poisLive ? 'Nog niet opgehaald.' : route.zonderLijn ? 'Geen horeca binnen 600 m van de start in OSM. Neem zelf koffie mee.' : 'Geen horeca binnen 250 m van de route in OSM. Neem zelf koffie mee.' }}</p>
          <button v-if="route.horecaLijst.length > 6" type="button" class="mt-1 text-xs font-semibold text-den-600 underline" @click="toonAlleHoreca = !toonAlleHoreca">{{ toonAlleHoreca ? 'minder' : `alle ${route.horecaLijst.length}` }}</button>
          <NotitieVeld :waarde="notitie.praktisch?.horeca" placeholder="Eigen tip, bijv. ‘pannenkoeken bij de molen, ma dicht’" @zet="(v) => zetPraktisch('horeca', v)" />
        </Kaartje>

        <!-- bereikbaarheid -->
        <div class="grid gap-4 sm:grid-cols-2">
          <Kaartje titel="Met het OV" icoon="🚆">
            <ul class="space-y-1 text-sm">
              <li v-for="s in route.stationsLijst" :key="s.naam ?? s.osm" class="flex justify-between gap-2">
                <span>Station <strong>{{ s.naam }}</strong></span><span class="text-xs text-veen-600">{{ km(s.afstand) }}</span>
              </li>
              <li v-if="!route.stationsLijst.length" class="text-veen-600">Geen treinstation binnen 5 km.</li>
            </ul>
            <div v-if="route.haltesLijst.length" class="mt-2 border-t border-duin-100 pt-2">
              <div class="text-xs font-semibold text-veen-400">Haltes bij de {{ route.zonderLijn ? 'start' : 'route' }}</div>
              <ul class="text-sm">
                <li v-for="h in route.haltesLijst.slice(0, 4)" :key="h.osm" class="flex justify-between gap-2">
                  <button type="button" class="truncate text-left hover:underline" @click="kaart?.toon(h.lat, h.lon)">{{ h.naam ?? 'halte' }} <span class="text-xs text-veen-600">({{ h.soort }})</span></button>
                  <span class="shrink-0 text-xs text-veen-600">{{ km(h.afstand) }}</span>
                </li>
              </ul>
            </div>
            <div v-if="route.veerLijst.length" class="mt-2 text-sm">⛴ {{ route.veerLijst.map((v) => v.naam).join(', ') }}</div>
            <a :href="ovLink" target="_blank" rel="noopener" class="mt-2 inline-block text-xs font-semibold text-den-600 underline">Plan je reis met het OV naar het begin</a>
            <NotitieVeld :waarde="notitie.praktisch?.ov" placeholder="Eigen tip, bijv. ‘bus 80, uitstappen Bleek en Berg’" @zet="(v) => zetPraktisch('ov', v)" />
          </Kaartje>
          <Kaartje titel="Parkeren" icoon="🅿️">
            <ul v-if="route.parkerenLijst.length" class="space-y-1 text-sm">
              <li v-for="p in route.parkerenLijst.slice(0, 5)" :key="p.osm" class="flex justify-between gap-2">
                <button type="button" class="truncate text-left hover:underline" @click="kaart?.toon(p.lat, p.lon)">{{ p.naam ?? 'Parkeerplaats' }}</button>
                <span class="shrink-0 text-xs" :class="p.fee === 'yes' ? 'text-let-700' : p.fee === 'no' ? 'text-den-700' : 'text-veen-600'">
                  {{ [p.fee === 'yes' ? 'betaald' : p.fee === 'no' ? 'gratis' : '', p.plekken ? `${p.plekken} plekken` : '', km(p.afstand)].filter(Boolean).join(' · ') }}
                </span>
              </li>
            </ul>
            <p v-else class="text-sm text-veen-600">{{ route.soort === 'eigen' && !route.poisLive ? 'Nog niet opgehaald (zie horeca).' : route.zonderLijn ? 'Geen parkeerplaats binnen 500 m van de start in OSM.' : 'Geen parkeerplaats binnen 350 m in OSM.' }}</p>
            <p v-if="route.toilettenLijst.length" class="mt-2 border-t border-duin-100 pt-2 text-sm">🚻 {{ route.toilettenLijst.length }} toilet{{ route.toilettenLijst.length > 1 ? 'ten' : '' }} bij de route (laag ‘Toilet’ op de kaart)</p>
            <NotitieVeld :waarde="notitie.praktisch?.parkeren" placeholder="Eigen tip, bijv. ‘vol na 10 uur, €2 per uur’" @zet="(v) => zetPraktisch('parkeren', v)" />
          </Kaartje>
        </div>

        <!-- knooppunten -->
        <Kaartje v-if="route.knooppuntenLijst.length" titel="Knooppunten langs de route" icoon="🔢">
          <p class="mb-2 text-xs text-veen-600">In de volgorde van de route in OSM. Handig om te checken of je nog goed zit, of om af te snijden.</p>
          <div class="flex flex-wrap items-center gap-1">
            <template v-for="(k, i) in route.knooppuntenLijst" :key="k.osm + i">
              <span v-if="i" class="text-veen-400">→</span>
              <button type="button" class="kn-label !inline-block hover:bg-duin-100" @click="kaart?.toon(k.lat, k.lon)">{{ k.nr }}</button>
            </template>
          </div>
        </Kaartje>

        <!-- links -->
        <Kaartje titel="Meer informatie" icoon="🔗">
          <ul class="space-y-1.5 text-sm">
            <li v-if="website"><a :href="website" target="_blank" rel="noopener noreferrer" class="font-semibold text-den-600 underline">Website van de route</a> <span class="text-xs text-veen-600">({{ hostVan(website) }})</span></li>
            <li v-if="route.wegwijzerInfo"><a :href="route.wegwijzerInfo.url" target="_blank" rel="noopener" class="font-semibold text-den-600 underline">Natuurwegwijzer.nl</a> <span class="text-xs text-veen-600">(beschrijving, foto’s, reacties)</span></li>
            <li><a :href="googleLink" target="_blank" rel="noopener" class="text-den-600 underline">Reviews en foto’s zoeken op Google Maps</a></li>
            <template v-if="route.soort !== 'eigen' && !route.zonderLijn">
              <li><a :href="`https://hiking.waymarkedtrails.org/#route?id=${route.id}`" target="_blank" rel="noopener" class="text-den-600 underline">Waymarked Trails</a> <span class="text-xs text-veen-600">(hoogteprofiel, markering)</span></li>
              <li><a :href="`https://www.openstreetmap.org/relation/${route.id}`" target="_blank" rel="noopener" class="text-den-600 underline">OpenStreetMap-relatie {{ route.id }}</a> <span class="text-xs text-veen-600">(hier kun je fouten verbeteren)</span></li>
            </template>
            <li v-if="route.tags.description || route.tags.note" class="text-xs text-veen-600">OSM-notitie: {{ route.tags.description || route.tags.note }}</li>
          </ul>
          <p v-if="route.osmTijd" class="mt-2 text-[11px] text-veen-400">OSM-gegevens van {{ datumNL(route.osmTijd) }} · © OpenStreetMap-bijdragers (ODbL)</p>
          <button v-if="route.soort === 'eigen'" type="button" class="mt-3 text-xs font-semibold text-nee-700 underline" @click="verwijderEigen">Deze eigen route verwijderen</button>
        </Kaartje>
      </div>

      <!-- kaart -->
      <div class="order-1 lg:order-2">
        <div class="h-[55vh] overflow-hidden rounded-xl border border-duin-200 lg:sticky lg:top-[68px] lg:h-[calc(100dvh-100px)]">
          <RouteKaart ref="kaart" :route="route" />
        </div>
      </div>
    </div>

    <!-- mijn ervaringen -->
    <section class="mt-8 grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <Kaartje titel="Ervaring toevoegen" icoon="✍️">
        <ErvaringForm :route-id="id" />
      </Kaartje>
      <div class="space-y-4">
        <Kaartje titel="Mijn tags" icoon="#">
          <div class="flex flex-wrap items-center gap-1.5">
            <span v-for="t in notitie.tags" :key="t" class="inline-flex items-center gap-1 rounded-full bg-heide-100 px-2.5 py-1 text-xs font-semibold text-heide-600">
              # {{ t }} <button type="button" class="opacity-60 hover:opacity-100" :aria-label="`tag ${t} verwijderen`" @click="zetNotitie(id, (n) => (n.tags = n.tags.filter((x) => x !== t)))">×</button>
            </span>
            <form class="inline-flex" @submit.prevent="voegTagToe">
              <input v-model="nieuweTag" list="tag-suggesties" placeholder="tag toevoegen" class="w-32 rounded-full border border-duin-300 px-3 py-1 text-xs">
              <datalist id="tag-suggesties"><option v-for="t in suggesties" :key="t" :value="t" /></datalist>
            </form>
          </div>
          <p class="mt-2 text-xs text-veen-600">Bijvoorbeeld: kindvriendelijk, uitzicht, herfst, schaduw, met-oma, rolstoel.</p>
        </Kaartje>
        <Kaartje :titel="`Mijn ervaringen (${ervaringen.length})`" icoon="📓">
          <p v-if="!ervaringen.length" class="text-sm text-veen-600">Nog niet gelopen, of nog niets opgeschreven.</p>
          <ul class="divide-y divide-duin-100">
            <li v-for="e in ervaringen" :key="e.id" class="py-3 text-sm">
              <div class="flex flex-wrap items-center gap-2">
                <strong>{{ datumNL(e.datum) }}</strong>
                <span v-if="e.cijfer" class="text-let-700">{{ '★'.repeat(e.cijfer) }}<span class="text-duin-300">{{ '★'.repeat(5 - e.cijfer) }}</span></span>
                <Badge v-if="e.modder != null" toon="neutraal">modder: {{ NIVEAU.modder[e.modder] }}</Badge>
                <Badge v-if="e.drukte != null" toon="neutraal">drukte: {{ NIVEAU.drukte[e.drukte] }}</Badge>
                <Badge v-if="e.markeringKlopt" :toon="e.markeringKlopt === 'ja' ? 'goed' : e.markeringKlopt === 'nee' ? 'nee' : 'let'">markering {{ { ja: 'klopte', deels: 'soms zoeken', nee: 'klopte niet' }[e.markeringKlopt] }}</Badge>
                <button type="button" class="ml-auto text-xs text-veen-400 hover:text-nee-700" @click="verwijder(e.id)">verwijderen</button>
              </div>
              <p v-if="e.tekst" class="mt-1 whitespace-pre-line text-veen-800">{{ e.tekst }}</p>
            </li>
          </ul>
        </Kaartje>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { beschrijf, parseOsmc, eigenMarkering, VORMEN, type Markering } from '#shared/markering'
import { afstand, vereenvoudig } from '#shared/geo'
import type { RouteDetail, Gebied, Toegang, Hond, EigenMarkeringKeuze, Ervaring } from '~/utils/types'

const id = useRoute().params.id as string
const { data, notitie: notitieVan, zetNotitie, ervaringenVan, verwijderErvaring, alleTags } = useMijnData()

const route = ref<RouteDetail | null>(null)
const gebieden = ref<Gebied[]>([])
const laden = ref(true)
const kaart = ref<{ toon: (lat: number, lon: number) => void } | null>(null)

async function laad() {
  const [r, g] = await Promise.all([laadDetail(id), laadGebieden()])
  route.value = r
  gebieden.value = g
  laden.value = false
  if (r) useHead({ title: `${r.naam} · Wandelroutes NH` })
}
onMounted(laad)

const notitie = computed(() => notitieVan(id))
const ervaringen = computed(() => { void data.value.ervaringen.length; return ervaringenVan(id) })

const gebiedenVanRoute = computed(() => gebieden.value.filter((g) => route.value?.gebieden.includes(g.id)))
const aandeel = (gid: string) => route.value?.gebiedenDetail.find((g) => g.id === gid)?.aandeel ?? 0

const effectieveMarkering = computed<Markering>(() => {
  const n = notitie.value.markering
  return n ? eigenMarkering(n.kleur, n.vorm, n.achtergrond) : route.value!.markering
})
// Natuurwegwijzer zegt iets anders dan het osmc:symbol dat we tonen.
const wegwijzerAnders = computed(() => {
  const r = route.value!
  const w = r.wegwijzerInfo?.markering
  if (!w || r.markering.bron === 'wegwijzer') return false
  const a = r.markering.voorgrond[0], b = w.voorgrond[0]
  return a?.vorm !== b?.vorm || (a?.kleur ?? r.markering.lijnkleur) !== (b?.kleur ?? w.lijnkleur)
})

// GPX bij een route zonder lijn
const lijnFout = ref('')
async function leesLijn(f?: File | null) {
  if (!f) return
  lijnFout.value = ''
  try {
    const segs = leesGpx(await f.text()).segmenten.map((s) => vereenvoudig(s, 3))
    if (!segs.length) throw new Error('Geen track of route gevonden in dit bestand.')
    const start = route.value!.start
    const d = Math.min(...segs.flat().map((p) => afstand(p, start)))
    if (d > 2000 && !confirm(`Deze lijn komt niet dichter dan ${km(d)} bij het startpunt. Toch gebruiken?`)) return
    zetNotitie(id, (n) => { n.lijn = segs; n.lijnBestand = f.name })
    route.value = await laadDetail(id)
  } catch (e) {
    lijnFout.value = e instanceof Error ? e.message : String(e)
  }
}
async function wisLijn() {
  zetNotitie(id, (n) => { delete n.lijn; delete n.lijnBestand })
  route.value = await laadDetail(id)
}

// "Schoorlse Duinen (natuurgebied), Bergerbos (bos)"; de soort weglaten als de naam hem al zegt
const omgevingTekst = computed(() => (route.value?.omgeving ?? [])
  .filter((o) => !gebiedenVanRoute.value.some((g) => g.naam === o.naam))
  .map((o) => (o.naam.toLowerCase().includes(o.soort.replace(/en$/, '')) ? o.naam : `${o.naam} (${o.soort})`))
  .join(', '))

const effToegang = computed<Toegang>(() => notitie.value.toegang ?? route.value!.toegang)
const effHond = computed<Hond>(() => notitie.value.hond ?? route.value!.hond)

// Alleen eerdere waarden die echt iets anders zeggen (geen typfouten of alleen vlak↔rond).
const eerder = computed(() => {
  const huidig = route.value?.markering
  return (route.value?.osmcGeschiedenis?.eerder ?? [])
    .map((x) => ({ ...x, m: parseOsmc(x.osmc) }))
    .filter(({ m }) => {
      const fg = m.voorgrond[0]
      if (fg && (!fg.kleur || !VORMEN[fg.vorm])) return false
      const h = huidig?.voorgrond[0]
      return !!m.tekst || fg?.vorm !== h?.vorm || fg?.kleur !== h?.kleur || (m.achtergrond?.kleur ?? null) !== 'white'
    })
})

// markering corrigeren
const kiezerOpen = ref(false)
const keuze = ref<EigenMarkeringKeuze>({ kleur: 'red', vorm: 'arrow', achtergrond: 'white' })
function openKiezer() {
  const m = effectieveMarkering.value
  const fg = m.voorgrond[0]
  keuze.value = notitie.value.markering ?? {
    kleur: fg?.kleur ?? m.lijnkleur ?? 'red',
    vorm: fg?.vorm && VORMEN[fg.vorm] ? fg.vorm : m.bron === 'osmc' && !fg ? 'vlak' : 'arrow',
    achtergrond: m.achtergrond?.kleur ?? 'white',
  }
  kiezerOpen.value = true
}
function bewaarMarkering() {
  zetNotitie(id, (n) => (n.markering = { ...keuze.value }))
  kiezerOpen.value = false
}

const laatste = (veld: 'modder' | 'drukte'): Ervaring | undefined => ervaringen.value.find((e) => e[veld] != null)
const hondErvaring = computed(() => ervaringen.value.find((e) => e.hond))
const maand = (d: string) => new Date(d).toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })

function zetPraktisch(veld: 'parkeren' | 'ov' | 'horeca', v: string) {
  zetNotitie(id, (n) => { n.praktisch = { ...n.praktisch, [veld]: v || undefined } })
}

const nieuweTag = ref('')
const suggesties = computed(() => alleTags().filter((t) => !notitie.value.tags.includes(t)))
function voegTagToe() {
  const t = nieuweTag.value.trim().toLowerCase().replace(/^#/, '')
  if (t && !notitie.value.tags.includes(t)) zetNotitie(id, (n) => n.tags.push(t))
  nieuweTag.value = ''
}

const toonAlleHoreca = ref(false)
const poiLaden = ref(false)
async function haalPois() {
  const r = data.value.eigenRoutes.find((x) => x.id === id)
  if (!r) return
  poiLaden.value = true
  try {
    r.pois = await haalPoisRondom(r.segmenten)
    route.value = await eigenDetail(r)
  } catch (e) {
    alert(String(e))
  } finally {
    poiLaden.value = false
  }
}

function gpx() {
  const r = route.value!
  const xml = maakGpx(r.naam, r.segmenten, `${beschrijf(effectieveMarkering.value)} ${kmGetal(r.km)} km.`, r.tags.website ?? '')
  downloadTekst(`${bestandsnaam(r.naam)}.gpx`, xml)
}

function verwijder(eid: string) {
  if (confirm('Deze ervaring verwijderen?')) verwijderErvaring(eid)
}

function verwijderEigen() {
  if (!confirm('Deze eigen route en je notities erbij verwijderen?')) return
  data.value.eigenRoutes = data.value.eigenRoutes.filter((r) => r.id !== id)
  delete data.value.notities[id]
  navigateTo('/')
}

const googleLink = computed(() => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${route.value!.naam} wandelroute`)}`)
const ovLink = computed(() => `https://www.google.com/maps/dir/?api=1&destination=${route.value!.start[0]},${route.value!.start[1]}&travelmode=transit`)
const website = computed(() => veiligeUrl(route.value?.tags.website))
const hostVan = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }
</script>

<style scoped>
@reference "../../assets/css/main.css";
.knop { @apply rounded-lg border border-duin-300 bg-white px-3 py-1.5 text-sm font-semibold text-den-800 hover:border-den-500; }
.knop-aan { @apply border-let-700 bg-let-100 text-let-700; }
.knop-primair { @apply border-den-700 bg-den-700 text-white hover:bg-den-800; }
</style>
