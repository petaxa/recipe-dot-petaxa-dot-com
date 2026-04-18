<script setup lang="ts">
import { computed } from "vue";

import type { PositionedRecipe } from "~/types/recipe-map";

const props = defineProps<{
  recipe: PositionedRecipe | null;
}>();

const metaItems = computed(() => {
  if (!props.recipe) {
    return [];
  }

  return [props.recipe.dominantAnchorLabel, props.recipe.time, props.recipe.difficulty];
});

const topSimilarities = computed(() => {
  if (!props.recipe) {
    return [];
  }

  return props.recipe.similarities.slice(0, 3).map((item) => ({
    ...item,
    percent: Math.round(item.score * 100),
  }));
});
</script>

<template>
  <div v-if="recipe" class="panel detailPanel">
    <div class="eyebrow">Recipe Detail</div>
    <h2>{{ recipe.name }}</h2>

    <div class="meta">
      <span v-for="item in metaItems" :key="item" class="chip">
        {{ item }}
      </span>
    </div>

    <p>{{ recipe.description }}</p>

    <div class="sectionTitle">アンカー類似度</div>
    <ul class="similarityList">
      <li v-for="item in topSimilarities" :key="item.anchorId" class="similarityItem">
        <span class="dot" :style="{ background: item.color }" />
        <span>{{ item.anchorLabel }}</span>
        <span class="score">{{ item.percent }}%</span>
      </li>
    </ul>

    <div class="sectionTitle">材料</div>
    <ul>
      <li v-for="ingredient in recipe.ingredients" :key="ingredient">
        {{ ingredient }}
      </li>
    </ul>

    <div class="sectionTitle">手順</div>
    <ol>
      <li v-for="step in recipe.steps" :key="step">
        {{ step }}
      </li>
    </ol>
  </div>
</template>

<style scoped>
.detailPanel {
  top: 82px;
  right: 18px;
  width: 340px;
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
  color: #414141;
  font-size: 14px;
  line-height: 1.5;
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

ol {
  margin: 0;
  padding-left: 18px;
  color: #414141;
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
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 6px 0;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.score {
  margin-left: auto;
  color: #666;
  font-size: 12px;
}

@media (max-width: 980px) {
  .detailPanel {
    width: 300px;
  }
}
</style>
