<script setup lang="ts">
defineProps<{
  text: string;
  visible: boolean;
}>();
</script>

<template>
  <div class="toast" :class="{ visible }">{{ text }}</div>
</template>

<style scoped>
.toast {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  border-radius: 999px;
  background: rgba(20, 20, 20, 0.82);
  padding: 10px 14px;
  color: #fff;
  font-size: 13px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.18s ease;
}

.toast.visible {
  opacity: 1;
}
</style>
