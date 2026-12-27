<!-- Witte kaart met kop, voor de blokken op de routepagina. -->
<template>
  <section class="rounded-xl border border-duin-200 bg-white p-4 shadow-[0_1px_0_rgba(58,42,28,.05)]">
    <header v-if="titel" class="mb-2.5 flex items-center gap-2">
      <span v-if="icoon" class="text-base leading-none" aria-hidden="true">{{ icoon }}</span>
      <h2 class="text-sm font-bold uppercase tracking-wide text-den-800">{{ titel }}</h2>
      <div class="ml-auto"><slot name="actie" /></div>
    </header>
    <slot />
  </section>
</template>

<script setup lang="ts">
defineProps<{ titel?: string; icoon?: string }>()
</script>
