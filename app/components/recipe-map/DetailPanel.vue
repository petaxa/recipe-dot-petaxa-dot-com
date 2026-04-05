<script setup lang="ts">
import { computed } from "vue";

import type { Recipe } from "~/types/recipe-map";

const props = defineProps<{
  recipe: Recipe | null;
}>();

const metaItems = computed(() => {
  if (!props.recipe) {
    return [];
  }

  return [
    props.recipe.big,
    props.recipe.mid.replace("近傍", ""),
    props.recipe.role,
    props.recipe.time,
    props.recipe.difficulty,
  ];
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

    <ul>
      <li v-for="ingredient in recipe.ingredients" :key="ingredient">
        {{ ingredient }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.detailPanel {
  top: 82px;
  right: 18px;
  width: 340px;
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

@media (max-width: 980px) {
  .detailPanel {
    width: 300px;
  }
}
</style>
