<template>
  <button type="button" class="rounded-full border px-2.5 py-1 text-xs font-semibold transition"
    :class="aan ? 'border-den-700 bg-den-700 text-white' : 'border-duin-300 bg-white text-veen-800 hover:border-den-500'">
    <slot />
  </button>
</template>

<script setup lang="ts">
defineProps<{ aan?: boolean }>()
</script>
