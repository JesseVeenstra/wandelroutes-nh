<!-- Klein uitklapmenu om de afgeleide waarde te overschrijven met wat je zelf weet. -->
<template>
  <div class="mt-2">
    <label class="text-[11px] text-veen-400">
      Zelf weten?
      <select :value="waarde ?? ''" class="ml-1 rounded border border-duin-200 bg-white px-1 py-0.5 text-[11px] text-veen-800"
        @change="emit('zet', ($event.target as HTMLSelectElement).value || null)">
        <option value="">automatisch</option>
        <option v-for="(label, k) in opties" :key="k" :value="k">{{ label }}</option>
      </select>
    </label>
  </div>
</template>

<script setup lang="ts">
defineProps<{ waarde?: string; opties: Record<string, string> }>()
const emit = defineEmits<{ zet: [string | null] }>()
</script>
