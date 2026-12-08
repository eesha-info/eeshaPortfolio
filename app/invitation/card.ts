/**
 * Draws the shareable invitation card (1080 × 1350 JPG, WhatsApp's 4:5)
 * entirely in the browser with Canvas 2D, using the page's own web fonts.
 * Nothing is uploaded anywhere.
 */
import type { Copy } from "./copy";

export const CARD_W = 1080;
export const CARD_H = 1350;

type Fonts = { script: string; serif: string; caps: string; arabic: string };

type EventLine = {
  title: string;
  day: string;
  date: string;
  time: string;
  venueName: string;
  venueArea: string;
};

export type CardInput = {
  t: Copy;
  guest: string;
  link: string;
  events: EventLine[];
};

const C = {
  ivory: "#fbf6ea",
  paper: "#fffcf4",
  blush: "#f3ddd4",
  gold: "#b8892f",
  goldSoft: "#d8bb7a",
  goldPale: "#ecdcb3",
  emerald: "#0f4d3a",
  maroon: "#7a1f33",
  ink: "#3b3226",
  inkSoft: "#6c5f4c",
};

/** Same jewel-tone spectrum as the on-page foil name. */
const FOIL = ["#b5476b", "#c9733f", "#d4a03a", "#5f9e6e", "#2f8a8a", "#4a6fb5", "#8a5ab8", "#c2508a"];

/* ─── fonts ─── */

function readFonts(root: Element): Fonts {
  const cs = getComputedStyle(root);
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  return {
    script: v("--f-script", "cursive"),
    serif: v("--f-serif", "Georgia, serif"),
    caps: v("--f-caps", "Georgia, serif"),
    arabic: v("--f-arabic", "serif"),
  };
}

async function loadFonts(f: Fonts, samples: Record<keyof Fonts, string>) {
  if (!document.fonts) return;
  const jobs: Promise<unknown>[] = [];
  for (const [key, fam] of Object.entries(f) as [keyof Fonts, string][]) {
    for (const style of ["", "italic ", "700 "]) {
      jobs.push(document.fonts.load(`${style}48px ${fam}`, samples[key]).catch(() => undefined));
    }
  }
  await Promise.all(jobs);
  await document.fonts.ready;
}

/* ─── drawing helpers ─── */

type Ctx = CanvasRenderingContext2D;

function setFont(ctx: Ctx, family: string, size: number, opts: { italic?: boolean; weight?: number } = {}) {
  ctx.font = `${opts.italic ? "italic " : ""}${opts.weight ?? 400} ${size}px ${family}`;
}

/** Shrinks the size until the text fits maxW. Returns the size used. */
function fitFont(ctx: Ctx, text: string, family: string, size: number, maxW: number, opts?: { italic?: boolean; weight?: number }) {
  let s = size;
  setFont(ctx, family, s, opts);
  while (s > 12 && ctx.measureText(text).width > maxW) {
    s -= 2;
    setFont(ctx, family, s, opts);
  }
  return s;
}

function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function centerText(ctx: Ctx, text: string, x: number, y: number, color: string, spacing = 0) {
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  if ("letterSpacing" in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  ctx.fillText(text, x, y);
  if ("letterSpacing" in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = "0px";
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The same rose as the page's SVG ornament (viewBox 48). */
const ROSE: [string, string, "fill" | "stroke"][] = [
  ["M4 34 C9 26 17 26 20 31 C15 36 9 37 4 34 Z", "#86a886", "fill"],
  ["M44 34 C39 26 31 26 28 31 C33 36 39 37 44 34 Z", "#6f9474", "fill"],
  ["M24 44 C20 38 21 32 24 30 C27 32 28 38 24 44 Z", "#7a9f7c", "fill"],
  ["M38 22 A14 14 0 1 1 10 22 A14 14 0 1 1 38 22 Z", "#eab0bc", "fill"],
  ["M12 20 C14 13 21 10 27 12 C32 14 35 19 34 25", "#f5d0d7", "fill"],
  ["M15 27 C15 20 19 16 24 16 C29 16 32 20 31 24", "#c86f86", "stroke"],
  ["M19 24 C19 21 21 19.5 24 19.5 C27 19.5 28 22 27 24 C26 26 23 26.5 22 25", "#c86f86", "stroke"],
];

function rose(ctx: Ctx, cx: number, cy: number, size: number, rot = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(size / 48, size / 48);
  ctx.translate(-24, -24);
  ctx.shadowColor = "rgba(120, 60, 60, 0.18)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  for (const [d, color, mode] of ROSE) {
    const p = new Path2D(d);
    if (mode === "fill") {
      ctx.fillStyle = color;
      ctx.fill(p);
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      ctx.stroke(p);
    }
  }
  ctx.restore();
}

function divider(ctx: Ctx, cx: number, y: number, half: number) {
  ctx.save();
  ctx.strokeStyle = C.goldSoft;
  ctx.fillStyle = C.gold;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - half, y);
  ctx.lineTo(cx - 34, y);
  ctx.moveTo(cx + 34, y);
  ctx.lineTo(cx + half, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, y - 9);
  ctx.lineTo(cx + 9, y);
  ctx.lineTo(cx, y + 9);
  ctx.lineTo(cx - 9, y);
  ctx.closePath();
  ctx.fill();
  for (const dx of [-22, 22]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx, y, 8, 3.6, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.6;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/* ─── the card ─── */

export async function renderCard(root: Element, input: CardInput): Promise<HTMLCanvasElement> {
  const { t, guest, link, events } = input;
  const fonts = readFonts(root);
  await loadFonts(fonts, {
    script: `${guest}${t.groom}${t.bride}${t.names.with}${t.dua.family}`,
    serif: `${t.card.invite}${events.map((e) => e.day + e.date + e.time + e.venueName + e.venueArea).join("")}${t.card.open}`,
    caps: `${t.card.kicker}${t.names.inshallah}${events.map((e) => e.title).join("")}`,
    arabic: "بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ",
  });

  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d")!;
  const cx = CARD_W / 2;
  const isHi = t.lang === "hi";
  const capsSpacing = isHi ? 0 : 6;

  /* background: blush wall with a faint lattice */
  const bg = ctx.createRadialGradient(cx, CARD_H * 0.42, 80, cx, CARD_H * 0.5, CARD_H * 0.8);
  bg.addColorStop(0, "#fff7ec");
  bg.addColorStop(0.55, "#f8e7dc");
  bg.addColorStop(1, "#ecd2c6");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.save();
  ctx.strokeStyle = "rgba(201, 164, 106, 0.22)";
  ctx.lineWidth = 1.2;
  for (let y = 0; y < CARD_H + 60; y += 60) {
    for (let x = (y / 60) % 2 ? 30 : 0; x < CARD_W + 60; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, y - 14);
      ctx.lineTo(x + 14, y);
      ctx.lineTo(x, y + 14);
      ctx.lineTo(x - 14, y);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();

  /* outer gold frame */
  ctx.save();
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 3;
  roundRect(ctx, 26, 26, CARD_W - 52, CARD_H - 52, 18);
  ctx.stroke();
  ctx.strokeStyle = C.goldSoft;
  ctx.lineWidth = 1.2;
  roundRect(ctx, 38, 38, CARD_W - 76, CARD_H - 76, 12);
  ctx.stroke();
  ctx.restore();

  /* arch panel — crown from the page's arch path, stretched vertically */
  const AX = 100;
  const AW = CARD_W - 2 * AX;
  const top = 70;
  const crownH = 300;
  const bottom = CARD_H - 62;
  const sx = AW / 300;
  const sy = crownH / 160;
  const archPath = (inset: number) => {
    const p = new Path2D();
    const X = (v: number) => AX + v * sx;
    const Y = (v: number) => top + v * sy;
    p.moveTo(X(14 + inset), bottom - inset * 0.6);
    p.lineTo(X(14 + inset), Y(150));
    p.bezierCurveTo(X(14 + inset), Y(90 + inset), X(92 + inset * 0.6), Y(46 + inset), X(150), Y(8 + inset * 1.3));
    p.bezierCurveTo(X(208 - inset * 0.6), Y(46 + inset), X(286 - inset), Y(90 + inset), X(286 - inset), Y(150));
    p.lineTo(X(286 - inset), bottom - inset * 0.6);
    p.closePath();
    return p;
  };
  ctx.save();
  ctx.shadowColor = "rgba(150, 100, 60, 0.25)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  const fill = ctx.createLinearGradient(0, top, 0, bottom);
  fill.addColorStop(0, "#fffdf8");
  fill.addColorStop(1, "#fbf3e3");
  ctx.fillStyle = fill;
  ctx.fill(archPath(0));
  ctx.restore();
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 3.5;
  ctx.stroke(archPath(0));
  ctx.save();
  ctx.setLineDash([7, 8]);
  ctx.strokeStyle = C.goldSoft;
  ctx.lineWidth = 1.6;
  ctx.stroke(archPath(12));
  ctx.restore();

  /* roses on the arch */
  rose(ctx, cx, top + 6, 74);
  rose(ctx, AX + 14 * sx, top + 150 * sy - 8, 58, -0.4);
  rose(ctx, AX + 286 * sx, top + 150 * sy - 8, 58, 0.4);
  rose(ctx, AX + 14 * sx, bottom, 56);
  rose(ctx, AX + 286 * sx, bottom, 56);

  /* ── content ── */
  const maxW = AW - 170;
  let y = 245;

  // Bismillah
  ctx.direction = "rtl";
  fitFont(ctx, "بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ", fonts.arabic, 52, 560, { weight: 700 });
  centerText(ctx, "بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ", cx, y, C.emerald);
  ctx.direction = "ltr";

  // kicker + guest name (foil)
  y += 78;
  setFont(ctx, fonts.caps, isHi ? 30 : 24, { weight: 600 });
  centerText(ctx, isHi ? t.card.kicker : t.card.kicker.toUpperCase(), cx, y, C.gold, capsSpacing);

  y += isHi ? 100 : 108;
  const nameSize = fitFont(ctx, guest, fonts.script, isHi ? 84 : 104, maxW);
  const nameW = ctx.measureText(guest).width;
  const foil = ctx.createLinearGradient(cx - nameW / 2, 0, cx + nameW / 2, 0);
  FOIL.forEach((c, i) => foil.addColorStop(i / (FOIL.length - 1), c));
  ctx.save();
  ctx.shadowColor = "rgba(60, 30, 60, 0.25)";
  ctx.shadowOffsetY = 2;
  ctx.shadowBlur = 2;
  ctx.fillStyle = foil;
  ctx.textAlign = "center";
  ctx.fillText(guest, cx, y);
  ctx.restore();
  void nameSize;

  // invite line
  y += 70;
  setFont(ctx, fonts.serif, isHi ? 30 : 32, { italic: !isHi });
  for (const line of wrap(ctx, t.card.invite, maxW - 40)) {
    centerText(ctx, line, cx, y, C.ink);
    y += isHi ? 48 : 44;
  }

  // couple
  y += isHi ? 44 : 50;
  fitFont(ctx, t.groom, fonts.script, isHi ? 70 : 86, maxW);
  centerText(ctx, t.groom, cx, y, C.emerald);
  y += isHi ? 62 : 66;
  setFont(ctx, fonts.script, isHi ? 44 : 54);
  centerText(ctx, t.names.with, cx, y, C.maroon);
  y += isHi ? 78 : 82;
  fitFont(ctx, t.bride, fonts.script, isHi ? 70 : 86, maxW);
  centerText(ctx, t.bride, cx, y, C.emerald);

  // divider
  y += 50;
  divider(ctx, cx, y, 220);

  // events — two columns
  y += 62;
  const colW = (maxW - 40) / 2;
  const cols = [cx - colW / 2 - 20, cx + colW / 2 + 20];
  const evTop = y;
  let evBottom = y;
  events.slice(0, 2).forEach((ev, i) => {
    let ey = evTop;
    const x = cols[i];
    setFont(ctx, fonts.caps, isHi ? 30 : 24, { weight: 700 });
    centerText(ctx, isHi ? ev.title : ev.title.toUpperCase(), x, ey, C.maroon, isHi ? 0 : 3);
    ey += 46;
    fitFont(ctx, `${ev.day}, ${ev.date}`, fonts.serif, isHi ? 26 : 28, colW, { weight: 700 });
    centerText(ctx, `${ev.day}, ${ev.date}`, x, ey, C.emerald);
    ey += 38;
    setFont(ctx, fonts.serif, isHi ? 25 : 27, { weight: 600 });
    centerText(ctx, ev.time, x, ey, C.ink);
    ey += 40;
    setFont(ctx, fonts.serif, isHi ? 22 : 24, { italic: !isHi });
    for (const line of [...wrap(ctx, ev.venueName, colW), ...wrap(ctx, ev.venueArea, colW)].slice(0, 3)) {
      centerText(ctx, line, x, ey, C.inkSoft);
      ey += isHi ? 34 : 31;
    }
    evBottom = Math.max(evBottom, ey);
  });
  // thin gold rule between columns
  ctx.strokeStyle = C.goldPale;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, evTop - 20);
  ctx.lineTo(cx, evBottom - 20);
  ctx.stroke();

  // Insha Allah
  y = Math.max(evBottom + 18, 1120);
  setFont(ctx, fonts.caps, isHi ? 28 : 24, { weight: 600 });
  centerText(ctx, `✦  ${isHi ? t.names.inshallah : t.names.inshallah.toUpperCase()}  ✦`, cx, y, C.maroon, capsSpacing);

  // sign-off
  y += isHi ? 56 : 58;
  setFont(ctx, fonts.script, isHi ? 32 : 40);
  centerText(ctx, t.dua.family, cx, y, C.emerald);

  // link
  y += 44;
  setFont(ctx, fonts.serif, 22, { italic: !isHi });
  centerText(ctx, `${t.card.open}:`, cx, y, C.inkSoft);
  y += 32;
  const shown = decodeLink(link);
  fitFont(ctx, shown, "ui-monospace, Menlo, Consolas, monospace", 22, maxW);
  centerText(ctx, shown, cx, y, C.gold);

  return canvas;
}

function decodeLink(link: string) {
  const bare = link.replace(/^https?:\/\//, "");
  try {
    return decodeURIComponent(bare);
  } catch {
    return bare;
  }
}

export function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/jpeg", quality),
  );
}
