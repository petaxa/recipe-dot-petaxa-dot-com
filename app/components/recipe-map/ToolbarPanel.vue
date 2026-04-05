<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  modelValue: string;
  backDisabled: boolean;
  backTitle: string;
}>();

const emit = defineEmits<{
  (event: "update:modelValue", value: string): void;
  (event: "search"): void;
  (event: "back"): void;
}>();

const searchValue = computed({
  get: () => props.modelValue,
  set: (value: string) => emit("update:modelValue", value),
});
</script>

<template>
  <div class="panel toolbarPanel">
    <input
      v-model="searchValue"
      class="search"
      placeholder="レシピ検索（例: 親子丼、カルボナーラ）"
      @keydown.enter.prevent="emit('search')"
    />
    <button type="button" @click="emit('search')">移動</button>
    <button type="button" :disabled="backDisabled" :title="backTitle" @click="emit('back')">
      戻る
    </button>
  </div>
</template>

<style scoped>
.toolbarPanel {
  top: 18px;
  right: 18px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
}

.search {
  width: 240px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.9);
  padding: 10px 12px;
  outline: none;
}

button {
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  background: #fff;
  padding: 10px 12px;
  color: var(--text);
  font: inherit;
  cursor: pointer;
}

button:hover {
  background: #fafafa;
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

@media (max-width: 980px) {
  .search {
    width: 160px;
  }
}
</style>
