import { computed, ref, watch } from "vue";

import {
  WORLD,
  bigClusters,
  generateRecipes,
  roleCategories,
  roleColors,
  tasteCategories,
  tasteColors,
} from "~/composables/useRecipeMapData";
import type { BackTarget, CompassMode, LegendItem, Recipe } from "~/types/recipe-map";

type ZoomLevel = "big" | "mid" | "small" | "recipe";

interface Coordinates {
  x: number;
  y: number;
}

interface ClusterLabelHitArea {
  label: string;
  center: Coordinates;
  targetZoom: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const BREADCRUMB_HINTS: Record<ZoomLevel, string> = {
  big: "大分類クラスタを俯瞰中",
  mid: "中分類クラスタを探索中",
  small: "小分類クラスタを探索中",
  recipe: "ピンをクリックしてレシピ詳細を表示できます",
};

const DETAIL_ZOOM_THRESHOLD: Record<Exclude<ZoomLevel, "recipe">, number> = {
  big: 0.65,
  mid: 1.1,
  small: 1.8,
};

export function useRecipeMap() {
  const recipes = generateRecipes();
  const recipeById = new Map<number, Recipe>(recipes.map((recipe) => [recipe.id, recipe]));

  const viewX = ref(560);
  const viewY = ref(730);
  const zoom = ref(1.45);
  const hoveredId = ref<number | null>(null);
  const selectedId = ref<number | null>(null);
  const searchText = ref("");
  const compassMode = ref<CompassMode>("role");

  const toastText = ref("");
  const toastVisible = ref(false);
  const backTarget = ref<BackTarget | null>(null);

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
  const clusterLabelHitAreas: ClusterLabelHitArea[] = [];

  const zoomLevel = computed<ZoomLevel>(() => {
    if (zoom.value < 0.65) {
      return "big";
    }

    if (zoom.value < 1.1) {
      return "mid";
    }

    if (zoom.value < 1.8) {
      return "small";
    }

    return "recipe";
  });

  const selectedRecipe = computed(() => {
    if (selectedId.value == null) {
      return null;
    }

    return recipeById.get(selectedId.value) ?? null;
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
    const categories = compassMode.value === "role" ? roleCategories : tasteCategories;
    const colorMap = compassMode.value === "role" ? roleColors : tasteColors;

    return categories.map((label) => ({
      label,
      color: colorMap[label] ?? "#888",
    }));
  });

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
    zoom.value = Math.max(0.35, Math.min(3.8, zoom.value));

    const { x: width, y: height } = getMainCanvasSize();
    if (width === 0 || height === 0) {
      return;
    }

    const halfW = Math.min(WORLD.width / 2, width / (2 * zoom.value));
    const halfH = Math.min(WORLD.height / 2, height / (2 * zoom.value));

    viewX.value = Math.max(halfW, Math.min(WORLD.width - halfW, viewX.value));
    viewY.value = Math.max(halfH, Math.min(WORLD.height - halfH, viewY.value));
  }

  function currentAreaLabel(): string {
    const world = { x: viewX.value, y: viewY.value };

    let bestBig: { name: string; distance: number } | null = null;
    let bestMid: { name: string; distance: number } | null = null;
    let bestRecipe: Recipe | null = null;
    let bestRecipeDistance = Number.POSITIVE_INFINITY;

    for (const big of bigClusters) {
      const distance = Math.hypot(world.x - big.center.x, world.y - big.center.y);
      if (!bestBig || distance < bestBig.distance) {
        bestBig = { name: big.name, distance };
      }

      for (const mid of big.mids) {
        const midDistance = Math.hypot(world.x - mid.center.x, world.y - mid.center.y);
        if (!bestMid || midDistance < bestMid.distance) {
          bestMid = { name: mid.name, distance: midDistance };
        }
      }
    }

    for (const recipe of recipes) {
      const distance = Math.hypot(world.x - recipe.x, world.y - recipe.y);
      if (distance < bestRecipeDistance) {
        bestRecipe = recipe;
        bestRecipeDistance = distance;
      }
    }

    const fallbackBig = bestBig?.name ?? "エリア未確定";
    const fallbackMid = bestMid?.name ?? "サブエリア未確定";

    if (zoomLevel.value === "recipe" || zoomLevel.value === "small") {
      const small = bestRecipe?.small ?? "レシピ未確定";
      return `${fallbackBig} → ${fallbackMid} → ${small}`;
    }

    return `${fallbackBig} → ${fallbackMid}`;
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

  function drawClusterArea(
    center: Coordinates,
    radius: number,
    color: string,
    label: string,
    alpha = 0.18,
    fontSize = 28,
    targetZoom = DETAIL_ZOOM_THRESHOLD.small,
  ): void {
    if (!ctx) {
      return;
    }

    const point = worldToScreen(center.x, center.y);
    const scaledRadius = radius * zoom.value;

    const gradient = ctx.createRadialGradient(
      point.x,
      point.y,
      scaledRadius * 0.15,
      point.x,
      point.y,
      scaledRadius,
    );
    gradient.addColorStop(0, hexToRgba(color, alpha + 0.12));
    gradient.addColorStop(0.6, hexToRgba(color, alpha));
    gradient.addColorStop(1, hexToRgba(color, 0));

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(point.x, point.y, scaledRadius, 0, Math.PI * 2);
    ctx.fill();

    if (!label || fontSize <= 0) {
      return;
    }

    ctx.fillStyle = hexToRgba("#000000", 0.55);
    ctx.font = `600 ${fontSize}px Inter, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, point.x, point.y);

    const labelWidth = ctx.measureText(label).width;
    const paddingX = Math.max(6, fontSize * 0.24);
    const paddingY = Math.max(5, fontSize * 0.26);

    clusterLabelHitAreas.push({
      label,
      center,
      targetZoom,
      left: point.x - labelWidth / 2 - paddingX,
      right: point.x + labelWidth / 2 + paddingX,
      top: point.y - fontSize / 2 - paddingY,
      bottom: point.y + fontSize / 2 + paddingY,
    });
  }

  function drawLabels(): void {
    clusterLabelHitAreas.length = 0;
    const level = zoomLevel.value;

    if (level === "big") {
      for (const big of bigClusters) {
        drawClusterArea(
          big.center,
          big.radius,
          big.color,
          big.name,
          0.15,
          34,
          DETAIL_ZOOM_THRESHOLD.big,
        );
      }
      return;
    }

    if (level === "mid") {
      for (const big of bigClusters) {
        drawClusterArea(
          big.center,
          big.radius,
          big.color,
          big.name,
          0.08,
          26,
          DETAIL_ZOOM_THRESHOLD.big,
        );
        for (const mid of big.mids) {
          drawClusterArea(
            mid.center,
            mid.radius,
            big.color,
            mid.name,
            0.18,
            18,
            DETAIL_ZOOM_THRESHOLD.mid,
          );
        }
      }
      return;
    }

    for (const big of bigClusters) {
      drawClusterArea(big.center, big.radius, big.color, "", 0.05, 0);
      for (const mid of big.mids) {
        drawClusterArea(
          mid.center,
          mid.radius,
          big.color,
          mid.name,
          0.12,
          16,
          DETAIL_ZOOM_THRESHOLD.mid,
        );
      }
    }

    const groups = new Map<string, { x: number; y: number; count: number; color: string }>();
    for (const recipe of recipes) {
      const group = groups.get(recipe.small);
      if (group) {
        group.x += recipe.x;
        group.y += recipe.y;
        group.count += 1;
        continue;
      }

      groups.set(recipe.small, {
        x: recipe.x,
        y: recipe.y,
        count: 1,
        color: recipe.color,
      });
    }

    for (const [name, group] of groups.entries()) {
      const center = { x: group.x / group.count, y: group.y / group.count };
      drawClusterArea(
        center,
        70,
        group.color,
        name,
        level === "small" ? 0.16 : 0.08,
        level === "small" ? 14 : 12,
        DETAIL_ZOOM_THRESHOLD.small,
      );
    }
  }

  function findClusterLabelHitArea(clientX: number, clientY: number): ClusterLabelHitArea | null {
    const point = getCanvasPoint(clientX, clientY);

    for (let index = clusterLabelHitAreas.length - 1; index >= 0; index -= 1) {
      const area = clusterLabelHitAreas[index];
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

  function zoomToClusterLabel(area: ClusterLabelHitArea): void {
    const targetZoom = Math.max(zoom.value, area.targetZoom);
    animateTo(area.center.x, area.center.y, targetZoom);
    showToast(`${area.label} を詳細表示`);
  }

  function getVisibleRecipes(): Recipe[] {
    if (!mainCanvas) {
      return [];
    }

    const pad = 50;
    const topLeft = screenToWorld(-pad, -pad);
    const bottomRight = screenToWorld(mainCanvas.clientWidth + pad, mainCanvas.clientHeight + pad);

    return recipes.filter(
      (recipe) =>
        recipe.x >= topLeft.x &&
        recipe.x <= bottomRight.x &&
        recipe.y >= topLeft.y &&
        recipe.y <= bottomRight.y,
    );
  }

  function drawPins(): void {
    if (!ctx || zoomLevel.value !== "recipe") {
      return;
    }

    const visible = getVisibleRecipes();
    for (const recipe of visible) {
      const point = worldToScreen(recipe.x, recipe.y);
      const hovered = recipe.id === hoveredId.value;
      const selected = recipe.id === selectedId.value;
      const pinSize = selected ? 11 : hovered ? 9 : 8;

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
    }
  }

  function drawSelectionPulse(): void {
    if (!ctx || selectedId.value == null) {
      return;
    }

    const recipe = recipeById.get(selectedId.value);
    if (!recipe) {
      return;
    }

    const point = worldToScreen(recipe.x, recipe.y);
    const phase = import.meta.client ? window.performance.now() / 900 : 0;
    const radius = 16 + ((Math.sin(phase * Math.PI * 2) + 1) / 2) * 8;

    ctx.strokeStyle = hexToRgba(recipe.color, 0.4);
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

    const recipe = recipeById.get(hoveredId.value);
    if (!recipe || !mainCanvas) {
      return;
    }

    const point = worldToScreen(recipe.x, recipe.y);
    const x = Math.min(mainCanvas.clientWidth - 210, point.x + 16);
    const y = Math.max(12, point.y - 72);

    ctx.fillStyle = "rgba(255,255,255,0.96)";
    roundRect(ctx, x, y, 190, 60, 12, true, false);

    ctx.fillStyle = "#111";
    ctx.font = "600 14px Inter, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(recipe.name, x + 12, y + 10);

    ctx.fillStyle = "#666";
    ctx.font = "12px Inter, sans-serif";
    ctx.fillText(`${recipe.big} / ${recipe.mid.replace("近傍", "")}`, x + 12, y + 32);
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

  function openDetail(recipe: Recipe): void {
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

    miniCtx.clearRect(0, 0, minimapCanvas.clientWidth, minimapCanvas.clientHeight);
    miniCtx.fillStyle = "rgba(255,255,255,0.65)";
    miniCtx.fillRect(0, 0, minimapCanvas.clientWidth, minimapCanvas.clientHeight);

    const scaleX = minimapCanvas.clientWidth / WORLD.width;
    const scaleY = minimapCanvas.clientHeight / WORLD.height;

    for (const big of bigClusters) {
      const x = big.center.x * scaleX;
      const y = big.center.y * scaleY;
      const radius = big.radius * scaleX;

      const gradient = miniCtx.createRadialGradient(x, y, radius * 0.1, x, y, radius);
      gradient.addColorStop(0, hexToRgba(big.color, 0.36));
      gradient.addColorStop(1, hexToRgba(big.color, 0));

      miniCtx.fillStyle = gradient;
      miniCtx.beginPath();
      miniCtx.arc(x, y, radius, 0, Math.PI * 2);
      miniCtx.fill();

      miniCtx.fillStyle = hexToRgba("#000", 0.55);
      miniCtx.font = "11px Inter";
      miniCtx.textAlign = "center";
      miniCtx.fillText(big.name.replace("圏", ""), x, y);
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

    if (!context || !canvas) {
      return;
    }

    context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

    const categories = compassMode.value === "role" ? roleCategories : tasteCategories;
    const colorMap = compassMode.value === "role" ? roleColors : tasteColors;

    const centerX = canvas.clientWidth / 2;
    const centerY = canvas.clientHeight / 2;
    const innerRadius = 34;
    const outerRadius = 95;
    const maxDistance = 320;

    const bins: Array<Record<string, number>> = Array.from({ length: 8 }, () => {
      const bin: Record<string, number> = {};
      categories.forEach((category) => {
        bin[category] = 0;
      });
      return bin;
    });

    recipes.forEach((recipe) => {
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

      if (compassMode.value === "role") {
        bin[recipe.role] = (bin[recipe.role] ?? 0) + 1;
        return;
      }

      recipe.tastes.forEach((taste) => {
        bin[taste] = (bin[taste] ?? 0) + 1;
      });
    });

    const totals = bins.map((bin) => Object.values(bin).reduce((sum, value) => sum + value, 0));
    const maxTotal = Math.max(1, ...totals);

    for (let sector = 0; sector < 8; sector += 1) {
      const start = -Math.PI / 2 + (sector * Math.PI) / 4 + 0.05;
      const end = -Math.PI / 2 + ((sector + 1) * Math.PI) / 4 - 0.05;
      let currentRadius = innerRadius;

      categories.forEach((category) => {
        const value = bins[sector]?.[category] ?? 0;
        if (!value) {
          return;
        }

        const thickness = (value / maxTotal) * (outerRadius - innerRadius);

        context.beginPath();
        context.fillStyle = colorMap[category] ?? "#999";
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
      const clusterHitArea = findClusterLabelHitArea(event.clientX, event.clientY);
      if (clusterHitArea) {
        zoomToClusterLabel(clusterHitArea);
        return;
      }

      updateHover(event.clientX, event.clientY);
      if (hoveredId.value != null) {
        const recipe = recipeById.get(hoveredId.value);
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

    const found = recipes.find((recipe) => recipe.name.includes(query));
    if (!found) {
      showToast("一致するレシピが見つかりません");
      return;
    }

    openDetail(found);
    animateTo(found.x, found.y, 2.3);
  }

  watch(compassMode, () => {
    render();
  });

  return {
    breadcrumbsValue,
    breadcrumbsHint,
    searchText,
    compassMode,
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
