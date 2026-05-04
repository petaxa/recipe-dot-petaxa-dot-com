<script setup lang="ts">
import { computed } from "vue";

import type { PositionedRecipe } from "~/types/recipe-map";

const props = defineProps<{
  recipe: PositionedRecipe | null;
  visible: boolean;
}>();

const emit = defineEmits<{
  (event: "close"): void;
}>();

function normalizeInstruction(text: string): string {
  const stripped = text
    .replace(/^\s*手順\s*\d+\s*[：:]\s*/u, "")
    .replace(/^\s*\d+\s*[.)、．]\s*/u, "")
    .trim();
  return stripped || text.trim();
}

const normalizedInstructions = computed(() =>
  (props.recipe?.instructions ?? []).map((instruction) => normalizeInstruction(instruction)),
);

function onOverlayClick(event: MouseEvent): void {
  if (event.target === event.currentTarget) {
    emit("close");
  }
}
</script>

<template>
  <div v-if="visible && recipe" class="overlay" @click="onOverlayClick">
    <div class="modal">
      <div class="topRow">
        <div class="eyebrow">レシピ詳細</div>
        <button type="button" class="closeButton" title="閉じる" @click="emit('close')">×</button>
      </div>

      <h2>{{ recipe.name }}</h2>

      <div class="meta">
        <span class="chip">{{ recipe.time }}</span>
        <span class="chip">{{ recipe.difficulty }}</span>
      </div>

      <p class="description">{{ recipe.description }}</p>

      <div class="sectionTitle">材料</div>
      <ul>
        <li v-for="ingredient in recipe.ingredients" :key="ingredient">
          {{ ingredient }}
        </li>
      </ul>

      <div class="sectionTitle">作成手順</div>
      <ol>
        <li v-for="(instruction, index) in normalizedInstructions" :key="`${index}-${instruction}`">
          {{ instruction }}
        </li>
      </ol>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  background: rgba(17, 14, 8, 0.4);
  backdrop-filter: blur(4px);
  padding: 16px;
}

.modal {
  width: min(680px, 100%);
  max-height: min(760px, calc(100dvh - 32px));
  overflow: auto;
  border: 1px solid rgba(58, 45, 26, 0.15);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 22px 54px rgba(20, 14, 8, 0.25);
  padding: 18px 20px 20px;
}

.topRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.eyebrow {
  color: #6a5c49;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

h2 {
  margin: 8px 0 10px;
  font-size: 28px;
}

.closeButton {
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.88);
  width: 30px;
  height: 30px;
  padding: 0;
  color: #585858;
  font: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.closeButton:hover {
  background: rgba(0, 0, 0, 0.05);
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.chip {
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.05);
  padding: 6px 10px;
  font-size: 12px;
}

.description {
  margin: 0 0 14px;
  color: #3f3f3f;
  font-size: 14px;
  line-height: 1.55;
}

.sectionTitle {
  margin: 14px 0 8px;
  color: #535353;
  font-size: 13px;
  font-weight: 600;
}

ul,
ol {
  margin: 0;
  padding-left: 20px;
  color: #323232;
}

li {
  margin: 6px 0;
  line-height: 1.5;
}

@media (max-width: 720px) {
  h2 {
    font-size: 24px;
  }

  .modal {
    padding: 16px;
  }
}
</style>
