<script setup lang="ts">
import type { SimilarityWeightInputs, SimilarityWeights } from "~/types/recipe-map";

const props = defineProps<{
  inputs: SimilarityWeightInputs;
  normalized: SimilarityWeights;
}>();

const emit = defineEmits<{
  (event: "update", payload: { key: keyof SimilarityWeightInputs; value: number }): void;
  (event: "reset"): void;
  (event: "balanced"): void;
}>();

const FIELDS: Array<{ key: keyof SimilarityWeightInputs; label: string; hint: string }> = [
  { key: "ingredients", label: "材料", hint: "食材の近さをどれだけ重視するか" },
  { key: "steps", label: "手順", hint: "調理動作や工程の近さを重視するか" },
  { key: "tags", label: "タグ", hint: "中華・甘味など分類の近さを重視するか" },
  { key: "time", label: "時間", hint: "調理時間の近さを重視するか" },
];

function displayPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
</script>

<template>
  <section class="panel weightPanel">
    <div class="header">
      <div>
        <div class="title">Preference Mixer</div>
        <div class="sub">重みは自動で正規化されます</div>
      </div>
      <div class="actions">
        <button type="button" @click="emit('balanced')">均等</button>
        <button type="button" @click="emit('reset')">初期値</button>
      </div>
    </div>

    <div class="list">
      <label v-for="field in FIELDS" :key="field.key" class="row">
        <div class="line">
          <span class="name">{{ field.label }}</span>
          <span class="value">
            入力 {{ Math.round(props.inputs[field.key]) }} / 実効
            {{ displayPercent(props.normalized[field.key]) }}
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          :value="props.inputs[field.key]"
          @input="
            emit('update', {
              key: field.key,
              value: Number(($event.target as HTMLInputElement).value),
            })
          "
        />
        <div class="hint">{{ field.hint }}</div>
      </label>
    </div>
  </section>
</template>

<style scoped>
.weightPanel {
  top: 82px;
  right: 18px;
  width: 360px;
  padding: 14px 16px;
  z-index: 20;
}

.header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.title {
  color: #1f1f1f;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.sub {
  margin-top: 4px;
  color: var(--muted);
  font-size: 12px;
}

.actions {
  display: flex;
  gap: 6px;
}

button {
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 11px;
  background: #fff;
  padding: 8px 10px;
  color: var(--text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

button:hover {
  background: #fafafa;
}

.list {
  margin-top: 12px;
}

.row {
  display: block;
  margin-bottom: 12px;
  padding: 8px 9px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.03);
}

.line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.name {
  font-weight: 600;
}

.value {
  margin-left: auto;
  color: #5f5f5f;
  font-size: 11px;
}

input[type="range"] {
  width: 100%;
  margin-top: 8px;
}

.hint {
  margin-top: 5px;
  color: #676767;
  font-size: 11px;
}

@media (max-width: 980px) {
  .weightPanel {
    width: 312px;
  }
}
</style>
