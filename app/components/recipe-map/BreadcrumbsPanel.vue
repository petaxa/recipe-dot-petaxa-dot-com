<script setup lang="ts">
defineProps<{
  value: string;
  hint: string;
}>();
</script>

<template>
  <div class="panel breadcrumbsPanel">
    <div class="label">Current Area</div>
    <div class="value">{{ value }}</div>
    <div class="hint">{{ hint }}</div>
  </div>
</template>

<style scoped>
.breadcrumbsPanel {
  top: 18px;
  left: 18px;
  min-width: 300px;
  padding: 14px 16px;
}

.label {
  color: var(--muted);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.value {
  margin-top: 6px;
  font-size: 18px;
  font-weight: 600;
}

.hint {
  margin-top: 6px;
  color: var(--muted);
  font-size: 12px;
}
</style>
