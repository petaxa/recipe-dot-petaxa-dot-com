<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  modelValue: string;
  backDisabled: boolean;
  backTitle: string;
  weightPanelOpen: boolean;
}>();

const emit = defineEmits<{
  (event: "update:modelValue", value: string): void;
  (event: "search"): void;
  (event: "back"): void;
  (event: "toggle-weight"): void;
}>();

const searchValue = computed({
  get: () => props.modelValue,
  set: (value: string) => emit("update:modelValue", value),
});
</script>

<template>
  <div class="panel toolbarPanel">
    <div class="searchWrap">
      <input
        v-model="searchValue"
        class="search"
        placeholder="レシピ検索（例: 親子丼、カルボナーラ）"
        @keydown.enter.prevent="emit('search')"
      />
      <button
        type="button"
        class="iconButton"
        :class="{ active: weightPanelOpen }"
        title="重み調整を開く/閉じる"
        @click="emit('toggle-weight')"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M4 5h9M15 5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-7 6h8M6 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm10 6h-9M14 17a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"
          />
        </svg>
      </button>
    </div>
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

.searchWrap {
  position: relative;
}

.search {
  width: 240px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.9);
  padding: 10px 42px 10px 12px;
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

.iconButton {
  position: absolute;
  top: 50%;
  right: 6px;
  transform: translateY(-50%);
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  padding: 0;
}

.iconButton svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: #444;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.6;
}

.iconButton.active {
  background: rgba(16, 16, 16, 0.08);
}

@media (max-width: 980px) {
  .search {
    width: 160px;
  }
}
</style>
