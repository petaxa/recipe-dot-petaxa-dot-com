<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";

import BreadcrumbsPanel from "~/components/recipe-map/BreadcrumbsPanel.vue";
import DetailPanel from "~/components/recipe-map/DetailPanel.vue";
import ToastMessage from "~/components/recipe-map/ToastMessage.vue";
import ToolbarPanel from "~/components/recipe-map/ToolbarPanel.vue";
import { useRecipeMap } from "~/composables/useRecipeMap";

const mainCanvasRef = ref<HTMLCanvasElement | null>(null);
const minimapCanvasRef = ref<HTMLCanvasElement | null>(null);
const compassCanvasRef = ref<HTMLCanvasElement | null>(null);

const {
  breadcrumbsValue,
  breadcrumbsHint,
  searchText,
  selectedAnchorSetId,
  anchorSetOptions,
  selectedRecipe,
  backButtonTitle,
  isBackDisabled,
  legendItems,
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
} = useRecipeMap();

onMounted(() => {
  mountCanvases(mainCanvasRef.value, minimapCanvasRef.value, compassCanvasRef.value);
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

    <BreadcrumbsPanel :value="breadcrumbsValue" :hint="breadcrumbsHint" />

    <ToolbarPanel
      v-model="searchText"
      :back-disabled="isBackDisabled"
      :back-title="backButtonTitle"
      @search="searchAndMove"
      @back="goBackToTarget"
    />

    <DetailPanel :recipe="selectedRecipe" />

    <div class="panel minimapPanel">
      <div class="title">Mini Map</div>
      <canvas ref="minimapCanvasRef" class="minimap" @click="handleMinimapClick" />
      <div class="hint">クリックでその位置へ移動</div>
    </div>

    <div class="panel compassPanel">
      <div class="compassHeader">
        <div class="title">Compass / Nearby Distribution</div>
        <select v-model="selectedAnchorSetId" class="compassSelect">
          <option v-for="option in anchorSetOptions" :key="option.id" :value="option.id">
            {{ option.label }}
          </option>
        </select>
      </div>
      <canvas ref="compassCanvasRef" class="compass" />
      <div class="legend">
        <div v-for="item in legendItems" :key="item.label" class="legendItem">
          <span class="swatch" :style="{ background: item.color }" />
          <span>{{ item.label }}</span>
        </div>
      </div>
      <div class="hint">現在地周辺のレシピを、選択アンカーセットの寄り方で8方向集計しています</div>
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
  --bg: #f6f4ef;
  --panel: rgba(255, 255, 255, 0.9);
  --panel-border: rgba(0, 0, 0, 0.08);
  --text: #1b1b1b;
  --muted: #6b6b6b;
  --shadow: 0 12px 36px rgba(0, 0, 0, 0.1);

  position: relative;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background: var(--bg);
  color: var(--text);
  font-family:
    Inter,
    ui-sans-serif,
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    sans-serif;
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
  background: rgba(255, 255, 255, 0.6);
  cursor: pointer;
}

.compassPanel {
  right: 18px;
  bottom: 18px;
  width: 320px;
  padding: 12px;
}

.compassHeader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.compass {
  width: 100%;
  height: 240px;
}

.compassSelect {
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  background: #fff;
  padding: 10px 12px;
  color: var(--text);
  font: inherit;
}

.title {
  margin-bottom: 8px;
  color: var(--muted);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 8px;
}

.legendItem {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #444;
  font-size: 12px;
}

.swatch {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.hint {
  margin-top: 8px;
  color: var(--muted);
  font-size: 12px;
}

@media (max-width: 980px) {
  .compassPanel {
    width: 290px;
  }
}
</style>
