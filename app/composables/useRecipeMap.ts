import { computed, ref, watch } from "vue";

import { WORLD, positionRecipesBySimilarity } from "~/composables/recipe-map/layout";
import { recipes as recipeContents } from "~/composables/recipe-map/recipes";
import {
  DEFAULT_SIMILARITY_WEIGHTS,
  normalizeSimilarityWeights,
} from "~/composables/recipe-map/similarity";
import type {
  BackTarget,
  PositionedRecipe,
  SimilarityWeightInputs,
  SimilarityWeights,
} from "~/types/recipe-map";

type ZoomLevel = "overview" | "focus" | "recipe";

interface Coordinates {
  x: number;
  y: number;
}

function toWeightInputs(weights: SimilarityWeights): SimilarityWeightInputs {
  return {
    ingredients: Math.round(weights.ingredients * 100),
    steps: Math.round(weights.steps * 100),
    tags: Math.round(weights.tags * 100),
    time: Math.round(weights.time * 100),
  };
}

const DEFAULT_WEIGHT_INPUTS: SimilarityWeightInputs = toWeightInputs(DEFAULT_SIMILARITY_WEIGHTS);

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 3.8;
const ALWAYS_SHOW_LABEL_ZOOM = 0.6;
const HOVER_PICK_THRESHOLD = 22;
const OVERVIEW_HOVER_PICK_THRESHOLD = 26;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundPercent(value: number): number {
  return Math.round(value * 100);
}

export function useRecipeMap() {
  const viewX = ref(WORLD.width / 2);
  const viewY = ref(WORLD.height / 2);
  const zoom = ref(1.12);
  const hoveredId = ref<number | null>(null);
  const selectedId = ref<number | null>(null);
  const searchText = ref("");
  const weightInputs = ref<SimilarityWeightInputs>({ ...DEFAULT_WEIGHT_INPUTS });
  const showWeightPanel = ref(false);

  const toastText = ref("");
  const toastVisible = ref(false);
  const backTarget = ref<BackTarget | null>(null);
  const positionedRecipes = ref<PositionedRecipe[]>([]);

  let toastTimer: ReturnType<typeof setTimeout> | null = null;
  let relayoutTimer: ReturnType<typeof setTimeout> | null = null;
  let animationId: number | null = null;
  let hasFirstLayout = false;

  let mainCanvas: HTMLCanvasElement | null = null;
  let minimapCanvas: HTMLCanvasElement | null = null;

  let ctx: CanvasRenderingContext2D | null = null;
  let miniCtx: CanvasRenderingContext2D | null = null;

  const dragState = {
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    viewX: 0,
    viewY: 0,
  };

  const normalizedWeights = computed<SimilarityWeights>(() =>
    normalizeSimilarityWeights({
      ingredients: Math.max(0, weightInputs.value.ingredients),
      steps: Math.max(0, weightInputs.value.steps),
      tags: Math.max(0, weightInputs.value.tags),
      time: Math.max(0, weightInputs.value.time),
    }),
  );

  const weightSummary = computed(() => {
    const w = normalizedWeights.value;
    return `材料${roundPercent(w.ingredients)}% / 手順${roundPercent(w.steps)}% / タグ${roundPercent(w.tags)}% / 時間${roundPercent(w.time)}%`;
  });

  const recipeById = computed(() => {
    return new Map<number, PositionedRecipe>(
      positionedRecipes.value.map((recipe) => [recipe.id, recipe] as const),
    );
  });

  const zoomLevel = computed<ZoomLevel>(() => {
    if (zoom.value < 0.94) {
      return "overview";
    }
    if (zoom.value < 1.75) {
      return "focus";
    }
    return "recipe";
  });

  const selectedRecipe = computed(() => {
    if (selectedId.value == null) {
      return null;
    }
    return recipeById.value.get(selectedId.value) ?? null;
  });

  const backButtonTitle = computed(() => {
    if (!backTarget.value) {
      return "戻る先なし";
    }
    return `${backTarget.value.name} に戻る`;
  });

  const isBackDisabled = computed(() => backTarget.value == null);

  function scheduleLayoutUpdate(showToastOnApply: boolean): void {
    if (relayoutTimer) {
      clearTimeout(relayoutTimer);
    }
    relayoutTimer = setTimeout(() => {
      refreshLayout(showToastOnApply);
      relayoutTimer = null;
    }, 70);
  }

  function refreshLayout(showToastOnApply: boolean): void {
    const previousSelectedId = selectedId.value;
    const weights = normalizedWeights.value;

    positionedRecipes.value = positionRecipesBySimilarity(recipeContents, WORLD, {
      weights,
      iterations: 190,
    });

    if (
      previousSelectedId != null &&
      !positionedRecipes.value.some((recipe) => recipe.id === previousSelectedId)
    ) {
      selectedId.value = null;
    }

    if (showToastOnApply) {
      showToast(`重みを反映: ${weightSummary.value}`);
    }

    render();
  }

  function mountCanvases(main: HTMLCanvasElement | null, minimap: HTMLCanvasElement | null): void {
    mainCanvas = main;
    minimapCanvas = minimap;

    ctx = mainCanvas?.getContext("2d") ?? null;
    miniCtx = minimapCanvas?.getContext("2d") ?? null;

    resize();
  }

  function cleanup(): void {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (relayoutTimer) {
      clearTimeout(relayoutTimer);
      relayoutTimer = null;
    }
    if (animationId != null && import.meta.client) {
      window.cancelAnimationFrame(animationId);
      animationId = null;
    }
  }

  function resizeCanvas(canvas: HTMLCanvasElement, width: number, height: number): void {
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const dpr = import.meta.client ? window.devicePixelRatio || 1 : 1;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function resize(): void {
    if (!mainCanvas || !minimapCanvas) {
      return;
    }

    resizeCanvas(mainCanvas, mainCanvas.clientWidth, mainCanvas.clientHeight);
    resizeCanvas(minimapCanvas, minimapCanvas.clientWidth, minimapCanvas.clientHeight);
    render();
  }

  function getMainCanvasSize(): Coordinates {
    return {
      x: mainCanvas?.clientWidth ?? 0,
      y: mainCanvas?.clientHeight ?? 0,
    };
  }

  function worldToScreen(x: number, y: number): Coordinates {
    const size = getMainCanvasSize();
    return {
      x: (x - viewX.value) * zoom.value + size.x / 2,
      y: (y - viewY.value) * zoom.value + size.y / 2,
    };
  }

  function screenToWorld(x: number, y: number): Coordinates {
    const size = getMainCanvasSize();
    return {
      x: (x - size.x / 2) / zoom.value + viewX.value,
      y: (y - size.y / 2) / zoom.value + viewY.value,
    };
  }

  function showToast(text: string): void {
    toastText.value = text;
    toastVisible.value = true;

    if (toastTimer) {
      clearTimeout(toastTimer);
    }

    toastTimer = setTimeout(() => {
      toastVisible.value = false;
    }, 1200);
  }

  function animateTo(targetX: number, targetY: number, targetZoom = zoom.value): void {
    if (!import.meta.client) {
      viewX.value = targetX;
      viewY.value = targetY;
      zoom.value = targetZoom;
      render();
      return;
    }

    const startX = viewX.value;
    const startY = viewY.value;
    const startZoom = zoom.value;
    const duration = 420;
    const startedAt = window.performance.now();

    if (animationId != null) {
      window.cancelAnimationFrame(animationId);
      animationId = null;
    }

    const step = (timestamp: number) => {
      const progress = Math.min(1, (timestamp - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);

      viewX.value = startX + (targetX - startX) * eased;
      viewY.value = startY + (targetY - startY) * eased;
      zoom.value = startZoom + (targetZoom - startZoom) * eased;

      render();

      if (progress < 1) {
        animationId = window.requestAnimationFrame(step);
        return;
      }

      animationId = null;
    };

    animationId = window.requestAnimationFrame(step);
  }

  function clampView(): void {
    zoom.value = clamp(zoom.value, MIN_ZOOM, MAX_ZOOM);

    const { x: width, y: height } = getMainCanvasSize();
    if (width === 0 || height === 0) {
      return;
    }

    const halfW = Math.min(WORLD.width / 2, width / (2 * zoom.value));
    const halfH = Math.min(WORLD.height / 2, height / (2 * zoom.value));
    viewX.value = clamp(viewX.value, halfW, WORLD.width - halfW);
    viewY.value = clamp(viewY.value, halfH, WORLD.height - halfH);
  }

  function getCanvasPoint(clientX: number, clientY: number): Coordinates {
    if (!mainCanvas) {
      return { x: clientX, y: clientY };
    }
    const rect = mainCanvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function getVisibleRecipes(): PositionedRecipe[] {
    if (!mainCanvas) {
      return [];
    }

    const pad = 40;
    const topLeft = screenToWorld(-pad, -pad);
    const bottomRight = screenToWorld(mainCanvas.clientWidth + pad, mainCanvas.clientHeight + pad);

    return positionedRecipes.value.filter(
      (recipe) =>
        recipe.x >= topLeft.x &&
        recipe.x <= bottomRight.x &&
        recipe.y >= topLeft.y &&
        recipe.y <= bottomRight.y,
    );
  }

  function hexToRgba(hex: string, alpha: number): string {
    const normalized = hex.startsWith("#") ? hex.slice(1) : hex;
    const value = Number.parseInt(normalized, 16);
    const red = (value >> 16) & 255;
    const green = (value >> 8) & 255;
    const blue = value & 255;
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  function colorWithAlpha(color: string, alpha: number): string {
    if (color.startsWith("#")) {
      return hexToRgba(color, alpha);
    }
    if (color.startsWith("hsl(")) {
      return color.replace("hsl(", "hsla(").replace(")", ` / ${alpha})`);
    }
    return color;
  }

  function drawBackground(): void {
    if (!ctx || !mainCanvas) {
      return;
    }

    const width = mainCanvas.clientWidth;
    const height = mainCanvas.clientHeight;
    ctx.clearRect(0, 0, width, height);

    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#fffaf0");
    gradient.addColorStop(1, "#f4efe4");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "rgba(37, 79, 120, 0.06)";
    ctx.beginPath();
    ctx.ellipse(width * 0.2, height * 0.15, width * 0.22, height * 0.13, 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(226, 125, 44, 0.08)";
    ctx.beginPath();
    ctx.ellipse(width * 0.84, height * 0.78, width * 0.24, height * 0.14, -0.45, 0, Math.PI * 2);
    ctx.fill();

    const gridSpacing = 132 * zoom.value;
    const offsetX = (-viewX.value * zoom.value) % gridSpacing;
    const offsetY = (-viewY.value * zoom.value) % gridSpacing;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.04)";
    ctx.lineWidth = 1;

    for (let x = offsetX; x < width; x += gridSpacing) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    for (let y = offsetY; y < height; y += gridSpacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  function drawRelationshipLinks(): void {
    const context = ctx;
    if (!context) {
      return;
    }

    const recipeMap = recipeById.value;
    const selected = selectedId.value != null ? recipeMap.get(selectedId.value) : null;

    if (selected) {
      selected.similarities.slice(0, 5).forEach((similarity, index) => {
        const target = recipeMap.get(similarity.recipeId);
        if (!target) {
          return;
        }

        const from = worldToScreen(selected.x, selected.y);
        const to = worldToScreen(target.x, target.y);
        context.strokeStyle = colorWithAlpha(selected.color, 0.2 - index * 0.03);
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.stroke();
      });
      return;
    }

    if (zoomLevel.value !== "overview") {
      return;
    }

    const drawn = new Set<string>();
    positionedRecipes.value.forEach((recipe) => {
      const top = recipe.similarities[0];
      if (!top) {
        return;
      }
      const key = [recipe.id, top.recipeId].sort((a, b) => a - b).join(":");
      if (drawn.has(key)) {
        return;
      }
      drawn.add(key);

      const target = recipeMap.get(top.recipeId);
      if (!target) {
        return;
      }

      const from = worldToScreen(recipe.x, recipe.y);
      const to = worldToScreen(target.x, target.y);
      context.strokeStyle = "rgba(0, 0, 0, 0.06)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
      context.stroke();
    });
  }

  function drawPins(): void {
    if (!ctx) {
      return;
    }

    for (const recipe of getVisibleRecipes()) {
      const point = worldToScreen(recipe.x, recipe.y);
      const hovered = recipe.id === hoveredId.value;
      const selected = recipe.id === selectedId.value;
      const pinSize = selected ? 11 : hovered ? 9.5 : 8;
      const finalOpacity = selected ? 1 : hovered ? 0.98 : 0.86;

      ctx.save();
      ctx.globalAlpha = finalOpacity;

      ctx.beginPath();
      ctx.fillStyle = selected ? "#151515" : recipe.color;
      ctx.arc(point.x, point.y - pinSize * 0.55, pinSize * 0.75, Math.PI, 0);
      ctx.lineTo(point.x + pinSize * 0.75, point.y - pinSize * 0.55);
      ctx.quadraticCurveTo(
        point.x + pinSize * 0.75,
        point.y + pinSize * 0.4,
        point.x,
        point.y + pinSize * 1.3,
      );
      ctx.quadraticCurveTo(
        point.x - pinSize * 0.75,
        point.y + pinSize * 0.4,
        point.x - pinSize * 0.75,
        point.y - pinSize * 0.55,
      );
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.fillStyle = "#fff";
      ctx.arc(point.x, point.y - pinSize * 0.1, pinSize * 0.28, 0, Math.PI * 2);
      ctx.fill();

      if (zoom.value >= ALWAYS_SHOW_LABEL_ZOOM || hovered || selected) {
        ctx.fillStyle = "#1b1b1b";
        ctx.font = `${hovered || selected ? 14 : 12}px "Avenir Next", "Hiragino Sans", sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(recipe.name, point.x + 12, point.y - 5);
      }

      ctx.restore();
    }
  }

  function drawSelectionPulse(): void {
    if (!ctx || selectedId.value == null) {
      return;
    }

    const recipe = recipeById.value.get(selectedId.value);
    if (!recipe) {
      return;
    }

    const point = worldToScreen(recipe.x, recipe.y);
    const phase = import.meta.client ? window.performance.now() / 900 : 0;
    const radius = 16 + ((Math.sin(phase * Math.PI * 2) + 1) / 2) * 8;

    ctx.strokeStyle = colorWithAlpha(recipe.color, 0.45);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  function renderMinimap(): void {
    const context = miniCtx;
    if (!context || !minimapCanvas || !mainCanvas) {
      return;
    }

    context.clearRect(0, 0, minimapCanvas.clientWidth, minimapCanvas.clientHeight);
    context.fillStyle = "rgba(255,255,255,0.66)";
    context.fillRect(0, 0, minimapCanvas.clientWidth, minimapCanvas.clientHeight);

    const scaleX = minimapCanvas.clientWidth / WORLD.width;
    const scaleY = minimapCanvas.clientHeight / WORLD.height;

    positionedRecipes.value.forEach((recipe) => {
      const x = recipe.x * scaleX;
      const y = recipe.y * scaleY;
      const radius = recipe.id === selectedId.value ? 3.8 : 2.6;
      context.beginPath();
      context.fillStyle = recipe.color;
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    });

    const halfW = mainCanvas.clientWidth / (2 * zoom.value);
    const halfH = mainCanvas.clientHeight / (2 * zoom.value);
    const x = (viewX.value - halfW) * scaleX;
    const y = (viewY.value - halfH) * scaleY;
    const width = halfW * 2 * scaleX;
    const height = halfH * 2 * scaleY;

    context.strokeStyle = "#111";
    context.lineWidth = 1.5;
    context.strokeRect(x, y, width, height);
  }

  function render(): void {
    if (!ctx) {
      return;
    }

    clampView();
    drawBackground();
    drawRelationshipLinks();
    drawSelectionPulse();
    drawPins();
    renderMinimap();
  }

  function pickRecipeAt(clientX: number, clientY: number, threshold = 22): number | null {
    const point = getCanvasPoint(clientX, clientY);
    let nearest: number | null = null;
    let nearestDistance = threshold;

    for (const recipe of getVisibleRecipes()) {
      const recipePoint = worldToScreen(recipe.x, recipe.y);
      const distance = Math.hypot(point.x - recipePoint.x, point.y - recipePoint.y);
      if (distance < nearestDistance) {
        nearest = recipe.id;
        nearestDistance = distance;
      }
    }

    return nearest;
  }

  function updateHover(clientX: number, clientY: number): void {
    const threshold =
      zoomLevel.value === "overview" ? OVERVIEW_HOVER_PICK_THRESHOLD : HOVER_PICK_THRESHOLD;
    hoveredId.value = pickRecipeAt(clientX, clientY, threshold);
  }

  function openDetail(recipe: PositionedRecipe): void {
    selectedId.value = recipe.id;
    backTarget.value = {
      x: recipe.x,
      y: recipe.y,
      name: recipe.name,
      zoom: Math.max(zoom.value, 2.15),
    };
    showToast(`${recipe.name} を表示`);
    render();
  }

  function handleMainMouseDown(event: MouseEvent): void {
    dragState.active = true;
    dragState.moved = false;
    dragState.startX = event.clientX;
    dragState.startY = event.clientY;
    dragState.viewX = viewX.value;
    dragState.viewY = viewY.value;
  }

  function handleWindowMouseMove(event: MouseEvent): void {
    if (dragState.active) {
      const deltaX = (event.clientX - dragState.startX) / zoom.value;
      const deltaY = (event.clientY - dragState.startY) / zoom.value;

      if (Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1) {
        dragState.moved = true;
      }

      viewX.value = dragState.viewX - deltaX;
      viewY.value = dragState.viewY - deltaY;
      render();
      return;
    }

    updateHover(event.clientX, event.clientY);
    render();
  }

  function handleWindowMouseUp(event: MouseEvent): void {
    if (!dragState.active) {
      return;
    }

    const wasDrag = dragState.moved;
    dragState.active = false;

    if (!wasDrag) {
      const clickThreshold = zoomLevel.value === "overview" ? 28 : 22;
      const clickedRecipeId = pickRecipeAt(event.clientX, event.clientY, clickThreshold);
      hoveredId.value = clickedRecipeId;

      if (clickedRecipeId != null) {
        const recipe = recipeById.value.get(clickedRecipeId);
        if (recipe) {
          openDetail(recipe);
          animateTo(recipe.x, recipe.y, Math.max(zoom.value, 2.2));
        }
      }
    }

    render();
  }

  function handleMainWheel(event: WheelEvent): void {
    if (!mainCanvas) {
      return;
    }

    event.preventDefault();
    const point = getCanvasPoint(event.clientX, event.clientY);
    const before = screenToWorld(point.x, point.y);
    const delta = Math.exp(-event.deltaY * 0.0012);

    zoom.value *= delta;
    clampView();

    const after = screenToWorld(point.x, point.y);
    viewX.value += before.x - after.x;
    viewY.value += before.y - after.y;
    render();
  }

  function handleMinimapClick(event: MouseEvent): void {
    if (!minimapCanvas) {
      return;
    }

    const rect = minimapCanvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * WORLD.width;
    const y = ((event.clientY - rect.top) / rect.height) * WORLD.height;
    animateTo(x, y);
    showToast("ミニマップから移動");
  }

  function goBackToTarget(): void {
    if (!backTarget.value) {
      return;
    }

    animateTo(backTarget.value.x, backTarget.value.y, backTarget.value.zoom);
    showToast(`${backTarget.value.name} に戻る`);
  }

  function searchAndMove(): void {
    const query = searchText.value.trim();
    if (!query) {
      return;
    }

    const found = positionedRecipes.value.find((recipe) => recipe.name.includes(query));
    if (!found) {
      showToast("一致するレシピが見つかりません");
      return;
    }

    openDetail(found);
    animateTo(found.x, found.y, 2.3);
  }

  function updateWeightInput(key: keyof SimilarityWeightInputs, value: number): void {
    weightInputs.value = {
      ...weightInputs.value,
      [key]: clamp(value, 0, 100),
    };
  }

  function setBalancedWeights(): void {
    weightInputs.value = {
      ingredients: 25,
      steps: 25,
      tags: 25,
      time: 25,
    };
    showToast("重みを均等化しました");
  }

  function resetWeightInputs(): void {
    weightInputs.value = { ...DEFAULT_WEIGHT_INPUTS };
    showToast("重みを初期値に戻しました");
  }

  function toggleWeightPanel(): void {
    showWeightPanel.value = !showWeightPanel.value;
  }

  function closeDetail(): void {
    selectedId.value = null;
    hoveredId.value = null;
    render();
  }

  watch(
    normalizedWeights,
    () => {
      scheduleLayoutUpdate(hasFirstLayout);
      hasFirstLayout = true;
    },
    { immediate: true },
  );

  return {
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
    render,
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
  };
}
