'use client';

import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import type {
  Application,
  CanvasSource,
  Container,
  Graphics,
  Sprite,
  Text,
  Texture,
} from 'pixi.js';
import {
  cpColor,
  TUNNEL_FIELD_BOUNDS,
  TUNNEL_FIELD_COLS,
  TUNNEL_FIELD_ROWS,
} from '@/engine/aero/field';
import type { PanelSolution } from '@/engine/aero/panel';
import type { TunnelDerivedResponse } from '@/workers/tunnelWorker';
import type { Vec2 } from '@/engine/types';

const DEG = 180 / Math.PI;
const ALPHA_MIN = -8;
const ALPHA_MAX = 18;
const FLAP_MIN = -12;
const FLAP_MAX = 28;
const HANDLE_HIT_PX = 18;
const EMPTY_STREAMLINES: Vec2[][] = [];

interface ViewState {
  zoom: number;
  panX: number;
  panY: number;
}

interface ParticlePath {
  points: Vec2[];
  cumulative: number[];
  total: number;
}

interface Scene {
  PIXI: typeof import('pixi.js');
  app: Application;
  world: Container;
  grid: Graphics;
  vortices: Graphics;
  stream: Graphics;
  arrows: Graphics;
  body: Graphics;
  surface: Graphics;
  forces: Graphics;
  handles: Graphics;
  particles: Graphics;
  fieldSprite: Sprite;
  fieldTexture: Texture | null;
  fieldSource: CanvasSource | null;
  fieldCanvas: HTMLCanvasElement | null;
  fieldDims: string;
  fieldKey: Uint8ClampedArray | null;
  particlePaths: ParticlePath[];
  streamKey: Vec2[][] | null;
  liftLabel: Text;
  dragLabel: Text;
  cpLabel: Text;
  cgLabel: Text;
  alphaLabel: Text;
}

interface Latest {
  solution: PanelSolution;
  contour: Vec2[];
  alphaRad: number;
  flapRad: number;
  cgFraction: number;
  hingeBody: Vec2;
  flapKnobBody: Vec2;
  dragCoefficient: number;
  showPressure: boolean;
  showStreamlines: boolean;
  showForces: boolean;
  separated: boolean;
}

interface HandlePositions {
  alpha?: Vec2;
  alphaRingRadius?: number;
  cg?: Vec2;
  flap?: Vec2;
}

type DragMode = 'alpha' | 'cg' | 'flap' | 'pan' | null;

export interface WindTunnelStageProps extends Latest {
  onAlphaChange: (degrees: number) => void;
  onCgChange: (fraction: number) => void;
  onFlapChange: (degrees: number) => void;
  /** Locked handles stay inert while their mission control is closed. */
  alphaEnabled?: boolean;
  cgEnabled?: boolean;
  flapEnabled?: boolean;
  resetSignal: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Explicit polygon so small screen-space handles stay round instead of tessellating to diamonds. */
function circlePoints(
  cx: number,
  cy: number,
  radius: number,
  segments = 28
): number[] {
  const points: number[] = [];
  for (let i = 0; i < segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
    points.push(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  return points;
}

function bodyToWorld(point: Vec2, alphaRad: number): Vec2 {
  const cos = Math.cos(alphaRad);
  const sin = Math.sin(alphaRad);
  const lx = point.x - 0.25;
  return { x: lx * cos + point.y * sin, y: -lx * sin + point.y * cos };
}

function buildParticlePaths(streamlines: Vec2[][]): ParticlePath[] {
  const paths: ParticlePath[] = [];
  for (const points of streamlines) {
    if (points.length < 2) continue;
    const cumulative = [0];
    let total = 0;
    for (let i = 1; i < points.length; i += 1) {
      total += Math.hypot(
        points[i].x - points[i - 1].x,
        points[i].y - points[i - 1].y
      );
      cumulative.push(total);
    }
    if (total > 0.05) paths.push({ points, cumulative, total });
  }
  return paths;
}

function pointAlong(path: ParticlePath, fraction: number): Vec2 {
  const target = fraction * path.total;
  let low = 0;
  let high = path.cumulative.length - 1;
  while (low + 1 < high) {
    const mid = (low + high) >> 1;
    if (path.cumulative[mid] <= target) low = mid;
    else high = mid;
  }
  const span = path.cumulative[high] - path.cumulative[low] || 1;
  const t = (target - path.cumulative[low]) / span;
  return {
    x: path.points[low].x + (path.points[high].x - path.points[low].x) * t,
    y: path.points[low].y + (path.points[high].y - path.points[low].y) * t,
  };
}

function drawArrow(
  graphics: Graphics,
  from: Vec2,
  to: Vec2,
  color: number,
  width: number
): void {
  graphics
    .moveTo(from.x, -from.y)
    .lineTo(to.x, -to.y)
    .stroke({ width, color, alpha: 0.95 });

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const base = { x: to.x - ux * length * 0.22, y: to.y - uy * length * 0.22 };
  const nx = -uy * length * 0.09;
  const ny = ux * length * 0.09;

  graphics
    .poly([
      to.x,
      -to.y,
      base.x + nx,
      -(base.y + ny),
      base.x - nx,
      -(base.y - ny),
    ])
    .fill({ color, alpha: 0.95 });
}

function makeLabel(
  PIXI: typeof import('pixi.js'),
  text: string,
  color: number
): Text {
  return new PIXI.Text({
    text,
    style: {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: 10,
      fill: color,
    },
  });
}

export default function WindTunnelStage(props: WindTunnelStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLSpanElement | null>(null);
  const [renderer, setRenderer] = useState({
    status: 'initializing' as 'initializing' | 'online' | 'failed',
    fps: 0,
    resolution: 1,
  });
  const [field, setField] = useState<{
    status: 'idle' | 'loading' | 'ready' | 'failed';
    cols: number;
    rows: number;
    minCp: number;
    maxCp: number;
  }>({ status: 'idle', cols: 0, rows: 0, minCp: 0, maxCp: 0 });

  const viewRef = useRef<ViewState>({ zoom: 1, panX: 0, panY: 0 });
  const baseScaleRef = useRef(180);
  const handlesRef = useRef<HandlePositions>({});
  const latestRef = useRef<Latest>(props);
  const callbacksRef = useRef({
    onAlphaChange: props.onAlphaChange,
    onCgChange: props.onCgChange,
    onFlapChange: props.onFlapChange,
    alphaEnabled: props.alphaEnabled ?? true,
    cgEnabled: props.cgEnabled ?? true,
    flapEnabled: props.flapEnabled ?? true,
  });
  const drawRef = useRef<(() => void) | null>(null);
  const sendRef = useRef<(() => void) | null>(null);
  const viewActionRef = useRef<(action: 'in' | 'out' | 'reset') => void>(
    () => {}
  );

  latestRef.current = {
    solution: props.solution,
    contour: props.contour,
    alphaRad: props.alphaRad,
    flapRad: props.flapRad,
    cgFraction: props.cgFraction,
    hingeBody: props.hingeBody,
    flapKnobBody: props.flapKnobBody,
    dragCoefficient: props.dragCoefficient,
    showPressure: props.showPressure,
    showStreamlines: props.showStreamlines,
    showForces: props.showForces,
    separated: props.separated,
  };
  callbacksRef.current = {
    onAlphaChange: props.onAlphaChange,
    onCgChange: props.onCgChange,
    onFlapChange: props.onFlapChange,
    alphaEnabled: props.alphaEnabled ?? true,
    cgEnabled: props.cgEnabled ?? true,
    flapEnabled: props.flapEnabled ?? true,
  };

  useEffect(() => {
    drawRef.current?.();
  }, [
    props.solution,
    props.contour,
    props.alphaRad,
    props.flapRad,
    props.cgFraction,
    props.hingeBody,
    props.flapKnobBody,
    props.dragCoefficient,
    props.showPressure,
    props.showStreamlines,
    props.showForces,
    props.separated,
  ]);

  useEffect(() => {
    sendRef.current?.();
  }, [
    props.contour,
    props.solution.speedMps,
    props.showPressure,
    props.showStreamlines,
  ]);

  useEffect(() => {
    viewRef.current = { zoom: 1, panX: 0, panY: 0 };
    drawRef.current?.();
  }, [props.resetSignal]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let app: Application | undefined;
    let observer: ResizeObserver | undefined;
    let scene: Scene | undefined;
    let raf = 0;
    let dragging: DragMode = null;
    let lastPointer = { x: 0, y: 0 };
    let phase = 0;
    let derived: TunnelDerivedResponse | null = null;
    let requestCounter = 0;
    let fieldTimer = 0;
    const cleanups: Array<() => void> = [];

    const boot = async () => {
      try {
        const PIXI = await import('pixi.js');
        if (disposed) return;

        const instance = new PIXI.Application();
        await instance.init({
          resizeTo: host,
          backgroundAlpha: 0,
          antialias: true,
          autoDensity: true,
          resolution: Math.min(2, window.devicePixelRatio || 1),
          preference: 'webgl',
        });

        if (disposed) {
          instance.destroy(true, { children: true, texture: true });
          return;
        }

        app = instance;
        instance.canvas.style.display = 'block';
        instance.canvas.style.width = '100%';
        instance.canvas.style.height = '100%';
        host.appendChild(instance.canvas as HTMLCanvasElement);

        const world = new PIXI.Container();
        const grid = new PIXI.Graphics();
        const fieldSprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
        const vortices = new PIXI.Graphics();
        const stream = new PIXI.Graphics();
        const arrows = new PIXI.Graphics();
        const body = new PIXI.Graphics();
        const surface = new PIXI.Graphics();
        const forces = new PIXI.Graphics();
        const handles = new PIXI.Graphics();
        const particles = new PIXI.Graphics();
        const liftLabel = makeLabel(PIXI, 'L', 0x46e3c2);
        const dragLabel = makeLabel(PIXI, 'D', 0xffc266);
        const cpLabel = makeLabel(PIXI, 'CP', 0x6fb2ff);
        const cgLabel = makeLabel(PIXI, 'CG', 0xff8fab);
        const alphaLabel = makeLabel(PIXI, 'α', 0x46e3c2);

        for (const label of [liftLabel, dragLabel, cpLabel, cgLabel, alphaLabel]) {
          label.anchor.set(0.5);
          label.visible = false;
        }

        fieldSprite.alpha = 0.96;
        world.addChild(
          grid,
          fieldSprite,
          vortices,
          stream,
          arrows,
          body,
          surface,
          forces,
          handles,
          particles,
          liftLabel,
          dragLabel,
          cpLabel,
          cgLabel,
          alphaLabel
        );
        instance.stage.addChild(world);

        scene = {
          PIXI,
          app: instance,
          world,
          grid,
          vortices,
          stream,
          arrows,
          body,
          surface,
          forces,
          handles,
          particles,
          fieldSprite,
          fieldTexture: null,
          fieldSource: null,
          fieldCanvas: null,
          fieldDims: '',
          fieldKey: null,
          particlePaths: [],
          streamKey: null,
          liftLabel,
          dragLabel,
          cpLabel,
          cgLabel,
          alphaLabel,
        };
        const active = scene;

        const width = () => instance.screen.width;
        const height = () => instance.screen.height;
        const coarse = window.matchMedia('(pointer: coarse)').matches;
        const hitPx = coarse ? 28 : HANDLE_HIT_PX;
        const reduceMotion = window.matchMedia(
          '(prefers-reduced-motion: reduce)'
        ).matches;

        const screenToWorld = (sx: number, sy: number, scale: number): Vec2 => {
          const view = viewRef.current;
          return {
            x: (sx - width() / 2 - view.panX) / scale,
            y: -(sy - height() / 2 - view.panY) / scale,
          };
        };

        const project = (point: Vec2, scale: number): Vec2 => {
          const view = viewRef.current;
          return {
            x: width() / 2 + view.panX + point.x * scale,
            y: height() / 2 + view.panY - point.y * scale,
          };
        };

        const ensureFieldTexture = (data: TunnelDerivedResponse): boolean => {
          if (!data.pixels) return false;
          const dims = `${data.cols}x${data.rows}`;
          if (active.fieldDims !== dims) {
            const canvas = document.createElement('canvas');
            canvas.width = data.cols;
            canvas.height = data.rows;
            const source = new PIXI.CanvasSource({
              resource: canvas,
              width: data.cols,
              height: data.rows,
              resolution: 1,
            });
            const texture = new PIXI.Texture({ source });
            active.fieldTexture?.destroy(true);
            active.fieldSprite.texture = texture;
            active.fieldTexture = texture;
            active.fieldSource = source;
            active.fieldCanvas = canvas;
            active.fieldDims = dims;
            active.fieldKey = null;
          }

          if (
            active.fieldKey !== data.pixels &&
            active.fieldCanvas &&
            active.fieldSource
          ) {
            const context = active.fieldCanvas.getContext('2d');
            if (context) {
              const image = new ImageData(data.cols, data.rows);
              image.data.set(data.pixels);
              context.putImageData(image, 0, 0);
              active.fieldSource.update();
            }
            active.fieldKey = data.pixels;
          }
          return true;
        };

        const draw = () => {
          if (disposed) return;
          const latest = latestRef.current;
          const view = viewRef.current;
          const w = width();
          const h = height();
          const base = Math.max(
            1,
            Math.min((w - 28) / 4.25, (h - 28) / 2.35)
          );
          baseScaleRef.current = base;
          const scale = base * view.zoom;
          const handleScale = coarse ? 1.35 : 1;

          active.world.scale.set(scale);
          active.world.position.set(w / 2 + view.panX, h / 2 + view.panY);

          const left = (-w / 2 - view.panX) / scale;
          const right = (w / 2 - view.panX) / scale;
          const top = (h / 2 + view.panY) / scale;
          const bottom = (view.panY - h / 2) / scale;

          active.grid.clear();
          const minor = scale * 0.1 >= 8 ? 0.1 : scale * 0.5 >= 8 ? 0.5 : 1;
          active.grid
            .moveTo(left, -top)
            .lineTo(right, -top)
            .moveTo(left, -bottom)
            .lineTo(right, -bottom);

          for (let x = Math.ceil(left / minor) * minor; x <= right; x += minor) {
            const major = Math.abs(x / 0.5 - Math.round(x / 0.5)) < 1e-6;
            active.grid
              .moveTo(x, -top)
              .lineTo(x, -bottom)
              .stroke({
                width: (major ? 1 : 0.7) / scale,
                color: major ? 0x1f3450 : 0x111e30,
                alpha: major ? 0.7 : 0.55,
              });
          }
          for (let y = Math.ceil(bottom / minor) * minor; y <= top; y += minor) {
            const major = Math.abs(y / 0.5 - Math.round(y / 0.5)) < 1e-6;
            active.grid
              .moveTo(left, -y)
              .lineTo(right, -y)
              .stroke({
                width: (major ? 1 : 0.7) / scale,
                color: major ? 0x1f3450 : 0x111e30,
                alpha: major ? 0.7 : 0.55,
              });
          }

          active.grid
            .moveTo(left, 0)
            .lineTo(right, 0)
            .stroke({ width: 1.1 / scale, color: 0x2a4561, alpha: 0.75 });

          const tunnel = derived?.bounds ?? TUNNEL_FIELD_BOUNDS;
          active.grid
            .rect(
              tunnel.minX,
              -tunnel.maxY,
              tunnel.maxX - tunnel.minX,
              tunnel.maxY - tunnel.minY
            )
            .stroke({ width: 1 / scale, color: 0x2c536e, alpha: 0.55 });

          const tick = 0.09;
          for (const [x, y, dx, dy] of [
            [tunnel.minX, tunnel.maxY, 1, -1],
            [tunnel.maxX, tunnel.maxY, -1, -1],
            [tunnel.minX, tunnel.minY, 1, 1],
            [tunnel.maxX, tunnel.minY, -1, 1],
          ] as const) {
            active.grid
              .moveTo(x, -y + dy * tick)
              .lineTo(x, -y)
              .lineTo(x + dx * tick, -y)
              .stroke({ width: 1.5 / scale, color: 0x46e3c2, alpha: 0.5 });
          }

          if (derived && latest.showPressure && ensureFieldTexture(derived)) {
            active.fieldSprite.visible = true;
            active.fieldSprite.position.set(tunnel.minX, -tunnel.maxY);
            active.fieldSprite.width = tunnel.maxX - tunnel.minX;
            active.fieldSprite.height = tunnel.maxY - tunnel.minY;
          } else {
            active.fieldSprite.visible = false;
          }

          const streamlines = derived?.streamlines ?? EMPTY_STREAMLINES;
          active.stream.clear();
          active.arrows.clear();
          if (latest.showStreamlines) {
            for (const line of streamlines) {
              if (line.length < 2) continue;
              active.stream.moveTo(line[0].x, -line[0].y);
              for (let i = 1; i < line.length; i += 1) {
                active.stream.lineTo(line[i].x, -line[i].y);
              }
              active.stream.stroke({
                width: 1.15 / scale,
                color: 0x86d8ff,
                alpha: 0.34,
              });

              for (const fraction of [0.4, 0.74]) {
                const index = Math.floor(fraction * (line.length - 1));
                const a = line[Math.max(0, index - 2)];
                const b = line[Math.min(line.length - 1, index + 2)];
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const length = Math.hypot(dx, dy) || 1;
                const ux = dx / length;
                const uy = dy / length;
                const tip = line[index];
                const base = { x: tip.x - ux * 0.055, y: tip.y - uy * 0.055 };
                const nx = -uy * 0.024;
                const ny = ux * 0.024;
                active.arrows
                  .poly([
                    tip.x,
                    -tip.y,
                    base.x + nx,
                    -(base.y + ny),
                    base.x - nx,
                    -(base.y - ny),
                  ])
                  .fill({ color: 0x9be7ff, alpha: 0.5 });
              }
            }
          }

          if (derived && active.streamKey !== derived.streamlines) {
            active.particlePaths = latest.showStreamlines
              ? buildParticlePaths(derived.streamlines)
              : [];
            active.streamKey = derived.streamlines;
          }

          active.body.clear();
          const outline: number[] = [];
          for (const point of latest.contour) outline.push(point.x, -point.y);
          active.body
            .poly(outline)
            .fill({ color: 0x060b12, alpha: 0.98 })
            .stroke({ width: 1.2 / scale, color: 0x27415c, alpha: 0.95 });

          active.surface.clear();
          for (let i = 0; i < latest.solution.cp.length; i += 1) {
            const a = latest.contour[i];
            const b = latest.contour[i + 1];
            if (!a || !b) continue;
            const [r, g, blue] = cpColor(latest.solution.cp[i]);
            active.surface
              .moveTo(a.x, -a.y)
              .lineTo(b.x, -b.y)
              .stroke({
                width: 2.6 / scale,
                color: (r << 16) | (g << 8) | blue,
                alpha: 0.96,
              });
          }

          active.vortices.clear();
          if (latest.separated) {
            for (let i = 0; i < 3; i += 1) {
              const center = bodyToWorld(
                { x: 0.42 + i * 0.13, y: 0.16 + i * 0.02 },
                latest.alphaRad
              );
              active.vortices.moveTo(center.x + 0.01, -center.y);
              for (let s = 0; s <= 70; s += 1) {
                const angle = (s / 70) * Math.PI * 5 + i * 1.7;
                const radius = 0.012 + (s / 70) * (0.07 + i * 0.012);
                active.vortices.lineTo(
                  center.x + Math.cos(angle) * radius,
                  -(center.y + Math.sin(angle) * radius)
                );
              }
              active.vortices.stroke({
                width: 1 / scale,
                color: i === 1 ? 0xff6b81 : 0xffc266,
                alpha: 0.5,
              });
            }
          }

          active.forces.clear();
          active.liftLabel.visible = false;
          active.dragLabel.visible = false;
          if (latest.showForces) {
            const liftSign = latest.solution.cl >= 0 ? 1 : -1;
            const liftLength =
              liftSign *
              0.55 *
              clamp(Math.abs(latest.solution.cl) / 0.9, 0.12, 1.2);
            const dragLength =
              0.22 + Math.min(0.45, Math.max(0, latest.dragCoefficient) * 10);
            drawArrow(
              active.forces,
              { x: 0, y: 0 },
              { x: 0, y: liftLength },
              0x46e3c2,
              1.7 / scale
            );
            drawArrow(
              active.forces,
              { x: 0, y: 0 },
              { x: dragLength, y: 0 },
              0xffc266,
              1.7 / scale
            );

            active.liftLabel.visible = true;
            active.liftLabel.position.set(10 / scale, -liftLength - liftSign * 12 / scale);
            active.liftLabel.scale.set(1 / scale);
            active.dragLabel.visible = true;
            active.dragLabel.position.set(dragLength + 12 / scale, 10 / scale);
            active.dragLabel.scale.set(1 / scale);
          }

          active.handles.clear();
          active.cpLabel.visible = false;
          active.cgLabel.visible = false;
          active.alphaLabel.visible = false;
          const positions: HandlePositions = {};

          const cpFraction = Number.isFinite(latest.solution.centerOfPressureFraction)
            ? latest.solution.centerOfPressureFraction
            : 0.25;
          const cpWorld = bodyToWorld({ x: cpFraction, y: 0 }, latest.alphaRad);
          const cpRadius = 0.045 * handleScale;
          active.handles
            .poly(circlePoints(cpWorld.x, -cpWorld.y, cpRadius, 32))
            .stroke({ width: 1.4 / scale, color: 0x6fb2ff, alpha: 0.9 })
            .moveTo(cpWorld.x - cpRadius * 1.55, -cpWorld.y)
            .lineTo(cpWorld.x + cpRadius * 1.55, -cpWorld.y)
            .moveTo(cpWorld.x, -cpWorld.y - cpRadius * 1.55)
            .lineTo(cpWorld.x, -cpWorld.y + cpRadius * 1.55)
            .stroke({ width: 1 / scale, color: 0x6fb2ff, alpha: 0.8 });
          active.cpLabel.text = `CP ${(cpFraction * 100).toFixed(1)}%`;
          active.cpLabel.visible = true;
          active.cpLabel.anchor.set(0, 0.5);
          active.cpLabel.position.set(
            cpWorld.x + 12 / scale,
            -cpWorld.y - 14 / scale
          );
          active.cpLabel.scale.set(1 / scale);

          const cgWorld = bodyToWorld({ x: latest.cgFraction, y: 0 }, latest.alphaRad);
          const cgSize = 0.045 * handleScale;
          active.handles
            .poly([
              cgWorld.x,
              -cgWorld.y - cgSize,
              cgWorld.x + cgSize,
              -cgWorld.y,
              cgWorld.x,
              -cgWorld.y + cgSize,
              cgWorld.x - cgSize,
              -cgWorld.y,
            ])
            .fill({ color: 0xff8fab, alpha: 0.95 })
            .stroke({ width: 1 / scale, color: 0x0a111c, alpha: 0.9 });
          positions.cg = project(cgWorld, scale);
          active.cgLabel.text = `CG ${(latest.cgFraction * 100).toFixed(1)}%`;
          active.cgLabel.visible = true;
          active.cgLabel.anchor.set(1, 0.5);
          active.cgLabel.position.set(
            cgWorld.x - 12 / scale,
            -cgWorld.y + 16 / scale
          );
          active.cgLabel.scale.set(1 / scale);

          const alphaAngle = Math.PI / 2 + latest.alphaRad;
          const radius = 0.94;
          active.handles
            .poly(circlePoints(0, 0, radius, 64))
            .stroke({ width: 1.2 / scale, color: 0x46e3c2, alpha: 0.22 });

          const arcSteps = Math.max(
            2,
            Math.ceil(Math.abs(latest.alphaRad) / (Math.PI / 36))
          );
          active.handles.moveTo(
            Math.cos(Math.PI / 2) * radius,
            -Math.sin(Math.PI / 2) * radius
          );
          for (let i = 1; i <= arcSteps; i += 1) {
            const angle =
              Math.PI / 2 + (latest.alphaRad * i) / arcSteps;
            active.handles.lineTo(
              Math.cos(angle) * radius,
              -Math.sin(angle) * radius
            );
          }
          active.handles.stroke({
            width: 2.2 / scale,
            color: 0x46e3c2,
            alpha: 0.9,
          });
          active.handles
            .moveTo(0, -radius - 0.035)
            .lineTo(0, -radius + 0.035)
            .stroke({ width: 1 / scale, color: 0x46e3c2, alpha: 0.8 });

          const alphaKnob = {
            x: Math.cos(alphaAngle) * radius,
            y: Math.sin(alphaAngle) * radius,
          };
          active.handles
            .poly(
              circlePoints(
                alphaKnob.x,
                -alphaKnob.y,
                0.055 * handleScale,
                24
              )
            )
            .fill({ color: 0x46e3c2, alpha: 0.95 })
            .stroke({ width: 1.5 / scale, color: 0x04070d, alpha: 0.9 });
          positions.alpha = project(alphaKnob, scale);
          positions.alphaRingRadius = radius;
          active.alphaLabel.text = `α ${(latest.alphaRad * DEG).toFixed(1)}°`;
          active.alphaLabel.visible = true;
          active.alphaLabel.position.set(
            Math.cos(alphaAngle) * 1.12,
            -Math.sin(alphaAngle) * 1.12
          );
          active.alphaLabel.scale.set(1 / scale);

          const hingeWorld = bodyToWorld(latest.hingeBody, latest.alphaRad);
          const knobWorld = bodyToWorld(latest.flapKnobBody, latest.alphaRad);
          active.handles
            .moveTo(hingeWorld.x, -hingeWorld.y)
            .lineTo(knobWorld.x, -knobWorld.y)
            .stroke({ width: 1.2 / scale, color: 0xffc266, alpha: 0.65 });
          active.handles
            .poly(
              circlePoints(
                hingeWorld.x,
                -hingeWorld.y,
                0.022 * handleScale,
                16
              )
            )
            .fill({ color: 0x0a111c, alpha: 1 })
            .stroke({ width: 1 / scale, color: 0xffc266, alpha: 0.8 });
          active.handles
            .poly(
              circlePoints(
                knobWorld.x,
                -knobWorld.y,
                0.04 * handleScale,
                24
              )
            )
            .fill({ color: 0xffc266, alpha: 0.92 })
            .stroke({ width: 1.2 / scale, color: 0x04070d, alpha: 0.9 });
          positions.flap = project(knobWorld, scale);

          handlesRef.current = positions;
        };

        const scheduleDraw = () => {
          if (raf || disposed) return;
          raf = requestAnimationFrame(() => {
            raf = 0;
            draw();
          });
        };

        drawRef.current = scheduleDraw;
        viewActionRef.current = (action) => {
          const view = viewRef.current;
          if (action === 'reset') {
            viewRef.current = { zoom: 1, panX: 0, panY: 0 };
          } else {
            view.zoom = clamp(
              view.zoom * (action === 'in' ? 1.22 : 0.82),
              0.55,
              3.4
            );
          }
          scheduleDraw();
        };

        try {
          const worker = new Worker(
            new URL('../../workers/tunnelWorker.ts', import.meta.url),
            { type: 'module' }
          );
          worker.onmessage = (event: MessageEvent<TunnelDerivedResponse>) => {
            if (disposed) return;
            const data = event.data;
            if (data.id !== requestCounter) return;
            if (data.error) {
              console.error('[AeroForge] field worker error', data.error);
              setField((prev) => ({ ...prev, status: 'failed' }));
              return;
            }
            derived = data;
            setField({
              status: 'ready',
              cols: data.cols,
              rows: data.rows,
              minCp: data.minCp,
              maxCp: data.maxCp,
            });
            scheduleDraw();
          };
          worker.onerror = (event) => {
            console.error('[AeroForge] field worker failed', event);
            setField((prev) => ({ ...prev, status: 'failed' }));
          };
          cleanups.push(() => {
            window.clearTimeout(fieldTimer);
            worker.terminate();
            sendRef.current = null;
          });

          sendRef.current = () => {
            const latest = latestRef.current;
            window.clearTimeout(fieldTimer);
            if (!latest.showPressure && !latest.showStreamlines) {
              setField((prev) =>
                prev.status === 'idle' ? prev : { ...prev, status: 'idle' }
              );
              return;
            }

            requestCounter += 1;
            const request = {
              id: requestCounter,
              contour: latest.contour,
              speedMps: latest.solution.speedMps,
              pressure: latest.showPressure,
              streamlines: latest.showStreamlines,
              cols: TUNNEL_FIELD_COLS,
              rows: TUNNEL_FIELD_ROWS,
              lineCount: 16,
            };
            setField((prev) => ({
              ...prev,
              status: 'loading',
              cols: TUNNEL_FIELD_COLS,
              rows: TUNNEL_FIELD_ROWS,
            }));
            fieldTimer = window.setTimeout(() => {
              if (!disposed) worker.postMessage(request);
            }, 30);
          };
          sendRef.current();
        } catch (error) {
          console.error(
            '[AeroForge] field worker unavailable; rendering surface only',
            error
          );
          sendRef.current = null;
        }

        const drawParticles = () => {
          if (disposed) return;
          const latest = latestRef.current;
          if (!latest.showStreamlines || active.particlePaths.length === 0) {
            active.particles.clear();
            return;
          }
          const scale = baseScaleRef.current * viewRef.current.zoom;
          active.particles.clear();
          for (let i = 0; i < active.particlePaths.length; i += 1) {
            const path = active.particlePaths[i];
            for (let k = 0; k < 2; k += 1) {
              const fraction = (phase + k * 0.5 + i * 0.017) % 1;
              const point = pointAlong(path, fraction);
              active.particles
                .poly(
                  circlePoints(
                    point.x,
                    -point.y,
                    Math.max(0.6 / scale, 0.012),
                    8
                  )
                )
                .fill({ color: 0xd9fbff, alpha: 0.9 });
            }
          }
        };

        const canvas = instance.canvas as HTMLCanvasElement;
        canvas.style.touchAction = 'pan-y pinch-zoom';

        const localPoint = (event: PointerEvent): Vec2 => {
          const rect = canvas.getBoundingClientRect();
          return { x: event.clientX - rect.left, y: event.clientY - rect.top };
        };

        const hit = (point: Vec2, target?: Vec2): boolean => {
          if (!target) return false;
          return Math.hypot(point.x - target.x, point.y - target.y) <= hitPx;
        };

        const onPointerDown = (event: PointerEvent) => {
          if (event.button !== 0) return;
          const point = localPoint(event);
          const handles = handlesRef.current;
          lastPointer = point;
          const scale = baseScaleRef.current * viewRef.current.zoom;
          const world = screenToWorld(point.x, point.y, scale);
          const ringRadius = handles.alphaRingRadius;
          const onAlphaRing =
            ringRadius !== undefined &&
            Math.abs(Math.hypot(world.x, world.y) - ringRadius) <
              (coarse ? 0.16 : 0.1);
          if (
            callbacksRef.current.alphaEnabled &&
            (hit(point, handles.alpha) || onAlphaRing)
          )
            dragging = 'alpha';
          else if (
            callbacksRef.current.cgEnabled &&
            hit(point, handles.cg)
          )
            dragging = 'cg';
          else if (
            callbacksRef.current.flapEnabled &&
            hit(point, handles.flap)
          )
            dragging = 'flap';
          else dragging = 'pan';
          canvas.setPointerCapture?.(event.pointerId);
        };

        const onPointerMove = (event: PointerEvent) => {
          const point = localPoint(event);
          const rect = canvas.getBoundingClientRect();
          const inside =
            point.x >= 0 &&
            point.y >= 0 &&
            point.x <= rect.width &&
            point.y <= rect.height;

          const scale = baseScaleRef.current * viewRef.current.zoom;
          const world = screenToWorld(point.x, point.y, scale);
          const latest = latestRef.current;

          if (dragging === 'alpha') {
            const degrees = clamp(
              (Math.atan2(world.y, world.x) - Math.PI / 2) * DEG,
              ALPHA_MIN,
              ALPHA_MAX
            );
            callbacksRef.current.onAlphaChange(Math.round(degrees * 10) / 10);
          } else if (dragging === 'cg') {
            const cos = Math.cos(latest.alphaRad);
            const sin = Math.sin(latest.alphaRad);
            const chord = world.x * cos + world.y * sin;
            const fraction = clamp(0.25 + chord, 0.12, 0.45);
            callbacksRef.current.onCgChange(Math.round(fraction * 1000) / 1000);
          } else if (dragging === 'flap') {
            const cos = Math.cos(latest.alphaRad);
            const sin = Math.sin(latest.alphaRad);
            const lx = world.x * cos - world.y * sin;
            const ly = world.x * sin + world.y * cos;
            const theta = Math.atan2(
              ly - latest.hingeBody.y,
              lx - latest.hingeBody.x
            );
            const degrees = clamp(-theta * DEG, FLAP_MIN, FLAP_MAX);
            callbacksRef.current.onFlapChange(Math.round(degrees * 10) / 10);
          } else if (dragging === 'pan') {
            viewRef.current.panX += point.x - lastPointer.x;
            viewRef.current.panY += point.y - lastPointer.y;
            lastPointer = point;
            scheduleDraw();
          }

          if (!dragging && inside && probeRef.current) {
            if (latest.solution.insideBody(world.x, world.y)) {
              probeRef.current.textContent = 'Cp —  ·  inside body';
            } else {
              const velocity = latest.solution.velocityAt(world.x, world.y);
              const ratio = Math.hypot(velocity.x, velocity.y) / latest.solution.speedMps;
              const cp = 1 - ratio * ratio;
              probeRef.current.textContent = `Cp ${cp.toFixed(3)}  ·  V ${ratio.toFixed(2)} U∞`;
            }
          }
        };

        const onPointerUp = (event: PointerEvent) => {
          dragging = null;
          if (canvas.hasPointerCapture?.(event.pointerId)) {
            canvas.releasePointerCapture(event.pointerId);
          }
        };

        const onPointerLeave = () => {
          if (!dragging && probeRef.current) {
            probeRef.current.textContent = 'Cp —  ·  hover the field';
          }
        };

        const onWheel = (event: WheelEvent) => {
          event.preventDefault();
          const point = localPoint(event as unknown as PointerEvent);
          const view = viewRef.current;
          const oldScale = baseScaleRef.current * view.zoom;
          const anchor = screenToWorld(point.x, point.y, oldScale);
          const factor = Math.exp(-event.deltaY * 0.0012);
          view.zoom = clamp(view.zoom * factor, 0.55, 3.4);
          const newScale = baseScaleRef.current * view.zoom;
          view.panX = point.x - width() / 2 - anchor.x * newScale;
          view.panY = point.y - height() / 2 + anchor.y * newScale;
          scheduleDraw();
        };

        const onDoubleClick = () => {
          viewRef.current = { zoom: 1, panX: 0, panY: 0 };
          scheduleDraw();
        };

        canvas.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        canvas.addEventListener('pointerleave', onPointerLeave);
        canvas.addEventListener('wheel', onWheel, { passive: false });
        canvas.addEventListener('dblclick', onDoubleClick);

        cleanups.push(() => {
          canvas.removeEventListener('pointerdown', onPointerDown);
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
          canvas.removeEventListener('pointerleave', onPointerLeave);
          canvas.removeEventListener('wheel', onWheel);
          canvas.removeEventListener('dblclick', onDoubleClick);
        });

        observer = new ResizeObserver(() => scheduleDraw());
        observer.observe(host);

        instance.ticker.maxFPS = 60;
        let frames = 0;
        let particlesDrawn = false;
        let sampleStart = performance.now();
        instance.ticker.add((ticker) => {
          if (!reduceMotion) {
            phase = (phase + ticker.deltaMS * 0.000075) % 1;
            drawParticles();
            particlesDrawn = true;
          } else if (!particlesDrawn && active.particlePaths.length > 0) {
            drawParticles();
            particlesDrawn = true;
          }
          frames += 1;
          const now = performance.now();
          if (now - sampleStart > 900) {
            const fps = Math.round((frames * 1000) / (now - sampleStart));
            frames = 0;
            sampleStart = now;
            if (!disposed) {
              setRenderer({
                status: 'online',
                fps,
                resolution: Math.min(2, window.devicePixelRatio || 1),
              });
            }
          }
        });

        draw();
      } catch (error) {
        console.error('[AeroForge] viewport renderer failed to start', error);
        if (!disposed) {
          setRenderer((prev) => ({ ...prev, status: 'failed', fps: 0 }));
        }
      }
    };

    void boot();

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      for (const cleanup of cleanups) cleanup();
      observer?.disconnect();
      drawRef.current = null;
      if (app) app.destroy(true, { children: true, texture: true });
    };
  }, []);

  const dotClass =
    renderer.status === 'online'
      ? 'bg-signal shadow-[0_0_9px_rgba(70,227,194,0.85)]'
      : renderer.status === 'failed'
        ? 'bg-alert shadow-[0_0_9px_rgba(255,107,129,0.8)]'
        : 'bg-amber shadow-[0_0_9px_rgba(255,194,102,0.8)]';
  const fpsTone =
    renderer.fps >= 50
      ? 'text-signal'
      : renderer.fps >= 40
        ? 'text-amber'
        : 'text-alert';

  return (
    <div className="relative h-full w-full overflow-hidden rounded-[10px] border border-line bg-[#04070d]">
      <div
        ref={hostRef}
        className="absolute inset-0"
        role="img"
        aria-label={`Wind tunnel at ${(props.alphaRad * DEG).toFixed(1)} degrees angle of attack; lift coefficient ${props.solution.cl.toFixed(2)}; drag coefficient ${props.dragCoefficient.toFixed(3)}; centre of gravity ${(props.cgFraction * 100).toFixed(0)} percent chord.`}
      />

      {renderer.status === 'failed' && (
        <div className="absolute inset-0 bg-[linear-gradient(rgba(26,39,64,0.35)_1px,transparent_1px),linear-gradient(90deg,rgba(26,39,64,0.35)_1px,transparent_1px)] bg-[size:44px_44px]" />
      )}

      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded border border-line/80 bg-void/75 px-2 py-1 backdrop-blur-sm">
        <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
        <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-ink-dim">
          Solver {renderer.status}
        </span>
      </div>

      <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-3 rounded border border-line/80 bg-void/75 px-2 py-1 font-mono text-[9px] tracking-[0.14em] text-ink-faint backdrop-blur-sm">
        <span
          className={
            renderer.status === 'online' ? fpsTone : 'text-ink-faint'
          }
        >
          {renderer.status === 'online' ? `${renderer.fps} FPS` : '— FPS'}
        </span>
        <span>WebGL 2</span>
        <span>DPR {renderer.resolution.toFixed(1)}</span>
      </div>

      {props.showPressure && (
        <div className="pointer-events-none absolute left-3 top-12 w-[188px] rounded border border-line/70 bg-void/75 p-2 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
            <span>Cp field</span>
            <span
              className={
                field.status === 'failed' ? 'text-alert' : 'text-signal'
              }
            >
              {field.status === 'loading' || field.status === 'idle'
                ? 'solving'
                : field.status === 'failed'
                  ? 'error'
                  : 'live'}
            </span>
          </div>
          <div
            className={`mt-1.5 h-1.5 w-full rounded-sm ${
              field.status === 'loading' ? 'animate-pulse opacity-60' : ''
            }`}
            style={{
              background:
                'linear-gradient(90deg,#1636a8,#2a78e8,#1ba2cd,#12475f,#0e1e2f,#5c3926,#d07434,#ffc478)',
            }}
          />
          <div className="mt-1 flex justify-between font-mono text-[9px] text-ink-faint">
            <span>≤−3</span>
            <span>0</span>
            <span>≥+1</span>
          </div>
          {field.status === 'ready' && (
            <div className="mt-1 font-mono text-[9px] text-ink-faint">
              observed {field.minCp.toFixed(1)} … {field.maxCp.toFixed(1)}
            </div>
          )}
          {field.status === 'loading' && (
            <div className="mt-1 font-mono text-[9px] text-ink-faint">
              sampling pressure…
            </div>
          )}
          {field.status === 'failed' && (
            <div className="mt-1 font-mono text-[9px] text-alert">
              field unavailable
            </div>
          )}
        </div>
      )}

      {props.separated && (
        <div
          role="status"
          className="pointer-events-none absolute right-3 top-12 hidden rounded border border-alert/40 bg-alert/10 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-alert backdrop-blur-sm sm:block"
        >
          Flow separated · empirical cue
        </div>
      )}

      <div className="pointer-events-none absolute bottom-3 left-3 max-w-[52%] truncate font-mono text-[9px] uppercase tracking-[0.18em] text-ink-faint">
        <span ref={probeRef}>Cp —  ·  hover the field</span>
      </div>

      <div className="pointer-events-none absolute bottom-8 left-3 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint md:hidden">
        Drag <span className="normal-case">α</span> ring · CG · flap
      </div>

      <div className="pointer-events-none absolute bottom-16 right-3 hidden text-right font-mono text-[9px] uppercase tracking-[0.15em] text-ink-faint md:block">
        <div>
          Drag <span className="normal-case">α</span> ring · CG diamond · flap knob
        </div>
        <div className="text-ink-faint/70">
          Scroll zoom · drag to pan · dbl-click reset
        </div>
      </div>

      <div
        className="absolute bottom-3 right-3 flex items-center gap-1"
        role="group"
        aria-label="Viewport zoom controls"
      >
        <button
          type="button"
          onClick={() => viewActionRef.current('out')}
          aria-label="Zoom out"
          title="Zoom out"
          className="flex h-9 w-9 items-center justify-center rounded border border-line/80 bg-void/80 text-ink-dim backdrop-blur-sm transition-colors hover:border-signal/40 hover:text-signal"
        >
          <Minus className="h-3.5 w-3.5" strokeWidth={1.8} />
        </button>
        <button
          type="button"
          onClick={() => viewActionRef.current('in')}
          aria-label="Zoom in"
          title="Zoom in"
          className="flex h-9 w-9 items-center justify-center rounded border border-line/80 bg-void/80 text-ink-dim backdrop-blur-sm transition-colors hover:border-signal/40 hover:text-signal"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
        </button>
        <button
          type="button"
          onClick={() => viewActionRef.current('reset')}
          aria-label="Reset viewport"
          title="Reset viewport"
          className="flex h-9 w-9 items-center justify-center rounded border border-line/80 bg-void/80 text-ink-dim backdrop-blur-sm transition-colors hover:border-signal/40 hover:text-signal"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.8} />
        </button>
      </div>

      <span className="pointer-events-none absolute left-2 top-2 h-3 w-3 border-l border-t border-signal/40" />
      <span className="pointer-events-none absolute right-2 top-2 h-3 w-3 border-r border-t border-signal/40" />
      <span className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b border-l border-signal/40" />
      <span className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 border-b border-r border-signal/40" />
    </div>
  );
}
