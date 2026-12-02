import type { CharDef, Crest, EnemyDef, WeaponKind } from "./constants";
import type { AnimState, Expression, Facing, PickupKind, Projectile } from "./types";

export const FONT = '"Press Start 2P", "Courier New", monospace';
const OUT = "#15121C";
const STEEL = "#EAF0FA";

type Ctx = CanvasRenderingContext2D;
let FLASH = false;
const F = (c: string): string => (FLASH ? "#FFFFFF" : c);

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export interface Pose {
  x: number;
  y: number;
  scale: number;
  facing: Facing;
  state: AnimState;
  t: number;
  walk: number;
  step: number;
  dur: number;
  hitAt: number;
  flash: boolean;
  alpha: number;
  z: number;
  expr: Expression;
}

export function pxText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "left",
  outline = true,
): void {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  if (outline) {
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(3, size * 0.24);
    ctx.strokeStyle = "#000";
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/* ---------- primitive helpers (flat fill + thick ink outline = cel look) ---------- */

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.lineTo(x + w - q, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + q);
  ctx.lineTo(x + w, y + h - q);
  ctx.quadraticCurveTo(x + w, y + h, x + w - q, y + h);
  ctx.lineTo(x + q, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - q);
  ctx.lineTo(x, y + q);
  ctx.quadraticCurveTo(x, y, x + q, y);
  ctx.closePath();
}

function fillStroke(ctx: Ctx, fill: string, lw: number): void {
  ctx.fillStyle = F(fill);
  ctx.fill();
  if (lw > 0) {
    ctx.lineJoin = "round";
    ctx.lineWidth = lw;
    ctx.strokeStyle = OUT;
    ctx.stroke();
  }
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, lw = 3): void {
  rr(ctx, x, y, w, h, r);
  fillStroke(ctx, fill, lw);
}

function ell(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, fill: string, lw = 3): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  fillStroke(ctx, fill, lw);
}

function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, w: number, color: string): void {
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = w + 5;
  ctx.strokeStyle = OUT;
  ctx.stroke();
  ctx.lineWidth = w;
  ctx.strokeStyle = F(color);
  ctx.stroke();
}

function poly(ctx: Ctx, pts: number[][], fill: string, lw = 3): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  fillStroke(ctx, fill, lw);
}

function inkLines(ctx: Ctx, pts: number[][], lw = 2): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineWidth = lw;
  ctx.strokeStyle = OUT;
  ctx.lineCap = "round";
  ctx.stroke();
}

/* ---------- weapons ---------- */

function bladeShape(ctx: Ctx, len: number, trim: string): void {
  line(ctx, -13, 0, 0, 0, 6, "#2E3350");
  ell(ctx, 2, 0, 5.5, 5.5, trim);
  poly(
    ctx,
    [
      [5, -3.6],
      [len - 10, -3.6],
      [len, -1],
      [len - 4, 3.6],
      [5, 3.6],
    ],
    STEEL,
  );
  ctx.beginPath();
  ctx.moveTo(9, -1.3);
  ctx.lineTo(len - 9, -1.3);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = F("#8FB4F0");
  ctx.stroke();
}

function drawBow(ctx: Ctx, trim: string, pull: number, glow: boolean): void {
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -32);
  ctx.quadraticCurveTo(18, 0, 0, 32);
  ctx.lineWidth = 10;
  ctx.strokeStyle = OUT;
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = F(trim);
  ctx.stroke();
  const nx = -pull * 14;
  ctx.beginPath();
  ctx.moveTo(0, -32);
  ctx.lineTo(nx, 0);
  ctx.lineTo(0, 32);
  ctx.lineWidth = 2;
  ctx.strokeStyle = F("#FFFFFF");
  ctx.stroke();
  if (pull > 0.05) {
    if (glow) {
      ell(ctx, nx + 50, 0, 9, 9, "#7FD4FF", 0);
      ell(ctx, nx + 50, 0, 4, 4, "#FFFFFF", 0);
    }
    line(ctx, nx, 0, nx + 46, 0, 3, "#6B4A2E");
    poly(
      ctx,
      [
        [nx + 44, -4],
        [nx + 54, 0],
        [nx + 44, 4],
      ],
      glow ? "#EAF6FF" : "#D0D4DC",
      2,
    );
  }
}

function drawWeapon(ctx: Ctx, kind: WeaponKind, hx: number, hy: number, ang: number, trim: string, pull: number): void {
  ctx.save();
  ctx.translate(hx, hy);
  if (kind === "bow") {
    drawBow(ctx, trim, pull, true);
    ctx.restore();
    return;
  }
  ctx.rotate(ang);
  switch (kind) {
    case "katana":
      bladeShape(ctx, 62, trim);
      break;
    case "shortsword":
      bladeShape(ctx, 40, trim);
      break;
    case "naginata": {
      line(ctx, -50, 0, 62, 0, 5, "#4A2E5A");
      ctx.beginPath();
      ctx.moveTo(58, -4);
      ctx.quadraticCurveTo(92, -16, 114, -5);
      ctx.lineTo(114, 2);
      ctx.lineTo(58, 4);
      ctx.closePath();
      fillStroke(ctx, STEEL, 3);
      ell(ctx, 58, 0, 5, 5, trim);
      break;
    }
    case "spear": {
      line(ctx, -44, 0, 54, 0, 5, "#7A4422");
      poly(
        ctx,
        [
          [52, -7],
          [98, 0],
          [52, 7],
        ],
        STEEL,
      );
      ell(ctx, 52, 0, 5, 5, trim);
      poly(
        ctx,
        [
          [46, 2],
          [38, 18],
          [50, 12],
        ],
        "#E0303A",
        2,
      );
      break;
    }
  }
  ctx.restore();
}

function drawEnemyWeapon(ctx: Ctx, kind: EnemyDef["weapon"], hx: number, hy: number, ang: number, pull: number): void {
  ctx.save();
  ctx.translate(hx, hy);
  if (kind === "bow") {
    drawBow(ctx, "#C9A24A", pull, false);
    ctx.restore();
    return;
  }
  ctx.rotate(ang);
  switch (kind) {
    case "club":
      line(ctx, -8, 0, 30, 0, 8, "#7A5432");
      line(ctx, 26, 0, 48, 0, 13, "#7A5432");
      inkLines(
        ctx,
        [
          [32, -8],
          [30, -15],
        ],
        3,
      );
      inkLines(
        ctx,
        [
          [40, -7],
          [41, -15],
        ],
        3,
      );
      inkLines(
        ctx,
        [
          [36, 8],
          [35, 15],
        ],
        3,
      );
      break;
    case "blade":
      line(ctx, -10, 0, 0, 0, 6, "#3A2A20");
      poly(
        ctx,
        [
          [0, -4],
          [34, -6],
          [44, 6],
          [32, 11],
          [0, 7],
        ],
        "#B8C0CC",
      );
      break;
    case "kanabo":
      line(ctx, -16, 0, 72, 0, 14, "#5A6072");
      for (let i = 8; i < 70; i += 12) {
        inkLines(
          ctx,
          [
            [i, -8],
            [i + 2, -16],
          ],
          4,
        );
        inkLines(
          ctx,
          [
            [i, 8],
            [i + 2, 16],
          ],
          4,
        );
      }
      ell(ctx, 4, 0, 8, 8, "#F6C544");
      break;
  }
  ctx.restore();
}

/* ---------- body parts ---------- */

function leg(ctx: Ctx, hx: number, hipY: number, a: number, fill: string, trim: string, w: number): void {
  const kx = hx + Math.sin(a) * 16;
  const ky = hipY + Math.cos(a) * 16;
  const fx = hx + Math.sin(a) * 31;
  const fy = hipY + Math.cos(a) * 31;
  line(ctx, hx, hipY, kx, ky, w, fill);
  line(ctx, kx, ky, fx, fy, w - 1, "#5A6288");
  box(ctx, fx - 7, fy - 5, 16, 10, 4, "#3A4066");
  ell(ctx, kx, ky, 4.5, 4.5, trim, 2);
}

function crest(ctx: Ctx, kind: Crest, cy: number, trim: string): void {
  ctx.save();
  ctx.translate(0, cy);
  switch (kind) {
    case "horn":
      poly(
        ctx,
        [
          [-14, -10],
          [-31, -31],
          [-24, -34],
          [-7, -17],
        ],
        "#F6F2E8",
      );
      poly(
        ctx,
        [
          [7, -15],
          [18, -38],
          [27, -35],
          [16, -12],
        ],
        "#F6F2E8",
      );
      ell(ctx, 0, -15, 4.5, 4.5, "#B14FD8", 2);
      break;
    case "crescent":
      ctx.beginPath();
      ctx.arc(4, -22, 17, Math.PI * 0.62, Math.PI * 1.92);
      ctx.arc(10, -18, 14, Math.PI * 1.86, Math.PI * 0.68, true);
      ctx.closePath();
      fillStroke(ctx, trim, 2.5);
      poly(
        ctx,
        [
          [-6, -14],
          [-2, -27],
          [4, -14],
        ],
        trim,
        2,
      );
      break;
    case "wing":
      poly(
        ctx,
        [
          [-16, -8],
          [-36, -24],
          [-22, -1],
        ],
        trim,
      );
      poly(
        ctx,
        [
          [12, -14],
          [30, -30],
          [22, -5],
        ],
        trim,
      );
      ell(ctx, 0, -15, 4, 4, trim, 2);
      break;
    case "antler":
      poly(
        ctx,
        [
          [-13, -13],
          [-20, -37],
          [-10, -29],
          [-8, -44],
          [-1, -26],
          [1, -15],
        ],
        trim,
      );
      poly(
        ctx,
        [
          [5, -16],
          [9, -39],
          [14, -28],
          [23, -41],
          [18, -17],
          [13, -12],
        ],
        trim,
      );
      break;
    case "fin":
      poly(
        ctx,
        [
          [-5, -15],
          [3, -37],
          [12, -14],
        ],
        trim,
      );
      break;
  }
  ctx.restore();
}

function eyes(ctx: Ctx, cy: number, expr: Expression): void {
  const y = cy + 7;
  if (expr === "hurt" || expr === "ko") {
    inkLines(
      ctx,
      [
        [0, y - 3],
        [5, y],
        [0, y + 3],
      ],
      2.5,
    );
    inkLines(
      ctx,
      [
        [10, y - 3],
        [15, y],
        [10, y + 3],
      ],
      2.5,
    );
    return;
  }
  const ry = expr === "shout" ? 4.6 : 4.2;
  ell(ctx, 4, y, 3.6, ry, "#FFFFFF", 2);
  ell(ctx, 13.5, y, 3.6, ry, "#FFFFFF", 2);
  ctx.fillStyle = OUT;
  ctx.beginPath();
  ctx.arc(5.3, y + 0.6, 1.9, 0, Math.PI * 2);
  ctx.arc(14.8, y + 0.6, 1.9, 0, Math.PI * 2);
  ctx.fill();
  inkLines(
    ctx,
    [
      [-0.5, y - 6.5],
      [7.5, -0 + y - 4.5],
    ],
    2.2,
  );
  inkLines(
    ctx,
    [
      [10, y - 4.5],
      [17.5, y - 6.5],
    ],
    2.2,
  );
}

function head(ctx: Ctx, c: CharDef, cy: number, expr: Expression): void {
  const col = c.colors;
  line(ctx, 0, cy + 14, 0, cy + 30, 10, col.skin);
  if (c.helmet) {
    box(ctx, -25, cy + 1, 24, 15, 6, col.dark);
    ell(ctx, 0, cy, 20, 19, col.primary);
    ctx.beginPath();
    ctx.ellipse(0, cy, 19, 18, 0, Math.PI * 0.52, Math.PI * 1.5);
    ctx.closePath();
    ctx.fillStyle = F(col.dark);
    ctx.fill();
    ell(ctx, 6, cy + 9, 12, 10, col.skin, 2.5);
    box(ctx, -21, cy - 4, 41, 7, 3, col.trim);
    crest(ctx, c.crest, cy, col.trim);
  } else {
    ctx.save();
    ctx.translate(0, cy);
    poly(
      ctx,
      [
        [-20, -6],
        [-36, -20],
        [-14, -14],
      ],
      col.hair,
    );
    poly(
      ctx,
      [
        [-10, -14],
        [-15, -39],
        [0, -18],
      ],
      col.hair,
    );
    poly(
      ctx,
      [
        [2, -16],
        [8, -41],
        [14, -16],
      ],
      col.hair,
    );
    poly(
      ctx,
      [
        [12, -12],
        [31, -27],
        [20, -5],
      ],
      col.hair,
    );
    ctx.restore();
    ell(ctx, -2, cy - 2, 21, 20, col.hair);
    ell(ctx, 6, cy + 9, 12.5, 10.5, col.skin, 2.5);
    box(ctx, -21, cy - 1, 39, 6, 3, col.trim);
    crest(ctx, c.crest, cy, col.trim);
  }
  eyes(ctx, cy, expr);
  if (expr === "shout") ell(ctx, 11, cy + 15, 3.2, 3.6, "#5A1A1A", 2);
  else if (expr === "normal") inkLines(ctx, [[8, cy + 15.5], [14, cy + 14.5]], 2);
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * 0.55;
  ell(ctx, -5, cy - 12, 5, 2.5, "#FFFFFF", 0);
  ctx.globalAlpha = a;
}

/* ---------- hero ---------- */

export function drawWarrior(ctx: Ctx, p: Pose, c: CharDef): void {
  FLASH = p.flash;
  const col = c.colors;
  const st = p.state;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.facing * p.scale, p.scale);
  ctx.globalAlpha = p.alpha;

  let rot = 0;
  let lift = 0;
  if (st === "down" || st === "dead") {
    rot = -Math.PI / 2;
    lift = -15;
  } else if (st === "getup") {
    const k = clamp01(p.t / 0.45);
    rot = (-Math.PI / 2) * (1 - k);
    lift = -15 * (1 - k);
  } else if (st === "hurt") {
    rot = -0.28;
  } else if (st === "attack" && p.step !== 2) {
    rot = 0.08;
  }
  ctx.translate(0, lift);
  ctx.rotate(rot);

  if (st === "special") {
    const sx = Math.cos(p.t * 20);
    ctx.scale(Math.abs(sx) < 0.12 ? (sx < 0 ? -0.12 : 0.12) : sx, 1);
  }

  const sw = st === "walk" ? Math.sin(p.walk * Math.PI * 2) : 0;
  const bob = st === "walk" ? Math.abs(Math.cos(p.walk * Math.PI * 2)) * 2.5 : st === "idle" ? Math.sin(p.t * 2.6) * 1.3 : 0;
  const hipY = -37 - bob;
  const shY = -63 - bob;
  const headY = -88 - bob;

  let legA = sw * 0.6;
  let legB = -sw * 0.6;
  let armF = 1.25 + sw * 0.3;
  let armB = 1.7 - sw * 0.3;
  let wAng = c.weapon === "naginata" || c.weapon === "spear" ? -0.6 : 1.0;
  let extend = 0;
  let pull = 0;

  if (st === "attack") {
    const wind = clamp01(p.t / p.hitAt);
    const swing = p.t < p.hitAt ? 0 : clamp01((p.t - p.hitAt) / Math.max(0.01, p.dur - p.hitAt));
    const e = 1 - Math.pow(1 - swing, 3);
    if (c.weapon === "bow") {
      armF = -0.08;
      armB = p.t < p.hitAt ? lerp(-0.08, 0.3, wind) : 0.9;
      pull = p.t < p.hitAt ? wind : 0;
    } else if (p.step === 0) {
      armF = lerp(lerp(1.25, -1.5, wind), 0.55, e);
      wAng = lerp(lerp(1.0, -2.5, wind), 0.25, e);
    } else if (p.step === 1) {
      armF = lerp(lerp(1.25, -2.2, wind), 1.0, e);
      wAng = lerp(lerp(1.0, -2.9, wind), 1.5, e);
    } else if (p.step === 2) {
      armF = -0.05;
      wAng = 0;
      extend = p.t < p.hitAt ? -10 * wind : 30 * (1 - Math.pow(1 - swing, 2));
    } else {
      armF = -0.4;
      wAng = p.t * 24;
    }
    if (p.z > 0) {
      legA = 0.55;
      legB = -0.35;
    }
  } else if (st === "special") {
    armF = -0.3;
    armB = 2.4;
    wAng = p.t * 24;
    extend = 12;
    legA = 0.3;
    legB = -0.3;
  } else if (st === "jump") {
    armF = -1.3;
    armB = 2.3;
    wAng = -1.4;
    legA = 0.55;
    legB = -0.35;
  } else if (st === "hurt" || st === "down" || st === "dead" || st === "getup") {
    armF = -0.9;
    armB = 2.6;
    wAng = -1.0;
    legA = 0.25;
    legB = -0.05;
  }

  const isBow = c.weapon === "bow";
  const fx0 = 10;
  const fy0 = shY + 3;
  const hfX = fx0 + Math.cos(armF) * 24 + extend;
  const hfY = fy0 + Math.sin(armF) * 24;

  // back arm
  const bx = -10;
  const by = shY + 3;
  const hbX = isBow ? hfX - 4 - pull * 14 : bx + Math.cos(armB) * 24;
  const hbY = isBow ? hfY : by + Math.sin(armB) * 24;
  line(ctx, bx, by, hbX, hbY, 9, col.dark);
  ell(ctx, hbX, hbY, 5.5, 5.5, col.dark);

  // back leg
  leg(ctx, -5, hipY, legB, col.dark, col.trim, 11);

  // skirt plates
  box(ctx, -17, hipY - 9, 34, 21, 6, col.primary);
  inkLines(
    ctx,
    [
      [-6, hipY - 3],
      [-6, hipY + 9],
      [6, hipY + 9],
      [6, hipY - 3],
    ],
    2,
  );

  // torso
  box(ctx, -15, shY - 4, 30, 33, 8, col.primary);
  box(ctx, -13, hipY - 16, 12, 11, 4, col.dark, 0);
  box(ctx, -3, shY + 2, 15, 10, 4, col.light, 2);
  box(ctx, -16, hipY - 11, 32, 7, 2, col.trim);
  box(ctx, -4, hipY - 12, 8, 9, 2, OUT, 0);

  head(ctx, c, headY, p.expr);

  // front leg
  leg(ctx, 6, hipY, legA, col.primary, col.trim, 11);

  // shoulder pads
  box(ctx, -27, shY - 10, 20, 17, 6, col.dark);
  box(ctx, 7, shY - 10, 23, 19, 7, col.primary);
  box(ctx, 10, shY - 8, 17, 6, 3, col.light, 0);

  // front arm + weapon
  line(ctx, fx0, fy0, hfX, hfY, 9, col.primary);
  ell(ctx, hfX, hfY, 5.5, 5.5, col.dark);
  drawWeapon(ctx, c.weapon, hfX, hfY, wAng, col.trim, pull);

  ctx.restore();
  FLASH = false;
}

/* ---------- oni ---------- */

function oniHead(ctx: Ctx, d: EnemyDef, cy: number, expr: Expression): void {
  ctx.save();
  ctx.translate(0, cy);
  poly(ctx, [[-18, -8], [-34, -18], [-20, -22]], "#1E1A2A");
  poly(ctx, [[-10, -16], [-14, -34], [0, -22]], "#1E1A2A");
  poly(ctx, [[4, -18], [12, -34], [16, -18]], "#1E1A2A");
  ctx.restore();
  line(ctx, 0, cy + 16, 0, cy + 32, 14, d.skin);
  ell(ctx, 0, cy, 23, 22, d.skin);
  ctx.beginPath();
  ctx.ellipse(0, cy, 22, 21, 0, Math.PI * 0.1, Math.PI * 0.9);
  ctx.closePath();
  ctx.fillStyle = F(d.skinDark);
  ctx.fill();

  const armored = !!d.armor;
  ctx.save();
  ctx.translate(0, cy);
  if (armored) {
    box(ctx, -27, 0, 26, 15, 7, d.armor ?? "#243A8C");
    ell(ctx, 0, -12, 24, 14, d.armor ?? "#243A8C");
    box(ctx, -24, -4, 47, 7, 3, "#F6C544");
    poly(ctx, [[-16, -10], [-40, -36], [-30, -40], [-8, -18]], "#F6F2E8");
    poly(ctx, [[10, -14], [30, -42], [40, -37], [18, -10]], "#F6F2E8");
    ell(ctx, 2, -20, 4.5, 4.5, "#E0303A", 2);
  } else {
    poly(ctx, [[-12, -15], [-19, -35], [-5, -20]], "#F6F2E8");
    poly(ctx, [[7, -19], [15, -37], [17, -15]], "#F6F2E8");
  }
  ctx.restore();

  const y = cy + 5;
  if (expr === "hurt" || expr === "ko") {
    inkLines(
      ctx,
      [
        [-2, y - 4],
        [6, y + 4],
        [6, y - 4],
        [-2, y + 4],
      ],
      2.6,
    );
    inkLines(
      ctx,
      [
        [11, y - 4],
        [19, y + 4],
        [19, y - 4],
        [11, y + 4],
      ],
      2.6,
    );
  } else {
    ell(ctx, 3, y, 5.5, 4.4, "#FFE36A", 2);
    ell(ctx, 15.5, y, 5, 4.4, "#FFE36A", 2);
    ctx.fillStyle = OUT;
    ctx.beginPath();
    ctx.arc(4.5, y + 0.5, 2, 0, Math.PI * 2);
    ctx.arc(16.5, y + 0.5, 2, 0, Math.PI * 2);
    ctx.fill();
    inkLines(
      ctx,
      [
        [-3, y - 8],
        [8, y - 3],
      ],
      3,
    );
    inkLines(
      ctx,
      [
        [11, y - 3],
        [21, y - 8],
      ],
      3,
    );
  }
  const open = expr === "shout" ? 1.5 : 1;
  ell(ctx, 10, cy + 15, 8, 4.4 * open, "#3A0F16", 2);
  poly(
    ctx,
    [
      [4, cy + 13],
      [6, cy + 6],
      [9, cy + 13],
    ],
    "#FFFFFF",
    1.5,
  );
  poly(
    ctx,
    [
      [13, cy + 13],
      [16, cy + 7],
      [18, cy + 13],
    ],
    "#FFFFFF",
    1.5,
  );
}

export function drawOni(ctx: Ctx, p: Pose, d: EnemyDef): void {
  FLASH = p.flash;
  const st = p.state;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.facing * p.scale, p.scale);
  ctx.globalAlpha = p.alpha;

  let rot = 0;
  let lift = 0;
  if (st === "down" || st === "dead") {
    rot = -Math.PI / 2;
    lift = -18;
  } else if (st === "getup") {
    const k = clamp01(p.t / 0.45);
    rot = (-Math.PI / 2) * (1 - k);
    lift = -18 * (1 - k);
  } else if (st === "hurt") {
    rot = -0.28;
  }
  ctx.translate(0, lift);
  ctx.rotate(rot);

  const sw = st === "walk" ? Math.sin(p.walk * Math.PI * 2) : 0;
  const bob = st === "walk" ? Math.abs(Math.cos(p.walk * Math.PI * 2)) * 3 : st === "idle" ? Math.sin(p.t * 3) * 1.5 : 0;
  const hipY = -38 - bob;
  const shY = -70 - bob;
  const headY = -98 - bob;

  let legA = sw * 0.55;
  let legB = -sw * 0.55;
  let armF = 1.1 + sw * 0.4;
  let armB = 1.5 - sw * 0.4;
  let wAng = 0.9;
  let pull = 0;

  if (st === "windup") {
    armF = -2.2;
    wAng = -2.9;
    legA = 0.3;
    legB = -0.2;
  } else if (st === "attack") {
    const wind = clamp01(p.t / p.hitAt);
    const swing = p.t < p.hitAt ? 0 : clamp01((p.t - p.hitAt) / Math.max(0.01, p.dur - p.hitAt));
    const e = 1 - Math.pow(1 - swing, 3);
    if (p.step === 9) {
      rot = 0.3;
      armF = -0.6;
      wAng = 0.2;
    } else {
      armF = lerp(lerp(-2.2, -2.5, wind), 0.9, e);
      wAng = lerp(lerp(-2.9, -3.0, wind), 1.3, e);
      ctx.rotate(0.18 * e);
    }
  } else if (st === "shoot") {
    armF = -0.05;
    armB = -0.05;
    wAng = 0;
    pull = p.t < p.hitAt ? clamp01(p.t / p.hitAt) : 0;
  } else if (st === "hurt" || st === "down" || st === "dead" || st === "getup") {
    armF = -1.0;
    armB = 2.4;
    wAng = -1.2;
    legA = 0.25;
    legB = -0.05;
  }

  const ax = 14;
  const ay = shY + 4;
  const hx = ax + Math.cos(armF) * 28;
  const hy = ay + Math.sin(armF) * 28;
  const isBow = d.weapon === "bow";
  const hbX = isBow ? hx - 4 - pull * 14 : -14 + Math.cos(armB) * 26;
  const hbY = isBow ? hy : shY + 4 + Math.sin(armB) * 26;

  // back arm
  line(ctx, -14, shY + 4, hbX, hbY, 13, d.skinDark);
  ell(ctx, hbX, hbY, 8, 8, d.skinDark);
  // back leg
  leg(ctx, -8, hipY, legB, d.skinDark, "#3A2A20", 14);

  // loincloth + rope belt
  box(ctx, -21, hipY - 10, 42, 25, 7, d.cloth);
  box(ctx, -22, hipY - 13, 44, 7, 3, "#D9A441");

  // torso
  ell(ctx, 0, shY + 21, 27, 25, d.skin);
  ctx.beginPath();
  ctx.ellipse(2, shY + 29, 21, 13, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = F(d.skinDark);
  ctx.fill();
  if (d.armor) {
    box(ctx, -19, shY + 2, 40, 28, 9, d.armor);
    box(ctx, -14, shY + 7, 14, 8, 4, "#4E6AD0", 0);
    box(ctx, -20, shY + 22, 42, 6, 3, "#F6C544", 2);
  } else {
    inkLines(
      ctx,
      [
        [-12, shY + 10],
        [-4, shY + 18],
      ],
      2.2,
    );
    inkLines(
      ctx,
      [
        [12, shY + 10],
        [4, shY + 18],
      ],
      2.2,
    );
  }

  oniHead(ctx, d, headY, p.expr);

  // front leg
  leg(ctx, 8, hipY, legA, d.skin, "#3A2A20", 14);

  // shoulder pad
  if (d.armor) {
    box(ctx, 8, shY - 12, 28, 21, 8, d.armor);
    box(ctx, 12, shY - 9, 20, 6, 3, "#4E6AD0", 0);
  }

  // front arm + weapon
  line(ctx, ax, ay, hx, hy, 13, d.skin);
  ell(ctx, hx, hy, 8, 8, d.skin);
  drawEnemyWeapon(ctx, d.weapon, hx, hy, wAng, pull);

  ctx.restore();
  FLASH = false;
}

/* ---------- small icons ---------- */

export function drawHelmetIcon(ctx: Ctx, x: number, y: number, r: number, primary: string, trim: string): void {
  FLASH = false;
  ell(ctx, x, y, r, r * 0.95, primary, 2.5);
  box(ctx, x - r, y - r * 0.25, r * 2, r * 0.4, 2, trim, 1.5);
  poly(
    ctx,
    [
      [x - r * 0.25, y - r * 0.85],
      [x + r * 0.15, y - r * 1.7],
      [x + r * 0.55, y - r * 0.8],
    ],
    trim,
    1.5,
  );
}

export function drawPickup(ctx: Ctx, kind: PickupKind, x: number, y: number, t: number): void {
  FLASH = false;
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 5) * 2);
  switch (kind) {
    case "onigiri":
      poly(
        ctx,
        [
          [0, -15],
          [16, 10],
          [-16, 10],
        ],
        "#FFFFFF",
      );
      box(ctx, -6, 0, 12, 10, 2, "#1E2A1E", 2);
      break;
    case "coin":
      ell(ctx, 0, 0, 11, 11, "#F6C544");
      ell(ctx, 0, 0, 6, 6, "#FFE98A", 1.5);
      break;
    case "scroll":
      box(ctx, -13, -6, 26, 12, 3, "#F1E2B8");
      box(ctx, -16, -8, 6, 16, 2, "#D0402E", 2);
      box(ctx, 10, -8, 6, 16, 2, "#D0402E", 2);
      break;
    case "elixir":
      box(ctx, -7, -4, 14, 15, 5, "#E0303A");
      box(ctx, -3, -13, 6, 10, 2, "#B02028");
      box(ctx, -4, 1, 4, 5, 1, "#FFB0B0", 0);
      break;
  }
  ctx.restore();
}

export function drawProjectile(ctx: Ctx, pr: Projectile, x: number, y: number): void {
  FLASH = false;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pr.facing, 1);
  if (pr.kind === "fireball") {
    ell(ctx, -6, 0, 18, 12, "#FF7A2A", 2.5);
    ell(ctx, 2, 0, 10, 8, "#FFE36A", 0);
  } else {
    const own = pr.owner === "player";
    const c = own ? "#7FD4FF" : "#D9A441";
    const tl = pr.kind === "power" ? 54 : 28;
    ctx.beginPath();
    ctx.moveTo(-tl, 0);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.globalAlpha *= 0.55;
    ctx.fill();
    ctx.globalAlpha /= 0.55;
    const w = pr.kind === "power" ? 1.5 : 1;
    line(ctx, -14 * w, 0, 14 * w, 0, 3, "#6B4A2E");
    poly(
      ctx,
      [
        [12 * w, -4.5],
        [23 * w, 0],
        [12 * w, 4.5],
      ],
      own ? "#EAF6FF" : "#D0D4DC",
      2,
    );
    poly(
      ctx,
      [
        [-14 * w, -4],
        [-21 * w, -8],
        [-12 * w, 0],
        [-21 * w, 8],
        [-14 * w, 4],
      ],
      "#FFFFFF",
      1.5,
    );
  }
  ctx.restore();
}
