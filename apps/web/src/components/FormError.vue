<script setup lang="ts">
defineProps<{ message?: string }>();
</script>

<template>
  <p v-if="message" role="alert" class="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-base leading-relaxed text-danger-ink">{{ message }}</p>
</template>
