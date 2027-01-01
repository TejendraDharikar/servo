"use client";

import { useEffect, useRef } from "react";

/**
 * A little living neighbourhood, seen from above: houses pop up out of the ground, service vans
 * drive the streets, and when a pro reaches a job the house lights up with a check mark. Houses
 * near the mouse hop. Drawn on a plain 2D canvas, with no library.
 *
 * Cheap by design: streets and houses are painted once and then stamped, it's capped at about
 * 40 frames a second, paused while off screen or in a background tab, and a single still frame
 * when the visitor asks for less motion.
 */

const THEMES = {
  /** Morning: pale, for behind dark text. */
  day: {
    ground: "#F4EEF9",
    street: "#FFFFFF",
    dash: "#D9CCEF",
    walls: [
      ["#FFFFFF", "#E6DCF5"],
      ["#FFF6EA", "#F3DFC8"],
      ["#FDEEF0", "#F0D5DC"],
    ],
    roofs: [
      ["#AC93E3", "#9278D0"],
      ["#F2B8A4", "#E39C85"],
      ["#C9B5F0", "#AF97E0"],
    ],
    window: "#C9BBE6",
    lit: "#FFC24D",
    glow: "255, 190, 70",
    leaves: ["#A9DDBF", "#84C8A2"],
    trunk: "#BFA58F",
    shadow: "rgba(70, 40, 130, 0.13)",
    van: ["#7C5CCB", "#6041A5", "#F7F2FF"],
    glass: "#4B3A78",
    trail: "96, 65, 165",
    beam: null,
    /** Share of houses already lit. */
    awake: 0.1,
  },
  /** Night: deep purple with warm windows, for behind white text. */
  night: {
    ground: "#241650",
    street: "#33216B",
    dash: "#5E45A6",
    walls: [
      ["#4D3696", "#3A2778"],
      ["#573C9F", "#412B80"],
      ["#46318C", "#34226E"],
    ],
    roofs: [
      ["#7D5FD0", "#654ABA"],
      ["#B0618C", "#934D78"],
      ["#6C50C0", "#563DA4"],
    ],
    window: "#2A1A5C",
    lit: "#FFD27A",
    glow: "255, 196, 92",
    leaves: ["#3F7F78", "#2F655F"],
    trunk: "#54406E",
    shadow: "rgba(10, 4, 34, 0.35)",
    van: ["#FFD27A", "#F0A25C", "#FFF1D6"],
    glass: "#2A1A5C",
    trail: "255, 210, 122",
    beam: "255, 226, 160",
    awake: 0.34,
  },
} as const;

type Theme = (typeof THEMES)[keyof typeof THEMES];
type Ctx = CanvasRenderingContext2D;

/** Streets run along every third row and column; the 2 x 2 blocks between them are built on. */
const BLOCK = 3;
/** Half a tile's height is half its half-width: the classic isometric look. */
const SQUASH = 0.5;
const FRAME_MS = 1000 / 40;
const LIT_SECONDS = 9;
const PIN_SECONDS = 2.6;

const mod = (n: number, m: number) => ((n % m) + m) % m;
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
/** A number from 0 to 1 that's always the same for the same tile, so the town never reshuffles. */
function seeded(i: number, j: number, salt: number) {
  const s = Math.sin(i * 127.1 + j * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Overshoots a little, then settles: houses pop rather than slide. */
function pop(t: number) {
  const x = clamp(t) - 1;
  return 1 + 2.4 * x * x * x + 1.4 * x * x;
}

type Point = [number, number, number];

/** Fills a shape given in tile units (u and v along the ground, z up). */
function face(ctx: Ctx, half: number, color: string, points: Point[]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([u, v, z], n) => {
    const x = (u - v) * half;
    const y = (u + v) * half * SQUASH - z * half;
    if (n) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
}

/** The two walls and the top of a box that can be seen from here. */
function box(ctx: Ctx, half: number, [u0, v0, u1, v1]: number[], z0: number, z1: number, [left, right, top]: readonly string[]) {
  face(ctx, half, left, [[u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1]]);
  face(ctx, half, right, [[u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1]]);
  face(ctx, half, top, [[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]]);
}

type Kind = "house" | "tall" | "flats" | "tree";
const HEIGHT: Record<Kind, number> = { house: 0.42, tall: 0.66, flats: 1.02, tree: 0 };

function drawBuilding(ctx: Ctx, half: number, theme: Theme, kind: Kind, tint: number, lit: boolean) {
  if (kind === "tree") {
    for (const [u, v, size] of [[0.14, -0.2, 0.24], [-0.14, 0.2, 0.3]]) {
      const x = (u - v) * half;
      const y = (u + v) * half * SQUASH;
      ctx.fillStyle = theme.shadow;
      ctx.beginPath();
      ctx.ellipse(x, y, size * half, size * half * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.trunk;
      ctx.fillRect(x - half * 0.035, y - half * 0.3, half * 0.07, half * 0.3);
      theme.leaves.forEach((color, n) => {
        ctx.fillStyle = theme.leaves[1 - n];
        ctx.beginPath();
        ctx.arc(x - n * size * half * 0.16, y - half * (0.48 + n * 0.06), size * half * (n ? 0.72 : 1), 0, Math.PI * 2);
        ctx.fill();
      });
    }
    return;
  }

  const r = kind === "flats" ? 0.34 : 0.36;
  const h = HEIGHT[kind];
  const [left, right] = theme.walls[tint];
  const [roof, roofDark] = theme.roofs[tint];
  face(ctx, half, theme.shadow, [[-r, -r, 0], [r + 0.22, -r + 0.08, 0], [r + 0.22, r + 0.1, 0], [-r, r + 0.1, 0]]);

  if (kind === "flats") {
    box(ctx, half, [-r, -r, r, r], 0, h, [left, right, roof]);
    box(ctx, half, [-0.16, -0.16, 0.08, 0.08], h, h + 0.16, [left, right, roofDark]);
  } else {
    const e = r + 0.06;
    const top = h + 0.3;
    box(ctx, half, [-r, -r, r, r], 0, h, [left, right, left]);
    face(ctx, half, right, [[r, -r, h], [r, r, h], [r, 0, top]]);
    face(ctx, half, roofDark, [[-e, -e, h - 0.03], [e, -e, h - 0.03], [e, 0, top + 0.03], [-e, 0, top + 0.03]]);
    // The gable end, over the far slope of the roof.
    face(ctx, half, right, [[r, -r, h], [r, r, h], [r, 0, top - 0.03]]);
    face(ctx, half, roof, [[-e, e, h - 0.03], [e, e, h - 0.03], [e, 0, top + 0.03], [-e, 0, top + 0.03]]);
  }

  const pane = lit ? theme.lit : theme.window;
  const floors = kind === "flats" ? 3 : kind === "tall" ? 2 : 1;
  const storey = kind === "house" ? h : h / floors;
  for (let floor = 0; floor < floors; floor++) {
    const z = storey * (floor + 0.34);
    const tall = storey * 0.42;
    for (const c of [-0.17, 0.17]) {
      const door = floor === 0 && c > 0;
      face(ctx, half, door ? roofDark : pane, [[c - 0.08, r, door ? 0 : z], [c + 0.08, r, door ? 0 : z], [c + 0.08, r, z + tall], [c - 0.08, r, z + tall]]);
      face(ctx, half, pane, [[r, c - 0.08, z], [r, c + 0.08, z], [r, c + 0.08, z + tall], [r, c - 0.08, z + tall]]);
    }
  }
}

/** A small van, drawn pointing along `di, dj`. */
function drawVan(ctx: Ctx, half: number, theme: Theme, di: number, dj: number) {
  const [light, dark, top] = theme.van;
  /** A stretch of the van, from back (-) to front (+), turned the way it's going. */
  const part = (from: number, to: number, side: number) => {
    const [a, b] = di + dj > 0 ? [from, to] : [-to, -from];
    return di ? [a, -side, b, side] : [-side, a, side, b];
  };
  const [u0, v0, u1, v1] = part(-0.3, 0.3, 0.16);
  face(ctx, half, theme.shadow, [[u0, v0, 0], [u1 + 0.1, v0 + 0.06, 0], [u1 + 0.1, v1 + 0.07, 0], [u0, v1 + 0.07, 0]]);

  const load = () => box(ctx, half, part(-0.3, 0.08, 0.15), 0.07, 0.42, [light, dark, top]);
  const cab = () => {
    box(ctx, half, part(0.08, 0.3, 0.14), 0.07, 0.19, [light, dark, light]);
    box(ctx, half, part(0.08, 0.22, 0.13), 0.19, 0.33, [theme.glass, theme.glass, light]);
  };
  // Whichever end is further away first, so the near one covers it.
  for (const draw of di + dj > 0 ? [load, cab] : [cab, load]) draw();

  // Wheels, on the side that faces us.
  ctx.fillStyle = theme.glass;
  for (const along of [-0.19, 0.18]) {
    const [u, v] = di ? [along * di, 0.15] : [0.15, along * dj];
    ctx.beginPath();
    ctx.ellipse((u - v) * half, (u + v) * half * SQUASH - 0.06 * half, half * 0.05, half * 0.065, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The bubble over a finished job. */
function drawPin(ctx: Ctx, x: number, y: number, size: number, grow: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(grow, grow);
  ctx.fillStyle = "#10B981";
  ctx.shadowColor = "rgba(6, 78, 59, 0.35)";
  ctx.shadowBlur = size * 0.5;
  ctx.shadowOffsetY = size * 0.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size * 0.34, -size * 0.55);
  ctx.arc(0, -size * 1.15, size * 0.72, Math.PI * 0.68, Math.PI * 2.32);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = size * 0.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-size * 0.28, -size * 1.13);
  ctx.lineTo(-size * 0.07, -size * 0.92);
  ctx.lineTo(size * 0.31, -size * 1.36);
  ctx.stroke();
  ctx.restore();
}

type Tile = { i: number; j: number; x: number; y: number; kind: Kind; tint: number; awake: boolean; delay: number };
type Van = {
  i: number;
  j: number;
  di: number;
  dj: number;
  route: [number, number][];
  job: Tile | null;
  wait: number;
  speed: number;
  trail: [number, number][];
};

interface NeighborhoodProps {
  time?: keyof typeof THEMES;
  /** Where the middle of the action is, as a share of the width and height. */
  focus?: [number, number];
  className?: string;
}

export function Neighborhood({ time = "day", focus = [0.5, 0.5], className = "" }: NeighborhoodProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [focusX, focusY] = focus;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const theme = THEMES[time];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    let width = 0;
    let height = 0;
    let half = 40;
    let scale = 1;
    let origin = { x: 0, y: 0 };
    let tiles: Tile[] = [];
    let jobs: Tile[] = [];
    let vans: Van[] = [];
    let streets = document.createElement("canvas");
    let halo = document.createElement("canvas");
    const stamps = new Map<string, HTMLCanvasElement>();
    const litUntil = new Map<Tile, number>();
    const pins = new Map<Tile, number>();
    const hops = new Map<Tile, number>();
    const mouse = { x: -9999, y: -9999 };
    let clock = 0;

    const place = (i: number, j: number) => ({ x: origin.x + (i - j) * half, y: origin.y + (i + j) * half * SQUASH });

    const stamp = (kind: Kind, tint: number, lit: boolean) => {
      const key = `${kind}${tint}${lit}`;
      let sprite = stamps.get(key);
      if (!sprite) {
        sprite = document.createElement("canvas");
        sprite.width = Math.ceil(half * 2.2 * scale);
        sprite.height = Math.ceil(half * 3 * scale);
        const c = sprite.getContext("2d")!;
        c.scale(scale, scale);
        c.translate(half * 1.1, half * 2.4);
        drawBuilding(c, half, theme, kind, tint, lit);
        stamps.set(key, sprite);
      }
      return sprite;
    };

    /** The way along the streets to the side of a house: to a corner, across, then up to it. */
    const sendOut = (van: Van) => {
      const near = jobs.filter((t) => t !== van.job && !litUntil.has(t) && Math.abs(t.i - van.i) + Math.abs(t.j - van.j) < 13);
      const pool = near.length ? near : jobs;
      const job = pool[Math.floor(Math.random() * pool.length)];
      if (!job) return;
      van.job = job;
      const side = mod(job.i, BLOCK) === 1 ? job.i - 1 : job.i + 1;
      const corner = Math.round((van.j + job.j) / 2 / BLOCK) * BLOCK;
      van.route = [[van.i, corner], [side, corner], [side, job.j]];
    };

    const build = () => {
      const box = canvas.getBoundingClientRect();
      // The layout size, not the size on screen: a tilted or scaled parent mustn't change it.
      width = canvas.clientWidth || box.width;
      height = canvas.clientHeight || box.height;
      if (!width || !height) return;
      scale = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      // Smaller houses in a short banner, so it still shows whole streets.
      half = clamp(height / 6.5, 20, width < 640 ? 30 : width < 1024 ? 36 : 44);
      origin = { x: width * focusX, y: height * focusY };
      stamps.clear();
      litUntil.clear();
      pins.clear();
      hops.clear();
      tiles = [];

      streets = document.createElement("canvas");
      streets.width = canvas.width;
      streets.height = canvas.height;
      const c = streets.getContext("2d")!;
      c.scale(scale, scale);
      c.fillStyle = theme.ground;
      c.fillRect(0, 0, width, height);

      halo = document.createElement("canvas");
      halo.width = halo.height = 128;
      const g = halo.getContext("2d")!;
      const soft = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      soft.addColorStop(0, `rgba(${theme.glow}, 0.36)`);
      soft.addColorStop(1, `rgba(${theme.glow}, 0)`);
      g.fillStyle = soft;
      g.fillRect(0, 0, 128, 128);

      const reach = Math.ceil(Math.max(width, height * 2) / half) + 4;
      for (let sum = -reach; sum <= reach; sum++) {
        for (let diff = -reach; diff <= reach; diff++) {
          if (mod(sum + diff, 2)) continue;
          const i = (sum + diff) / 2;
          const j = (sum - diff) / 2;
          const { x, y } = place(i, j);
          if (x < -half * 1.5 || x > width + half * 1.5 || y < -half || y > height + half * 2.4) continue;
          const alongJ = mod(i, BLOCK) === 0;
          const alongI = mod(j, BLOCK) === 0;
          if (alongI || alongJ) {
            c.save();
            c.translate(x, y);
            // Overlaps its neighbours slightly, so no seams show between tiles.
            const wide = 0.34;
            if (alongJ) face(c, half, theme.street, [[-wide, -0.52, 0], [wide, -0.52, 0], [wide, 0.52, 0], [-wide, 0.52, 0]]);
            if (alongI) face(c, half, theme.street, [[-0.52, -wide, 0], [0.52, -wide, 0], [0.52, wide, 0], [-0.52, wide, 0]]);
            if (alongJ !== alongI) {
              const a = 0.02;
              face(c, half, theme.dash, alongJ ? [[-a, -0.2, 0], [a, -0.2, 0], [a, 0.2, 0], [-a, 0.2, 0]] : [[-0.2, -a, 0], [0.2, -a, 0], [0.2, a, 0], [-0.2, a, 0]]);
            }
            c.restore();
            continue;
          }
          const pick = seeded(i, j, 1);
          const kind: Kind = pick < 0.26 ? "tree" : pick < 0.72 ? "house" : pick < 0.92 ? "tall" : "flats";
          const away = Math.hypot(x - origin.x, y - origin.y);
          tiles.push({
            i,
            j,
            x,
            y,
            kind,
            tint: Math.floor(seeded(i, j, 2) * 3),
            awake: seeded(i, j, 3) < theme.awake,
            // The town grows outwards from the middle.
            delay: 0.15 + away / 900 + seeded(i, j, 4) * 0.25,
          });
        }
      }
      // Jobs where they can be seen whole.
      jobs = tiles.filter((t) => t.kind !== "tree" && t.x > half * 2 && t.x < width - half * 2 && t.y > half * 2.2 && t.y < height - half * 0.6);

      const count = Math.round(clamp((width * height) / 90_000, 3, 9));
      vans = [];
      for (let n = 0; n < count && jobs.length; n++) {
        const home = jobs[Math.floor(((n + 0.5) / count) * jobs.length)];
        const van: Van = {
          i: mod(home.i, BLOCK) === 1 ? home.i - 1 : home.i + 1,
          j: home.j,
          di: 0,
          dj: 1,
          route: [],
          job: null,
          wait: 1 + n * 0.35,
          speed: 1.5 + (n % 3) * 0.25,
          trail: [],
        };
        vans.push(van);
      }
    };

    const move = (van: Van, dt: number) => {
      if (van.wait > 0) {
        van.wait -= dt;
        van.trail.shift();
        if (van.wait <= 0) sendOut(van);
        return;
      }
      let left = van.speed * dt;
      while (left > 0 && van.route.length) {
        const [ti, tj] = van.route[0];
        const gi = ti - van.i;
        const gj = tj - van.j;
        const gap = Math.abs(gi) + Math.abs(gj);
        if (gap < 1e-4) {
          van.route.shift();
          continue;
        }
        van.di = Math.sign(Math.round(gi * 1e4));
        van.dj = van.di ? 0 : Math.sign(Math.round(gj * 1e4));
        const step = Math.min(left, gap);
        van.i += van.di * step;
        van.j += van.dj * step;
        left -= step;
      }
      van.trail.push([van.i, van.j]);
      if (van.trail.length > 34) van.trail.shift();
      if (!van.route.length) {
        if (van.job) {
          litUntil.set(van.job, clock + LIT_SECONDS);
          pins.set(van.job, clock);
          hops.set(van.job, clock);
        }
        van.wait = 1.6 + Math.random();
      }
    };

    const draw = (still: boolean) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(streets, 0, 0);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);

      // Where each pro has just been.
      ctx.lineCap = "round";
      for (const van of vans) {
        for (let n = 1; n < van.trail.length; n++) {
          const from = place(...van.trail[n - 1]);
          const to = place(...van.trail[n]);
          ctx.strokeStyle = `rgba(${theme.trail}, ${(n / van.trail.length) * 0.5})`;
          ctx.lineWidth = half * 0.09;
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.stroke();
        }
      }

      const queue = [...vans].sort((a, b) => a.i + a.j - b.i - b.j);
      const showVan = (van: Van) => {
        const { x, y } = place(van.i, van.j);
        ctx.save();
        ctx.globalAlpha = still ? 1 : clamp((clock - 1) * 2);
        ctx.translate(x, y);
        if (theme.beam && van.route.length) {
          const bx = (van.di - van.dj) * half;
          const by = (van.di + van.dj) * half * SQUASH;
          const light = ctx.createRadialGradient(bx * 0.6, by * 0.6, 0, bx * 0.6, by * 0.6, half * 0.75);
          light.addColorStop(0, `rgba(${theme.beam}, 0.5)`);
          light.addColorStop(1, `rgba(${theme.beam}, 0)`);
          ctx.fillStyle = light;
          ctx.fillRect(bx * 0.6 - half, by * 0.6 - half, half * 2, half * 2);
        }
        // A touch larger than life, so they can be followed.
        drawVan(ctx, half * 1.35, theme, van.di, van.dj);
        ctx.restore();
      };

      for (const tile of tiles) {
        while (queue.length && queue[0].i + queue[0].j < tile.i + tile.j) showVan(queue.shift()!);
        const grow = still ? 1 : pop((clock - tile.delay) / 0.6);
        if (!still && clock < tile.delay) continue;

        const close = Math.hypot(tile.x - mouse.x, (tile.y - half * 0.4 - mouse.y) * 1.5) < half * 1.5;
        const last = hops.get(tile);
        if (close && (last === undefined || clock - last > 0.9) && !still) hops.set(tile, clock);
        const since = clock - (hops.get(tile) ?? -9);
        const lift = since < 0.5 ? Math.sin((since / 0.5) * Math.PI) * half * 0.32 : 0;

        const end = litUntil.get(tile);
        if (end !== undefined && clock > end) litUntil.delete(tile);
        const lit = tile.kind === "tree" ? 0 : tile.awake ? 1 : end === undefined ? 0 : clamp(end - clock);

        if (lit > 0) {
          ctx.globalAlpha = lit * clamp(grow);
          ctx.drawImage(halo, tile.x - half * 1.3, tile.y - half * 1.3, half * 2.6, half * 2.6);
          ctx.globalAlpha = 1;
        }
        const w = half * 2.2;
        const h = half * 3;
        const y = tile.y - lift - h * 0.8 * grow;
        if (lit < 1) ctx.drawImage(stamp(tile.kind, tile.tint, false), tile.x - w / 2, y, w, h * grow);
        if (lit > 0) {
          ctx.globalAlpha = lit;
          ctx.drawImage(stamp(tile.kind, tile.tint, true), tile.x - w / 2, y, w, h * grow);
          ctx.globalAlpha = 1;
        }
      }
      queue.forEach(showVan);

      for (const [tile, at] of pins) {
        const age = clock - at;
        if (age > PIN_SECONDS) {
          pins.delete(tile);
          continue;
        }
        const grow = age < 0.4 ? pop(age / 0.4) : clamp((PIN_SECONDS - age) / 0.25);
        const bob = Math.sin(age * 3) * half * 0.05;
        drawPin(ctx, tile.x, tile.y - half * (HEIGHT[tile.kind] + 0.6) + bob, half * 0.34, Math.max(0.01, grow));
      }
    };

    /** One calm picture: the town built, a few jobs done. */
    const drawStill = () => {
      jobs.filter((_, n) => n % 9 === 4).forEach((t) => {
        litUntil.set(t, Infinity);
        pins.set(t, clock - 1);
      });
      draw(true);
    };

    let frame = 0;
    let last = 0;
    let visible = true;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < FRAME_MS - 2) return;
      // After a pause, carry on from where it stopped rather than jumping ahead.
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      clock += dt;
      for (const van of vans) move(van, dt);
      draw(false);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (reduced.matches) drawStill();
      else if (visible && !document.hidden) frame = requestAnimationFrame(loop);
    };

    build();
    update();
    canvas.style.opacity = "1";

    const sizes = new ResizeObserver(() => {
      // Phones resize the page as the address bar hides; only a real change rebuilds the town.
      if (Math.abs(canvas.clientWidth - width) < 2 && Math.abs(canvas.clientHeight - height) < 2) return;
      build();
      update();
    });
    sizes.observe(canvas);
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    sight.observe(canvas);
    const onMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      mouse.x = event.clientX - box.left;
      mouse.y = event.clientY - box.top;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("visibilitychange", update);
    reduced.addEventListener("change", update);

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", update);
      reduced.removeEventListener("change", update);
    };
  }, [time, focusX, focusY]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      style={{ opacity: 0 }}
      className={`pointer-events-none block h-full w-full transition-opacity duration-700 ${className}`}
    />
  );
}
