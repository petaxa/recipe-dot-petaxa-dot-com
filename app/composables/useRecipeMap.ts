import { computed, ref, watch } from "vue";

import { WORLD, anchorSets } from "~/composables/recipe-map/anchors";
import { getAnchorSetCenter, positionRecipesByAnchors } from "~/composables/recipe-map/layout";
import { recipes as recipeContents } from "~/composables/recipe-map/recipes";
import type {
  Anchor,
  AnchorSet,
  BackTarget,
  LegendItem,
  PositionedRecipe,
} from "~/types/recipe-map";

type ZoomLevel = "overview" | "anchor" | "recipe";

interface Coordinates {
  x: number;
  y: number;
}

interface AnchorSetOption {
  id: string;
  label: string;
}

interface AnchorLabelHitArea {
  anchorId: string;
  label: string;
  center: Coordinates;
  targetZoom: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const BREADCRUMB_HINTS: Record<ZoomLevel, string> = {
  overview: "アンカーの全体像を俯瞰中",
  anchor: "アンカー周辺を探索中",
  recipe: "ピンをクリックしてレシピ詳細を表示できます",
};

const DETAIL_ZOOM_THRESHOLD: Record<ZoomLevel, number> = {
  overview: 1.05,
  anchor: 1.7,
  recipe: 2.25,
};

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 3.8;
const PIN_FADE_START_ZOOM = 0.99;
const PIN_FADE_FULL_ZOOM = 1.56;

function pickDefaultAnchorSet(): AnchorSet | null {
  return anchorSets[0] ?? null;
}

export function useRecipeMap() {
  const defaultAnchorSet = pickDefaultAnchorSet();
  const defaultCenter = defaultAnchorSet
    ? getAnchorSetCenter(defaultAnchorSet)
    : { x: WORLD.width / 2, y: WORLD.height / 2 };

  const viewX = ref(defaultCenter.x);
  const viewY = ref(defaultCenter.y);
  const zoom = ref(1.15);
  const hoveredId = ref<number | null>(null);
  const selectedId = ref<number | null>(null);
  const searchText = ref("");
  const selectedAnchorSetId = ref(defaultAnchorSet?.id ?? "");

  const toastText = ref("");
  const toastVisible = ref(false);
  const backTarget = ref<BackTarget | null>(null);
  const positionedRecipes = ref<PositionedRecipe[]>([]);

  let toastTimer: ReturnType<typeof setTimeout> | null = null;
  let animationId: number | null = null;

  let mainCanvas: HTMLCanvasElement | null = null;
  let minimapCanvas: HTMLCanvasElement | null = null;
  let compassCanvas: HTMLCanvasElement | null = null;

  let ctx: CanvasRenderingContext2D | null = null;
  let miniCtx: CanvasRenderingContext2D | null = null;
  let compassCtx: CanvasRenderingContext2D | null = null;

  const dragState = {
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    viewX: 0,
    viewY: 0,
  };

  const anchorLabelHitAreas: AnchorLabelHitArea[] = [];

  const selectedAnchorSet = computed<AnchorSet | null>(() => {
    const found = anchorSets.find((anchorSet) => anchorSet.id === selectedAnchorSetId.value);
    return found ?? defaultAnchorSet;
  });

  const anchorSetOptions = computed<AnchorSetOption[]>(() =>
    anchorSets.map((anchorSet) => ({
      id: anchorSet.id,
      label: anchorSet.label,
    })),
  );

  const recipeById = computed(() => {
    return new Map<number, PositionedRecipe>(
      positionedRecipes.value.map((recipe) => [recipe.id, recipe] as const),
    );
  });

  const zoomLevel = computed<ZoomLevel>(() => {
    if (zoom.value < 0.9) {
      return "overview";
    }

    if (zoom.value < 1.65) {
      return "anchor";
    }

    return "recipe";
  });

  const selectedRecipe = computed(() => {
    if (selectedId.value == null) {
      return null;
    }

    return recipeById.value.get(selectedId.value) ?? null;
  });

  const breadcrumbsValue = computed(() => currentAreaLabel());
  const breadcrumbsHint = computed(() => BREADCRUMB_HINTS[zoomLevel.value]);

  const backButtonTitle = computed(() => {
    if (!backTarget.value) {
      return "戻る先なし";
    }

    return `${backTarget.value.name} に戻る`;
  });

  const isBackDisabled = computed(() => backTarget.value == null);

  const legendItems = computed((): LegendItem[] => {
    const anchorSet = selectedAnchorSet.value;
    if (!anchorSet) {
      return [];
    }

    return anchorSet.anchors.map((anchor) => ({
      label: anchor.label,
      color: anchor.color,
    }));
  });

  function refreshLayout(): void {
    const anchorSet = selectedAnchorSet.value;
    if (!anchorSet) {
      positionedRecipes.value = [];
      return;
    }

    positionedRecipes.value = positionRecipesByAnchors(recipeContents, anchorSet, WORLD);
    if (selectedId.value != null && !recipeById.value.has(selectedId.value)) {
      selectedId.value = null;
    }
  }

  function mountCanvases(
    main: HTMLCanvasElement | null,
    minimap: HTMLCanvasElement | null,
    compass: HTMLCanvasElement | null,
  ): void {
    mainCanvas = main;
    minimapCanvas = minimap;
    compassCanvas = compass;

    ctx = mainCanvas?.getContext("2d") ?? null;
    miniCtx = minimapCanvas?.getContext("2d") ?? null;
    compassCtx = compassCanvas?.getContext("2d") ?? null;

    resize();
  }

  function cleanup(): void {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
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
    if (!mainCanvas || !minimapCanvas || !compassCanvas) {
      return;
    }

    resizeCanvas(mainCanvas, mainCanvas.clientWidth, mainCanvas.clientHeight);
    resizeCanvas(minimapCanvas, minimapCanvas.clientWidth, minimapCanvas.clientHeight);
    resizeCanvas(compassCanvas, compassCanvas.clientWidth, compassCanvas.clientHeight);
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
    zoom.value = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom.value));

    const { x: width, y: height } = getMainCanvasSize();
    if (width === 0 || height === 0) {
      return;
    }

    const halfW = Math.min(WORLD.width / 2, width / (2 * zoom.value));
    const halfH = Math.min(WORLD.height / 2, height / (2 * zoom.value));

    viewX.value = Math.max(halfW, Math.min(WORLD.width - halfW, viewX.value));
    viewY.value = Math.max(halfH, Math.min(WORLD.height - halfH, viewY.value));
  }

  function findNearestAnchor(x: number, y: number, anchors: Anchor[]): Anchor | null {
    let nearest: Anchor | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;

    for (const anchor of anchors) {
      const distance = Math.hypot(x - anchor.center.x, y - anchor.center.y);
      if (distance < nearestDistance) {
        nearest = anchor;
        nearestDistance = distance;
      }
    }

    return nearest;
  }

  function findNearestRecipe(x: number, y: number): PositionedRecipe | null {
    let nearest: PositionedRecipe | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;

    for (const recipe of positionedRecipes.value) {
      const distance = Math.hypot(x - recipe.x, y - recipe.y);
      if (distance < nearestDistance) {
        nearest = recipe;
        nearestDistance = distance;
      }
    }

    return nearest;
  }

  function currentAreaLabel(): string {
    const anchorSet = selectedAnchorSet.value;
    if (!anchorSet) {
      return "アンカーセット未選択";
    }

    const nearestAnchor = findNearestAnchor(viewX.value, viewY.value, anchorSet.anchors);
    const anchorLabel = nearestAnchor?.label ?? "アンカー未確定";

    if (zoomLevel.value === "recipe") {
      const nearestRecipe = findNearestRecipe(viewX.value, viewY.value);
      if (nearestRecipe) {
        return `${anchorSet.label} → ${anchorLabel} 近傍 → ${nearestRecipe.name}`;
      }
    }

    return `${anchorSet.label} → ${anchorLabel} 近傍`;
  }

  function hexToRgba(hex: string, alpha: number): string {
    const normalized = hex.replace("#", "");
    const value = Number.parseInt(normalized, 16);

    const red = (value >> 16) & 255;
    const green = (value >> 8) & 255;
    const blue = value & 255;

    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  function drawBackground(): void {
    if (!ctx || !mainCanvas) {
      return;
    }

    const width = mainCanvas.clientWidth;
    const height = mainCanvas.clientHeight;

    ctx.clearRect(0, 0, width, height);
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#f7f5f0");
    gradient.addColorStop(1, "#f1efe9");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const gridSpacing = 120 * zoom.value;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.03)";
    ctx.lineWidth = 1;

    const offsetX = (-viewX.value * zoom.value) % gridSpacing;
    const offsetY = (-viewY.value * zoom.value) % gridSpacing;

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

  function drawAnchorArea(
    anchor: Anchor,
    alpha: number,
    fontSize: number,
    targetZoom: number,
    pushHitArea = true,
  ): void {
    if (!ctx) {
      return;
    }

    const point = worldToScreen(anchor.center.x, anchor.center.y);
    const scaledRadius = anchor.radius * zoom.value;

    const gradient = ctx.createRadialGradient(
      point.x,
      point.y,
      scaledRadius * 0.15,
      point.x,
      point.y,
      scaledRadius,
    );
    gradient.addColorStop(0, hexToRgba(anchor.color, alpha + 0.12));
    gradient.addColorStop(0.6, hexToRgba(anchor.color, alpha));
    gradient.addColorStop(1, hexToRgba(anchor.color, 0));

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(point.x, point.y, scaledRadius, 0, Math.PI * 2);
    ctx.fill();

    if (fontSize <= 0) {
      return;
    }

    ctx.fillStyle = hexToRgba("#000000", 0.58);
    ctx.font = `600 ${fontSize}px Inter, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(anchor.label, point.x, point.y);

    if (!pushHitArea) {
      return;
    }

    const labelWidth = ctx.measureText(anchor.label).width;
    const paddingX = Math.max(6, fontSize * 0.24);
    const paddingY = Math.max(5, fontSize * 0.26);

    anchorLabelHitAreas.push({
      anchorId: anchor.id,
      label: anchor.label,
      center: anchor.center,
      targetZoom,
      left: point.x - labelWidth / 2 - paddingX,
      right: point.x + labelWidth / 2 + paddingX,
      top: point.y - fontSize / 2 - paddingY,
      bottom: point.y + fontSize / 2 + paddingY,
    });
  }

  function drawLabels(): void {
    anchorLabelHitAreas.length = 0;
    const level = zoomLevel.value;
    const anchorSet = selectedAnchorSet.value;

    if (!anchorSet) {
      return;
    }

    if (level === "overview") {
      anchorSet.anchors.forEach((anchor) => {
        drawAnchorArea(anchor, 0.2, 32, DETAIL_ZOOM_THRESHOLD.overview);
      });
      return;
    }

    if (level === "anchor") {
      anchorSet.anchors.forEach((anchor) => {
        drawAnchorArea(anchor, 0.14, 22, DETAIL_ZOOM_THRESHOLD.anchor);
      });
      return;
    }

    anchorSet.anchors.forEach((anchor) => {
      drawAnchorArea(anchor, 0.08, 14, DETAIL_ZOOM_THRESHOLD.recipe, false);
    });
  }

  function findAnchorLabelHitArea(clientX: number, clientY: number): AnchorLabelHitArea | null {
    const point = getCanvasPoint(clientX, clientY);

    for (let index = anchorLabelHitAreas.length - 1; index >= 0; index -= 1) {
      const area = anchorLabelHitAreas[index];
      if (!area) {
        continue;
      }

      if (
        point.x >= area.left &&
        point.x <= area.right &&
        point.y >= area.top &&
        point.y <= area.bottom
      ) {
        return area;
      }
    }

    return null;
  }

  function zoomToAnchorLabel(area: AnchorLabelHitArea): void {
    const targetZoom = Math.max(zoom.value, area.targetZoom);
    animateTo(area.center.x, area.center.y, targetZoom);
    showToast(`${area.label} を詳細表示`);
  }

  function getVisibleRecipes(): PositionedRecipe[] {
    if (!mainCanvas) {
      return [];
    }

    const pad = 50;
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

  function getPinOpacity(): number {
    if (zoom.value <= PIN_FADE_START_ZOOM) {
      return 0;
    }

    if (zoom.value >= PIN_FADE_FULL_ZOOM) {
      return 1;
    }

    return (zoom.value - PIN_FADE_START_ZOOM) / (PIN_FADE_FULL_ZOOM - PIN_FADE_START_ZOOM);
  }

  function drawPins(): void {
    if (!ctx) {
      return;
    }

    const pinOpacity = getPinOpacity();
    if (pinOpacity <= 0) {
      return;
    }

    const visible = getVisibleRecipes();
    for (const recipe of visible) {
      const point = worldToScreen(recipe.x, recipe.y);
      const hovered = recipe.id === hoveredId.value;
      const selected = recipe.id === selectedId.value;
      const pinSize = selected ? 11 : hovered ? 9 : 8;
      const opacityBoost = selected ? 1 : hovered ? 0.96 : 0.9;
      const finalOpacity = Math.min(1, pinOpacity * opacityBoost);

      ctx.save();
      ctx.globalAlpha = finalOpacity;

      ctx.beginPath();
      ctx.fillStyle = selected ? "#111" : recipe.color;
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

      ctx.fillStyle = "#1b1b1b";
      ctx.font = `${hovered || selected ? 14 : 12}px Inter, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(recipe.name, point.x + 12, point.y - 6);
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

    ctx.strokeStyle = hexToRgba(recipe.color, 0.42);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  function roundRect(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    fill: boolean,
    stroke: boolean,
  ): void {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();

    if (fill) {
      context.fill();
    }

    if (stroke) {
      context.stroke();
    }
  }

  function drawHoverCard(): void {
    if (!ctx || hoveredId.value == null || hoveredId.value === selectedId.value) {
      return;
    }

    const recipe = recipeById.value.get(hoveredId.value);
    if (!recipe || !mainCanvas) {
      return;
    }

    const point = worldToScreen(recipe.x, recipe.y);
    const x = Math.min(mainCanvas.clientWidth - 230, point.x + 16);
    const y = Math.max(12, point.y - 72);

    ctx.fillStyle = "rgba(255,255,255,0.96)";
    roundRect(ctx, x, y, 210, 62, 12, true, false);

    ctx.fillStyle = "#111";
    ctx.font = "600 14px Inter, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(recipe.name, x + 12, y + 10);

    const topScore = Math.round((recipe.similarities[0]?.score ?? 0) * 100);
    ctx.fillStyle = "#666";
    ctx.font = "12px Inter, sans-serif";
    ctx.fillText(`${recipe.dominantAnchorLabel} 類似 ${topScore}%`, x + 12, y + 32);
  }

  function getCanvasPoint(clientX: number, clientY: number): Coordinates {
    if (!mainCanvas) {
      return { x: clientX, y: clientY };
    }

    const rect = mainCanvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  function updateHover(clientX: number, clientY: number): void {
    if (zoomLevel.value !== "recipe") {
      hoveredId.value = null;
      return;
    }

    const point = getCanvasPoint(clientX, clientY);
    let nearest: number | null = null;
    let nearestDistance = 20;

    for (const recipe of getVisibleRecipes()) {
      const recipePoint = worldToScreen(recipe.x, recipe.y);
      const distance = Math.hypot(point.x - recipePoint.x, point.y - recipePoint.y);
      if (distance < nearestDistance) {
        nearest = recipe.id;
        nearestDistance = distance;
      }
    }

    hoveredId.value = nearest;
  }

  function openDetail(recipe: PositionedRecipe): void {
    selectedId.value = recipe.id;
    backTarget.value = {
      x: recipe.x,
      y: recipe.y,
      name: recipe.name,
      zoom: Math.max(zoom.value, 2.2),
    };

    showToast(`${recipe.name} を表示`);
    render();
  }

  function renderMinimap(): void {
    if (!miniCtx || !minimapCanvas || !mainCanvas) {
      return;
    }

    const anchorSet = selectedAnchorSet.value;
    if (!anchorSet) {
      return;
    }

    miniCtx.clearRect(0, 0, minimapCanvas.clientWidth, minimapCanvas.clientHeight);
    miniCtx.fillStyle = "rgba(255,255,255,0.65)";
    miniCtx.fillRect(0, 0, minimapCanvas.clientWidth, minimapCanvas.clientHeight);

    const scaleX = minimapCanvas.clientWidth / WORLD.width;
    const scaleY = minimapCanvas.clientHeight / WORLD.height;

    for (const anchor of anchorSet.anchors) {
      const x = anchor.center.x * scaleX;
      const y = anchor.center.y * scaleY;
      const radius = anchor.radius * scaleX;

      const gradient = miniCtx.createRadialGradient(x, y, radius * 0.1, x, y, radius);
      gradient.addColorStop(0, hexToRgba(anchor.color, 0.34));
      gradient.addColorStop(1, hexToRgba(anchor.color, 0));

      miniCtx.fillStyle = gradient;
      miniCtx.beginPath();
      miniCtx.arc(x, y, radius, 0, Math.PI * 2);
      miniCtx.fill();

      miniCtx.fillStyle = hexToRgba("#000", 0.56);
      miniCtx.font = "11px Inter";
      miniCtx.textAlign = "center";
      miniCtx.fillText(anchor.label, x, y);
    }

    const halfW = mainCanvas.clientWidth / (2 * zoom.value);
    const halfH = mainCanvas.clientHeight / (2 * zoom.value);

    const x = (viewX.value - halfW) * scaleX;
    const y = (viewY.value - halfH) * scaleY;
    const width = halfW * 2 * scaleX;
    const height = halfH * 2 * scaleY;

    miniCtx.strokeStyle = "#111";
    miniCtx.lineWidth = 1.5;
    miniCtx.strokeRect(x, y, width, height);
  }

  function renderCompass(): void {
    const context = compassCtx;
    const canvas = compassCanvas;
    const anchorSet = selectedAnchorSet.value;

    if (!context || !canvas || !anchorSet) {
      return;
    }

    context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

    const anchors = anchorSet.anchors;
    if (anchors.length === 0) {
      return;
    }

    const centerX = canvas.clientWidth / 2;
    const centerY = canvas.clientHeight / 2;
    const innerRadius = 34;
    const outerRadius = 95;
    const maxDistance = 340;

    const bins: Array<Record<string, number>> = Array.from({ length: 8 }, () => {
      const bin: Record<string, number> = {};
      anchors.forEach((anchor) => {
        bin[anchor.id] = 0;
      });
      return bin;
    });

    positionedRecipes.value.forEach((recipe) => {
      const deltaX = recipe.x - viewX.value;
      const deltaY = recipe.y - viewY.value;
      const distance = Math.hypot(deltaX, deltaY);
      if (distance > maxDistance) {
        return;
      }

      const angle = (Math.atan2(deltaY, deltaX) + Math.PI * 2) % (Math.PI * 2);
      const sector = Math.floor(angle / (Math.PI / 4)) % 8;
      const bin = bins[sector];
      if (!bin) {
        return;
      }

      recipe.similarities.slice(0, 3).forEach((similarity) => {
        bin[similarity.anchorId] = (bin[similarity.anchorId] ?? 0) + similarity.score;
      });
    });

    const totals = bins.map((bin) => Object.values(bin).reduce((sum, value) => sum + value, 0));
    const maxTotal = Math.max(1, ...totals);

    for (let sector = 0; sector < 8; sector += 1) {
      const start = -Math.PI / 2 + (sector * Math.PI) / 4 + 0.05;
      const end = -Math.PI / 2 + ((sector + 1) * Math.PI) / 4 - 0.05;
      let currentRadius = innerRadius;

      anchors.forEach((anchor) => {
        const value = bins[sector]?.[anchor.id] ?? 0;
        if (!value) {
          return;
        }

        const thickness = (value / maxTotal) * (outerRadius - innerRadius);
        if (thickness <= 0) {
          return;
        }

        context.beginPath();
        context.fillStyle = anchor.color;
        context.arc(centerX, centerY, currentRadius + thickness, start, end);
        context.arc(centerX, centerY, currentRadius, end, start, true);
        context.closePath();
        context.fill();

        currentRadius += thickness;
      });
    }

    for (let ring = 0; ring < 4; ring += 1) {
      const radius = innerRadius + ((outerRadius - innerRadius) * (ring + 1)) / 4;
      context.strokeStyle = "rgba(0,0,0,0.08)";
      context.beginPath();
      context.arc(centerX, centerY, radius, 0, Math.PI * 2);
      context.stroke();
    }

    for (let index = 0; index < 8; index += 1) {
      const angle = -Math.PI / 2 + (index * Math.PI) / 4;
      context.strokeStyle = "rgba(0,0,0,0.08)";
      context.beginPath();
      context.moveTo(centerX, centerY);
      context.lineTo(
        centerX + Math.cos(angle) * outerRadius,
        centerY + Math.sin(angle) * outerRadius,
      );
      context.stroke();
    }

    context.fillStyle = "#111";
    context.beginPath();
    context.arc(centerX, centerY, innerRadius - 6, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#fff";
    context.font = "600 12px Inter";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("現在地", centerX, centerY);

    const directionLabels = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    directionLabels.forEach((label, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI) / 4;
      context.fillStyle = "#666";
      context.font = "11px Inter";
      context.fillText(
        label,
        centerX + Math.cos(angle) * (outerRadius + 18),
        centerY + Math.sin(angle) * (outerRadius + 18),
      );
    });
  }

  function render(): void {
    if (!ctx) {
      return;
    }

    clampView();
    drawBackground();
    drawLabels();
    drawSelectionPulse();
    drawPins();
    drawHoverCard();
    renderMinimap();
    renderCompass();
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
      const anchorHitArea = findAnchorLabelHitArea(event.clientX, event.clientY);
      if (anchorHitArea) {
        zoomToAnchorLabel(anchorHitArea);
        return;
      }

      updateHover(event.clientX, event.clientY);
      if (hoveredId.value != null) {
        const recipe = recipeById.value.get(hoveredId.value);
        if (recipe) {
          openDetail(recipe);
          animateTo(recipe.x, recipe.y, Math.max(zoom.value, 2.25));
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

  watch(
    selectedAnchorSet,
    (next, previous) => {
      if (!next) {
        return;
      }

      refreshLayout();

      if (previous && previous.id !== next.id) {
        hoveredId.value = null;
        selectedId.value = null;
        backTarget.value = null;
        const center = getAnchorSetCenter(next);
        animateTo(center.x, center.y, 1.15);
        showToast(`${next.label} に切替`);
      } else if (!previous) {
        const center = getAnchorSetCenter(next);
        viewX.value = center.x;
        viewY.value = center.y;
      }

      render();
    },
    { immediate: true },
  );

  return {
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
    render,
    handleMainMouseDown,
    handleWindowMouseMove,
    handleWindowMouseUp,
    handleMainWheel,
    handleMinimapClick,
    goBackToTarget,
    searchAndMove,
  };
}
