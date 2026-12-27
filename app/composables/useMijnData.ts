// Jouw eigen gegevens: ervaringen, tags, correcties en eigen routes. Staat in localStorage
// van deze browser; exporteer af en toe een back-up via "Mijn wandelingen".
import type { MijnData, Ervaring, RouteNotitie, EigenRoute } from '~/utils/types'

const SLEUTEL = 'wandelroutes-nh:v1'
const leeg = (): MijnData => ({ versie: 1, ervaringen: [], notities: {}, eigenRoutes: [] })

let state: Ref<MijnData> | null = null

function laad(): MijnData {
  try {
    const raw = localStorage.getItem(SLEUTEL)
    if (raw) return { ...leeg(), ...JSON.parse(raw) }
  } catch (e) {
    console.error('Kon eigen gegevens niet lezen', e)
  }
  return leeg()
}

export const nieuwId = () => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)).slice(0, 8)

export function useMijnData() {
  if (!state) {
    state = ref(laad())
    // Losse scope: anders stopt de watcher zodra het eerste component dat dit aanriep verdwijnt.
    effectScope(true).run(() => {
      watch(state!, (v) => {
        try {
          localStorage.setItem(SLEUTEL, JSON.stringify(v))
        } catch (e) {
          alert('Opslaan in de browser is mislukt (opslag vol?). Exporteer je gegevens als back-up.')
          console.error(e)
        }
      }, { deep: true })
    })
    // Andere tab heeft iets veranderd
    window.addEventListener('storage', (e) => { if (e.key === SLEUTEL && state) state.value = laad() })
  }
  const data = state

  function notitie(routeId: string): RouteNotitie {
    return data.value.notities[routeId] ?? { tags: [] }
  }
  function zetNotitie(routeId: string, wijzig: (n: RouteNotitie) => void) {
    const n: RouteNotitie = structuredClone(toRaw(notitie(routeId)))
    wijzig(n)
    data.value.notities[routeId] = n
  }
  function ervaringenVan(routeId: string): Ervaring[] {
    return data.value.ervaringen.filter((e) => e.routeId === routeId).sort((a, b) => b.datum.localeCompare(a.datum))
  }
  function voegErvaringToe(e: Omit<Ervaring, 'id' | 'aangemaakt'>) {
    data.value.ervaringen.push({ ...e, id: nieuwId(), aangemaakt: new Date().toISOString() })
  }
  function verwijderErvaring(id: string) {
    data.value.ervaringen = data.value.ervaringen.filter((e) => e.id !== id)
  }
  function eigenRoute(id: string): EigenRoute | undefined {
    return data.value.eigenRoutes.find((r) => r.id === id)
  }
  function alleTags(): string[] {
    const s = new Set<string>()
    for (const n of Object.values(data.value.notities)) for (const t of n.tags) s.add(t)
    return [...s].sort((a, b) => a.localeCompare(b, 'nl'))
  }
  function exporteer() {
    const blob = new Blob([JSON.stringify(data.value, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `wandelroutes-nh-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  async function importeer(bestand: File, samenvoegen = true) {
    const inkomend = JSON.parse(await bestand.text()) as MijnData
    if (inkomend.versie !== 1) throw new Error('Onbekend bestandsformaat')
    if (!samenvoegen) { data.value = { ...leeg(), ...inkomend }; return }
    const ids = new Set(data.value.ervaringen.map((e) => e.id))
    data.value.ervaringen.push(...inkomend.ervaringen.filter((e) => !ids.has(e.id)))
    for (const [k, n] of Object.entries(inkomend.notities)) {
      const huidig = data.value.notities[k]
      data.value.notities[k] = huidig ? { ...n, ...huidig, tags: [...new Set([...huidig.tags, ...n.tags])] } : n
    }
    const rids = new Set(data.value.eigenRoutes.map((r) => r.id))
    data.value.eigenRoutes.push(...inkomend.eigenRoutes.filter((r) => !rids.has(r.id)))
  }

  return { data, notitie, zetNotitie, ervaringenVan, voegErvaringToe, verwijderErvaring, eigenRoute, alleTags, exporteer, importeer }
}
