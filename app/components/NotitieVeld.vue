<!-- Eigen tip bij een blok; opslaan bij verlaten van het veld. -->
<template>
  <div class="mt-2.5">
    <p v-if="!bewerk && waarde" class="rounded-lg bg-heide-100 px-2.5 py-1.5 text-xs text-heide-600">
      <strong>Jouw tip:</strong> {{ waarde }}
      <button type="button" class="ml-1 underline" @click="start">aanpassen</button>
    </p>
    <button v-else-if="!bewerk" type="button" class="text-xs text-veen-400 hover:text-den-600" @click="start">+ eigen tip</button>
    <input v-else ref="veld" v-model="tekst" :placeholder="placeholder"
      class="w-full rounded-lg border border-duin-300 px-2.5 py-1.5 text-xs" @blur="klaar" @keydown.enter="klaar" @keydown.esc="bewerk = false">
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ waarde?: string; placeholder?: string }>()
const emit = defineEmits<{ zet: [string] }>()
const bewerk = ref(false)
const tekst = ref('')
const veld = ref<HTMLInputElement>()
function start() {
  tekst.value = props.waarde ?? ''
  bewerk.value = true
  nextTick(() => veld.value?.focus())
}
function klaar() {
  if (!bewerk.value) return
  bewerk.value = false
  emit('zet', tekst.value.trim())
}
</script>
