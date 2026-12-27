<template>
  <div class="min-h-dvh flex flex-col">
    <header class="sticky top-0 z-[1000] bg-den-800 text-duin-50 shadow-sm">
      <div class="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2.5 sm:gap-4 sm:px-4">
        <NuxtLink to="/" class="flex shrink-0 items-center gap-2 font-serif text-base font-semibold tracking-tight sm:gap-2.5 sm:text-lg">
          <MarkeringPlaatje :markering="logo" :size="26" />
          <span class="whitespace-nowrap">Wandelroutes <span class="hidden text-den-200 sm:inline">Noord-Holland</span><span class="text-den-200 sm:hidden">NH</span></span>
        </NuxtLink>
        <nav class="ml-auto flex items-center gap-0.5 overflow-x-auto text-sm sm:gap-1">
          <NuxtLink v-for="l in links" :key="l.to" :to="l.to"
            class="whitespace-nowrap rounded-md px-2 py-1.5 text-den-100 hover:bg-den-700 hover:text-white sm:px-2.5"
            active-class="!bg-den-700 !text-white"><span class="sm:hidden">{{ l.kort }}</span><span class="hidden sm:inline">{{ l.label }}</span></NuxtLink>
        </nav>
      </div>
    </header>
    <main class="flex-1">
      <NuxtPage />
    </main>
  </div>
</template>

<script setup lang="ts">
import { eigenMarkering } from '#shared/markering'

const logo = eigenMarkering('red', 'arrow')
const links = [
  { to: '/', label: 'Routes', kort: 'Routes' },
  { to: '/mijn', label: 'Mijn wandelingen', kort: 'Mijn' },
  { to: '/toevoegen', label: '+ Route', kort: '+' },
  { to: '/dekking', label: 'Over de data', kort: 'Data' },
]
</script>
