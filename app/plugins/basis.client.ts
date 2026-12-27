// Onthoud het basispad (bijv. /wandelroutes-nh/ op GitHub Pages) voor fetch-aanroepen naar public/data.
export default defineNuxtPlugin(() => {
  zetBasis(useRuntimeConfig().app.baseURL)
})
