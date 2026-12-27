import tailwindcss from '@tailwindcss/vite'

// Op GitHub Pages draait de site onder /wandelroutes-nh/ (zet NUXT_APP_BASE_URL in de workflow).
const basis = process.env.NUXT_APP_BASE_URL || '/'

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tile.openstreetmap.org https://*.tile.opentopomap.org https://tile.waymarkedtrails.org",
  "connect-src 'self' https://overpass-api.de",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  // SPA: de data staat als statische JSON in public/data, eigen gegevens in de browser.
  // Zo kan dezelfde build later in Capacitor.
  ssr: false,
  devtools: { enabled: false },
  css: ['~/assets/css/main.css', 'leaflet/dist/leaflet.css'],
  vite: { plugins: [tailwindcss()] },
  app: {
    head: {
      htmlAttrs: { lang: 'nl' },
      title: 'Wandelroutes Noord-Holland',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#24503d' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: `${basis}favicon.svg` }],
    },
  },
  $production: {
    app: {
      head: {
        // Extra slot op de deur: de pagina mag alleen met eigen bestanden, de kaarttegels en Overpass praten.
        // 'unsafe-inline' voor scripts is nodig voor Nuxts eigen inline config-script.
        meta: [{ 'http-equiv': 'Content-Security-Policy', content: CSP }],
      },
    },
  },
})
