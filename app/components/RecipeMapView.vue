<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";

import DetailPanel from "~/components/recipe-map/DetailPanel.vue";
import RecipeDetailModal from "~/components/recipe-map/RecipeDetailModal.vue";
import ToastMessage from "~/components/recipe-map/ToastMessage.vue";
import ToolbarPanel from "~/components/recipe-map/ToolbarPanel.vue";
import WeightPanel from "~/components/recipe-map/WeightPanel.vue";
import { useRecipeMap } from "~/composables/useRecipeMap";

const mainCanvasRef = ref<HTMLCanvasElement | null>(null);
const minimapCanvasRef = ref<HTMLCanvasElement | null>(null);
const isRecipeModalOpen = ref(false);

const {
  searchText,
  weightInputs,
  showWeightPanel,
  normalizedWeights,
  selectedRecipe,
  backButtonTitle,
  isBackDisabled,
  toastText,
  toastVisible,
  mountCanvases,
  cleanup,
  resize,
  handleMainMouseDown,
  handleWindowMouseMove,
  handleWindowMouseUp,
  handleMainWheel,
  handleMinimapClick,
  goBackToTarget,
  searchAndMove,
  updateWeightInput,
  setBalancedWeights,
  resetWeightInputs,
  toggleWeightPanel,
  closeDetail,
} = useRecipeMap();

function openRecipeModal(): void {
  if (!selectedRecipe.value) {
    return;
  }
  isRecipeModalOpen.value = true;
}

function closeRecipeModal(): void {
  isRecipeModalOpen.value = false;
}

watch(selectedRecipe, (recipe) => {
  if (!recipe) {
    isRecipeModalOpen.value = false;
  }
});

onMounted(() => {
  mountCanvases(mainCanvasRef.value, minimapCanvasRef.value);
  window.addEventListener("mousemove", handleWindowMouseMove);
  window.addEventListener("mouseup", handleWindowMouseUp);
  window.addEventListener("resize", resize);
});

onUnmounted(() => {
  window.removeEventListener("mousemove", handleWindowMouseMove);
  window.removeEventListener("mouseup", handleWindowMouseUp);
  window.removeEventListener("resize", resize);
  cleanup();
});
</script>

<template>
  <div class="recipeMapRoot">
    <canvas
      ref="mainCanvasRef"
      class="mainCanvas"
      @mousedown="handleMainMouseDown"
      @wheel="handleMainWheel"
    />

    <ToolbarPanel
      v-model="searchText"
      :back-disabled="isBackDisabled"
      :back-title="backButtonTitle"
      :weight-panel-open="showWeightPanel"
      @search="searchAndMove"
      @back="goBackToTarget"
      @toggle-weight="toggleWeightPanel"
    />

    <WeightPanel
      v-if="showWeightPanel"
      :inputs="weightInputs"
      :normalized="normalizedWeights"
      @update="({ key, value }) => updateWeightInput(key, value)"
      @balanced="setBalancedWeights"
      @reset="resetWeightInputs"
    />

    <DetailPanel :recipe="selectedRecipe" @close="closeDetail" @open-modal="openRecipeModal" />

    <RecipeDetailModal
      :recipe="selectedRecipe"
      :visible="isRecipeModalOpen"
      @close="closeRecipeModal"
    />

    <div class="panel minimapPanel">
      <div class="title">Mini Map</div>
      <canvas ref="minimapCanvasRef" class="minimap" @click="handleMinimapClick" />
      <div class="hint">クリックでその位置へ移動</div>
    </div>

    <ToastMessage :text="toastText" :visible="toastVisible" />
  </div>
</template>

<style scoped>
:global(html, body, #__nuxt) {
  margin: 0;
  width: 100%;
  height: 100%;
}

.recipeMapRoot {
  --bg: #f6f2e6;
  --panel: rgba(255, 255, 255, 0.89);
  --panel-border: rgba(58, 45, 26, 0.16);
  --text: #1f1f1f;
  --muted: #645b4e;
  --shadow: 0 12px 36px rgba(52, 41, 26, 0.14);

  position: relative;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background: var(--bg);
  color: var(--text);
  font-family: "Avenir Next", "Hiragino Sans", "Yu Gothic", sans-serif;
}

.mainCanvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

.panel {
  position: absolute;
  border: 1px solid var(--panel-border);
  border-radius: 18px;
  background: var(--panel);
  backdrop-filter: blur(10px);
  box-shadow: var(--shadow);
  user-select: none;
}

.minimapPanel {
  left: 18px;
  bottom: 18px;
  width: 230px;
  padding: 12px;
}

.minimap {
  width: 100%;
  height: 170px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.72);
  cursor: pointer;
}

.title {
  margin-bottom: 8px;
  color: var(--muted);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.hint {
  margin-top: 8px;
  color: var(--muted);
  font-size: 12px;
}
</style>
