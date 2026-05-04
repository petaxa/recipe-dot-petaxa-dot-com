<script setup lang="ts">
import { computed } from "vue";

import type { PositionedRecipe } from "~/types/recipe-map";

const props = defineProps<{
  recipe: PositionedRecipe | null;
}>();

const emit = defineEmits<{
  (event: "close"): void;
  (event: "open-modal"): void;
}>();

const topMatches = computed(() => {
  if (!props.recipe) {
    return [];
  }

  return props.recipe.similarities.slice(0, 5).map((item) => ({
    ...item,
    percent: Math.round(item.score * 100),
    ingredients: Math.round(item.breakdown.ingredients * 100),
    steps: Math.round(item.breakdown.steps * 100),
    tags: Math.round(item.breakdown.tags * 100),
    time: Math.round(item.breakdown.time * 100),
  }));
});

const metaItems = computed(() => {
  if (!props.recipe) {
    return [];
  }

  return [props.recipe.time, props.recipe.difficulty];
});
</script>

<template>
  <div v-if="recipe" class="panel detailPanel">
    <div class="topRow">
      <div class="eyebrow">レシピ概要</div>
      <button type="button" class="closeButton" title="閉じる" @click="emit('close')">×</button>
    </div>
    <h2>{{ recipe.name }}</h2>

    <div class="meta">
      <span v-for="item in metaItems" :key="item" class="chip">
        {{ item }}
      </span>
    </div>

    <p>{{ recipe.description }}</p>

    <button type="button" class="openModalButton" @click="emit('open-modal')">詳細を見る</button>

    <div class="sectionTitle">近い料理</div>
    <ul class="similarityList">
      <li v-for="item in topMatches" :key="item.recipeId" class="similarityItem">
        <div class="head">
          <span class="name">{{ item.recipeName }}</span>
          <span class="score">{{ item.percent }}%</span>
        </div>
        <div class="meter">
          <span :style="{ width: `${item.percent}%` }" />
        </div>
        <div class="breakdown">
          材料 {{ item.ingredients }}% / 手順 {{ item.steps }}% / タグ {{ item.tags }}% / 時間
          {{ item.time }}%
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.detailPanel {
  top: 82px;
  right: 18px;
  width: 370px;
  max-height: calc(100dvh - 110px);
  overflow: auto;
  padding: 16px;
}

.eyebrow {
  color: var(--muted);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

h2 {
  margin: 8px 0 10px;
  font-size: 24px;
}

.topRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.closeButton {
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.88);
  width: 28px;
  height: 28px;
  padding: 0;
  color: #585858;
  font: inherit;
  font-size: 17px;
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

p {
  margin: 0 0 12px;
  color: #3f3f3f;
  font-size: 14px;
  line-height: 1.5;
}

.openModalButton {
  width: 100%;
  margin-bottom: 12px;
  border: 0;
  border-radius: 10px;
  background: linear-gradient(90deg, #ed7c31, #f2b04c);
  padding: 10px 12px;
  color: #fff;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.openModalButton:hover {
  filter: brightness(0.96);
}

ul {
  margin: 0;
  padding-left: 18px;
  color: #414141;
}

li {
  margin: 4px 0;
  font-size: 14px;
}

.sectionTitle {
  margin: 12px 0 8px;
  color: #535353;
  font-size: 12px;
  font-weight: 600;
}

.similarityList {
  margin: 0 0 8px;
  padding: 0;
  list-style: none;
}

.similarityItem {
  margin: 9px 0 11px;
  padding: 8px 9px;
  border-radius: 11px;
  background: rgba(0, 0, 0, 0.03);
}

.head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.name {
  font-weight: 600;
}

.score {
  margin-left: auto;
  color: #646464;
  font-size: 12px;
}

.meter {
  position: relative;
  width: 100%;
  height: 6px;
  margin-top: 6px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.08);
  overflow: hidden;
}

.meter span {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  border-radius: inherit;
  background: linear-gradient(90deg, #ea6d2e, #f2b24f);
}

.breakdown {
  margin-top: 6px;
  color: #626262;
  font-size: 11px;
}

@media (max-width: 980px) {
  .detailPanel {
    width: 312px;
  }
}
</style>
