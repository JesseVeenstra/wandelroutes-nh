# Wandelroutes Noord-Holland

Persoonlijke webapp met wandelroutes in Noord-Holland. Per route staat alles bij elkaar: de lijn op de kaart en een GPX-download, de markering als getekend paaltje (kleur én vorm), en de praktische dingen: toegangskaart, hond, modder, drukte, horeca, parkeren, OV en knooppunten. Daarbij houd je je eigen ervaringen en tags bij.

Nuxt 4 (SPA), Leaflet en Tailwind 4. Geen backend: de routedata staat als statische JSON in `public/data`, je eigen gegevens staan in `localStorage`. Daardoor kan dezelfde build later in Capacitor.

## Starten

```bash
npm install
npm run dev          # http://localhost:3000
```

De routedata zit in de repo, dus de app werkt direct.

## Online

Elke push naar `main` bouwt de site en zet hem op GitHub Pages: https://jesseveenstra.github.io/wandelroutes-nh/ (workflow `.github/workflows/pages.yml`, gratis, geen extra accounts). Lokaal testen met hetzelfde subpad: `npm run generate:pages`.

Veiligheid: er is geen backend en er zijn geen sleutels. Je eigen gegevens blijven in je browser. Tekst uit OSM wordt ge-escaped voordat hij in kaartpopups komt, links uit OSM moeten http(s) zijn, en de productiebuild heeft een Content-Security-Policy. Die laat de pagina alleen met eigen bestanden, de kaarttegels en Overpass praten.

## Data verversen

```bash
npm run data                       # Overpass ophalen (data/raw, niet in git) + public/data bouwen
node scripts/fetch-history.mjs     # OSM-geschiedenis van osmc:symbol voor nieuwe routes (data/osmc-geschiedenis.json)
node scripts/fetch-natuurwegwijzer.mjs  # alle wandelroutes van natuurwegwijzer.nl (data/natuurwegwijzer.json)
npm run data:build                 # alleen opnieuw bouwen vanuit data/raw
```

- `scripts/fetch-osm.mjs`: Overpass-queries voor routes met wegen en ondergrond, POI's, knooppunten, gemeenten, plaatsen, benoemde natuurgebieden/bossen/parken (de omgeving) en gebiedsgrenzen.
- `scripts/build-data.mjs`: rijgt de wegen aaneen tot lijnen en koppelt per route horeca, toiletten, parkeren, haltes, stations, knooppunten en gebieden. Schat de modderkans uit `surface` en schrijft `public/data/*`.
- `data/gebieden.json`: toegangs- en hondenregels per natuurgebied, met bron. Met de hand bijgehouden.
- `data/natuurwegwijzer.json`: alleen feiten (naam, km, beheerder, startpunt, parkeren, markeringszin, kenschets van één regel, startcoördinaat), voor de 173 wandelroutes (fiets- en kanoroutes niet). Build-data koppelt ze op naam en lengte (±50%) aan één OSM-route: binnen 8 km bij dezelfde naam, binnen 3 km als de naam maar deels gelijk is. Lukt dat, dan geldt de natuurwegwijzer-markering als OSM alleen een kleur of het bulkpatroon heeft. Lukt het niet, dan komt de route erbij als `nww-<id>` met alleen een startpunt (`zonderLijn`). Je kunt er zelf een GPX bij zetten; die staat in localStorage.

## Waar staat wat

| Pad | Inhoud |
| --- | --- |
| `shared/markering.ts` | osmc:symbol ontleden en omzetten naar een Nederlandse zin; herkent het bulkpatroon |
| `shared/regios.ts` | indeling van de 44 gemeenten in regio's voor het regiofilter |
| `shared/geo.ts` | afstand, vereenvoudigen, bemonsteren, punt-in-polygoon (gedeeld door script en app) |
| `app/components/Paaltje.vue`, `MarkeringSymbool.vue` | het getekende paaltje en het markeringsplaatje |
| `app/pages/index.vue` | lijst, filters en overzichtskaart |
| `app/pages/route/[id].vue` | routepagina |
| `app/pages/toevoegen.vue` | eigen route uit een GPX, met markering kiezen |
| `app/composables/useMijnData.ts` | ervaringen, tags, correcties en eigen routes (localStorage, met export en import) |

## Hoe compleet is osmc:symbol? (stand 27 december 2026)

- **776 wandelroutes** met minstens één stuk in Noord-Holland: 629 lokaal, 48 streekpadtrajecten, 87 LAW-etappes, 8 NS-wandelingen. Haal ook `route=foot` op: 75 routes zijn zo getagd, onder andere rond Bergen en Egmond (De Vlakken, Het Koepeltje, Heidepad, Geel, Blauw, Duintoppentocht Schoorl).
- **92% heeft een osmc:symbol**, maar 555 daarvan (72% van alle routes) hebben exact hetzelfde patroon `kleur:white_round:kleur_arrow`. De OSM-geschiedenis laat zien dat dit in 2024–2025 per gemeente in bulk is ingevoerd, als "WNW … gekleurde routes inleggen" met bron Wandelnet. Het past bij de gekleurde routes van Wandelnetwerk Noord-Holland (gekleurde pijl op de knooppuntpaaltjes), maar is niet ter plekke gecontroleerd. Bij 68 routes stond eerder iets anders. Een paar waren echt specifieker, zoals een rode pijlpunt met "HH" of een blauwe balk op een bruin paaltje. De routepagina toont dan "eerder in OSM".
- **Specifiek en betrouwbaar**: LAW (wit-rood) en streekpaden (geel-rood). 76 routes hebben een `survey:date`, vooral LAW.
- **Echte balken, stippen of driehoeken** komen bijna niet voor (stip 19×, balk 2×, driehoek 0×).
- **Natuurwegwijzer.nl**: van de 173 wandelroutes staan er 28 in OSM; 140 komen erbij met alleen een startpunt (76 daarvan met een markering), 5 hebben geen startpunt en ontbreken. Rond de duinen: van de 31 PWN-routes rond Bergen, Egmond, Bakkum en Castricum op natuurwegwijzer.nl staan er 5 in OSM (De Vlakken, Heidepad, Het Koepeltje, Duindoornroute, Monnikenpad), en die hadden alleen een kleur. Volgens natuurwegwijzer zijn het bijna allemaal paaltjes met een gekleurde driehoek. De andere 26 (o.a. De Meertjes, Russengatpad, 't Woud, De Krim) staan nu als route zonder lijn in de app.
- **Gaten**: de paaltjesroutes van Staatsbosbeheer in de Schoorlse Duinen ontbreken (alleen het Boswachterspad staat erin; Staatsbosbeheer biedt de routes alleen als pdf aan). Ook het Amsterdamse Bos heeft bijna niets. Daarvoor is "Route toevoegen" (GPX + markering kiezen).
- **Knooppunten**: 2905 wandelknooppunten (`rwn_ref`) staan goed in OSM en worden per route als reeks getoond.

## Bronnen en licenties

- Routes, ondergrond en POI's: © OpenStreetMap-bijdragers, ODbL. Kaarttegels: OpenStreetMap, OpenTopoMap en Waymarked Trails (overlay).
- Wandelnet heeft geen open API. De LAW-, streekpad- en NS-routes komen via OSM, met een link naar Wandelnet in de website-tag.
- Natuurwegwijzer.nl: geen open licentie. Daarom alleen korte feiten (naam, lengte, startpunt, markering) en altijd een link naar de bronpagina; geen beschrijvingen, foto's of reacties.
- Komoot en Google: er wordt niets opgeslagen. De routepagina linkt naar Google Maps voor reviews en foto's.
- Live POI's voor eigen routes worden in de browser bij Overpass opgehaald.

## Volgende stappen

- PWA/offline of Capacitor, zodat je ervaringen onderweg kunt invullen.
- Synchronisatie tussen apparaten (bijv. Firestore); nu export en import via "Mijn wandelingen".
- Eigen correcties terugzetten in OpenStreetMap.
