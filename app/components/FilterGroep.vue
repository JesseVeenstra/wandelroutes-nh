<template>
  <div>
    <div class="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-veen-400">{{ label }}</div>
    <div class="flex flex-wrap items-center gap-1.5"><slot /></div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ label: string }>()
</script>
