#!/usr/bin/env node
/**
 * First Lady Creations — print sign generator.
 *
 * Renders three 300 DPI print-ready PNGs into /home/team/shared/design/signs:
 *   1. flc-tabletop-sign-black-gold.png   (5 x 7 in, black & gold)
 *   2. flc-tabletop-sign-ivory-gold.png   (5 x 7 in, ivory & gold)
 *   3. flc-vendor-banner.png              (24 x 60 in, black & gold)
 *
 * The approved master logo (public/logo-1.png) is composited as-is at its true
 * aspect ratio — never redrawn. The QR codes are generated programmatically from
 * the destination URL with the `qrcode` library (no AI-drawn patterns), then every
 * rendered QR is decoded back out of the finished PNG and checked against the URL.
 *
 * Run:  node scripts/make-signs.mjs     (deps: see scripts/install-deps.sh)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import QRCode from 'qrcode';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import jsQR from 'jsqr';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(__dirname, '..');
const OUT_DIR = path.resolve(SITE, '../design/signs');
const PDF_DIR = path.resolve(SITE, '../design/print');
const LOGO_PATH = path.join(SITE, 'public/logo-1.png');
const FONT_DIR = path.join(__dirname, 'fonts');
const DPI = 300;

const DESTINATION_URL = 'https://a48e15d52889a5800539b3a8f24b0732.cto.site';

/* ------------------------------------------------------------------ palette */

const GOLD = { deep: '#6B4B10', mid: '#C9A227', pale: '#FFF6D2', shadow: '#7A5713' };
const INK = '#070707';

/* --------------------------------------------------------------- primitives */

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Polished-gold gradients + sheen reused by every sign. */
function defs() {
  return `
  <defs>
    <linearGradient id="goldDiag" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7A5713"/>
      <stop offset="0.13" stop-color="#C9A227"/>
      <stop offset="0.27" stop-color="#FFF6D2"/>
      <stop offset="0.40" stop-color="#C9A227"/>
      <stop offset="0.55" stop-color="#7A5713"/>
      <stop offset="0.68" stop-color="#E4C55F"/>
      <stop offset="0.82" stop-color="#FFFBE8"/>
      <stop offset="0.92" stop-color="#B8912A"/>
      <stop offset="1" stop-color="#6B4B10"/>
    </linearGradient>
    <linearGradient id="goldHoriz" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#6B4B10"/>
      <stop offset="0.16" stop-color="#C9A227"/>
      <stop offset="0.34" stop-color="#FFF6D2"/>
      <stop offset="0.5" stop-color="#D9B949"/>
      <stop offset="0.66" stop-color="#FFF6D2"/>
      <stop offset="0.84" stop-color="#C9A227"/>
      <stop offset="1" stop-color="#6B4B10"/>
    </linearGradient>
    <linearGradient id="goldVert" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6B4B10"/>
      <stop offset="0.2" stop-color="#C9A227"/>
      <stop offset="0.42" stop-color="#FFF6D2"/>
      <stop offset="0.6" stop-color="#C9A227"/>
      <stop offset="0.8" stop-color="#8A6414"/>
      <stop offset="1" stop-color="#6B4B10"/>
    </linearGradient>
    <linearGradient id="goldText" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#E2C266"/>
      <stop offset="0.30" stop-color="#FFF6D2"/>
      <stop offset="0.52" stop-color="#F1D97F"/>
      <stop offset="0.78" stop-color="#C9A227"/>
      <stop offset="1" stop-color="#A67F1C"/>
    </linearGradient>
    <linearGradient id="goldDeep" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5F420C"/>
      <stop offset="0.34" stop-color="#A9821F"/>
      <stop offset="0.62" stop-color="#7A5713"/>
      <stop offset="1" stop-color="#4E3608"/>
    </linearGradient>
    <radialGradient id="goldBoss" cx="0.36" cy="0.30" r="0.78">
      <stop offset="0" stop-color="#FFFDF0"/>
      <stop offset="0.34" stop-color="#E9CE74"/>
      <stop offset="0.68" stop-color="#C9A227"/>
      <stop offset="1" stop-color="#6B4B10"/>
    </radialGradient>
    <radialGradient id="sheen" cx="0.5" cy="0.26" r="0.80">
      <stop offset="0" stop-color="#FFF3C4" stop-opacity="0.10"/>
      <stop offset="0.55" stop-color="#C9A227" stop-opacity="0.035"/>
      <stop offset="1" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vignetteIvory" cx="0.5" cy="0.40" r="0.80">
      <stop offset="0" stop-color="#FFFDF6"/>
      <stop offset="0.6" stop-color="#F8F1E1"/>
      <stop offset="1" stop-color="#EBE0C8"/>
    </radialGradient>
  </defs>`;
}

/** A diamond finial — the logo's crystal diamond, reduced to its facets. */
function diamond(cx, cy, r, fill = 'url(#goldBoss)') {
  return `<g>
    <path d="M${cx},${cy - r} L${cx + r * 0.62},${cy} L${cx},${cy + r} L${cx - r * 0.62},${cy} Z"
          fill="${fill}" stroke="${GOLD.shadow}" stroke-width="${r * 0.06}"/>
    <path d="M${cx},${cy - r} L${cx},${cy + r}" stroke="#FFFDF0" stroke-opacity="0.55" stroke-width="${r * 0.05}"/>
    <path d="M${cx - r * 0.62},${cy} L${cx + r * 0.62},${cy}" stroke="#FFFDF0" stroke-opacity="0.30" stroke-width="${r * 0.04}"/>
  </g>`;
}

/**
 * Ornamental flourish: a mirrored pair of gold swashes with a central diamond,
 * echoing the scrollwork under the wordmark in the master logo.
 */
function flourish(cx, cy, w, { stroke = 'url(#goldHoriz)', sw = 0.0065 } = {}) {
  const s = w / 2;
  const line = w * sw;
  const side = (d) => `
    <path d="M${cx + d * s * 0.10},${cy}
             C${cx + d * s * 0.30},${cy - w * 0.085} ${cx + d * s * 0.58},${cy - w * 0.052} ${cx + d * s * 0.66},${cy + w * 0.012}
             C${cx + d * s * 0.72},${cy + w * 0.070} ${cx + d * s * 0.60},${cy + w * 0.098} ${cx + d * s * 0.555},${cy + w * 0.036}
             C${cx + d * s * 0.525},${cy - w * 0.010} ${cx + d * s * 0.585},${cy - w * 0.014} ${cx + d * s * 0.625},${cy + w * 0.012}"
          fill="none" stroke="${stroke}" stroke-width="${line}" stroke-linecap="round"/>
    <path d="M${cx + d * s * 0.12},${cy + w * 0.012}
             C${cx + d * s * 0.34},${cy + w * 0.075} ${cx + d * s * 0.62},${cy + w * 0.062} ${cx + d * s * 0.86},${cy + w * 0.004}
             C${cx + d * s * 0.93},${cy - w * 0.012} ${cx + d * s * 0.96},${cy - w * 0.030} ${cx + d * s * 0.995},${cy - w * 0.026}"
          fill="none" stroke="${stroke}" stroke-width="${line * 0.8}" stroke-linecap="round"/>
    <circle cx="${cx + d * s * 0.905}" cy="${cy + w * 0.030}" r="${line * 0.85}" fill="${stroke}"/>
    <circle cx="${cx + d * s * 0.47}" cy="${cy + w * 0.062}" r="${line * 0.6}" fill="${stroke}"/>
  `;
  return `<g>
    ${side(1)}${side(-1)}
    <path d="M${cx - s * 0.10},${cy} L${cx + s * 0.10},${cy}" stroke="${stroke}" stroke-width="${line}" stroke-linecap="round"/>
    ${diamond(cx, cy, w * 0.030)}
  </g>`;
}

/**
 * Tall ornamental vine for the banner's mid-section: two mirrored double
 * scrolls flowing from the top centre to the bottom centre, with diamond
 * finials where they pinch in and leaf beads on the wide bends.
 */
/** Archimedean spiral, used for the filigree curls. */
function curl(cx, cy, r, rot, dir = 1, sw = 1) {
  const pts = [];
  for (let i = 0; i <= 44; i++) {
    const t = i / 44;
    const ang = rot + dir * t * Math.PI * 2.15;
    const rad = r * (1 - 0.74 * t);
    pts.push(`${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`);
  }
  return `<path d="M${pts.join(' L')}" fill="none" stroke="url(#goldVert)" stroke-width="${sw}" stroke-linecap="round"/>`;
}

/**
 * Tall ornamental vine for the banner's mid-section: two mirrored double
 * scrolls flowing from the top centre to the bottom centre, with filigree
 * curls on the wide bends and diamond finials where the vines pinch in.
 */
function verticalOrnament(cx, y0, y1, halfW, { stroke = 'url(#goldVert)' } = {}) {
  const h = y1 - y0;
  const lw = halfW * 0.0092;

  const vine = (d, scaleX, width, opacity) => `
    <path d="M${cx},${y0}
             C${cx + d * halfW * 0.55 * scaleX},${y0 + h * 0.05} ${cx + d * halfW * 1.02 * scaleX},${y0 + h * 0.15} ${cx + d * halfW * 0.86 * scaleX},${y0 + h * 0.27}
             C${cx + d * halfW * 0.72 * scaleX},${y0 + h * 0.37} ${cx + d * halfW * 0.20 * scaleX},${y0 + h * 0.41} ${cx + d * halfW * 0.11 * scaleX},${y0 + h * 0.50}
             C${cx + d * halfW * 0.20 * scaleX},${y0 + h * 0.59} ${cx + d * halfW * 0.72 * scaleX},${y0 + h * 0.63} ${cx + d * halfW * 0.86 * scaleX},${y0 + h * 0.73}
             C${cx + d * halfW * 1.02 * scaleX},${y0 + h * 0.85} ${cx + d * halfW * 0.55 * scaleX},${y0 + h * 0.95} ${cx},${y1}"
          fill="none" stroke="${stroke}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round"/>`;

  const beads = (d) => `
    <circle cx="${cx + d * halfW * 0.905}" cy="${y0 + h * 0.208}" r="${lw * 1.5}" fill="${stroke}"/>
    <circle cx="${cx + d * halfW * 0.905}" cy="${y0 + h * 0.792}" r="${lw * 1.5}" fill="${stroke}"/>
    <circle cx="${cx + d * halfW * 0.455}" cy="${y0 + h * 0.345}" r="${lw * 0.95}" fill="${stroke}"/>
    <circle cx="${cx + d * halfW * 0.455}" cy="${y0 + h * 0.655}" r="${lw * 0.95}" fill="${stroke}"/>`;

  const side = (d) => `
    ${vine(d, 1, lw, 1)}
    ${vine(d, 0.84, lw * 0.62, 0.8)}
    ${beads(d)}
    ${curl(cx + d * halfW * 0.72, y0 + h * 0.155, halfW * 0.085, d > 0 ? Math.PI : 0, d, lw * 0.8)}
    ${curl(cx + d * halfW * 0.72, y0 + h * 0.845, halfW * 0.085, d > 0 ? -Math.PI / 2 : Math.PI / 2, -d, lw * 0.8)}
    ${curl(cx + d * halfW * 0.30, y0 + h * 0.50, halfW * 0.05, d > 0 ? 0 : Math.PI, d, lw * 0.6)}`;

  return `<g>
    ${side(1)}${side(-1)}
    <path d="M${cx},${y0} V${y1}" stroke="${stroke}" stroke-width="${lw * 0.5}" stroke-opacity="0.7"/>
    ${diamond(cx, y0 + h * 0.5, halfW * 0.070)}
    ${diamond(cx, y0, halfW * 0.048)}
    ${diamond(cx, y1, halfW * 0.048)}
  </g>`;
}

/** Corner scroll ornament, rotated into the corner at (x,y). */
function cornerScroll(x, y, size, rotate, stroke = 'url(#goldDiag)') {
  const l = size * 0.055;
  return `<g transform="translate(${x},${y}) rotate(${rotate})">
    <path d="M0,${size * 0.62} C0,${size * 0.24} ${size * 0.24},0 ${size * 0.62},0"
          fill="none" stroke="${stroke}" stroke-width="${l}" stroke-linecap="round"/>
    <path d="M0,${size * 0.42} C${size * 0.06},${size * 0.10} ${size * 0.30},${size * 0.06} ${size * 0.42},${size * 0.10}
             C${size * 0.52},${size * 0.135} ${size * 0.47},${size * 0.235} ${size * 0.385},${size * 0.20}
             C${size * 0.335},${size * 0.18} ${size * 0.355},${size * 0.135} ${size * 0.40},${size * 0.145}"
          fill="none" stroke="${stroke}" stroke-width="${l * 0.8}" stroke-linecap="round"/>
    <circle cx="${size * 0.62}" cy="${size * 0.02}" r="${l * 0.9}" fill="${stroke}"/>
    <circle cx="${size * 0.02}" cy="${size * 0.62}" r="${l * 0.9}" fill="${stroke}"/>
  </g>`;
}

/** Double rule frame with diamond finials at the mid-points of each side. */
function frame({ x, y, w, h, outer = 8, inner = 2.5, gap = 22, stroke = 'url(#goldDiag)' }) {
  const ix = x + gap, iy = y + gap, iw = w - gap * 2, ih = h - gap * 2;
  const f = Math.max(outer * 1.7, 12);
  return `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${stroke}" stroke-width="${outer}"/>
    <rect x="${ix}" y="${iy}" width="${iw}" height="${ih}" fill="none" stroke="${stroke}" stroke-width="${inner}"/>
    ${diamond(x + w / 2, y, f)}
    ${diamond(x + w / 2, y + h, f)}
    ${diamond(x, y + h / 2, f)}
    ${diamond(x + w, y + h / 2, f)}`;
}

/* ------------------------------------------------------------------- type */

// Rough advance widths (em) for Cinzel caps, used to fit headlines to the frame.
const CAP_W = {
  A: 0.73, B: 0.68, C: 0.73, D: 0.73, E: 0.62, F: 0.58, G: 0.74, H: 0.75, I: 0.32,
  J: 0.5, K: 0.7, L: 0.56, M: 0.94, N: 0.77, O: 0.79, P: 0.66, Q: 0.79, R: 0.7,
  S: 0.62, T: 0.6, U: 0.75, V: 0.72, W: 1.02, X: 0.68, Y: 0.64, Z: 0.58,
  ' ': 0.3, '·': 0.35, '&': 0.82, ',': 0.26,
};

function measureCaps(text, size, spacing) {
  let w = 0;
  for (const ch of text) w += (CAP_W[ch] ?? 0.68) * size + size * spacing;
  return w;
}

/** Fit a letterspaced caps headline inside maxWidth. */
function fitCaps(text, { maxSize, maxWidth, spacing }) {
  const width = measureCaps(text, maxSize, spacing);
  const size = width > maxWidth ? Math.floor((maxSize * maxWidth) / width) : maxSize;
  return { size, width: measureCaps(text, size, spacing) };
}

function caps(text, { x, y, size, fill, spacing = 0.16, weight = 700, font = 'Cinzel' }) {
  const ls = size * spacing;
  return `<text x="${x + ls / 2}" y="${y}" font-family="${font}" font-size="${size}"
      font-weight="${weight}" letter-spacing="${ls}" text-anchor="middle"
      fill="${fill}">${esc(text)}</text>`;
}

function italic(text, { x, y, size, fill, spacing = 0.01, font = 'Cormorant Garamond' }) {
  const ls = size * spacing;
  return `<text x="${x + ls / 2}" y="${y}" font-family="${font}" font-size="${size}"
      font-style="italic" font-weight="500" letter-spacing="${ls}" text-anchor="middle"
      fill="${fill}">${esc(text)}</text>`;
}

/* ------------------------------------------------------------------- QR code */

/** Real QR matrix from the `qrcode` library, drawn as crisp vector modules. */
function qrMatrix(text) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'H' });
  const n = qr.modules.size;
  return { n, version: qr.version, get: (r, c) => qr.modules.get(r, c) };
}

/**
 * QR block: quiet-zone plate + module path, ringed with a gold hairline.
 * Returns { svg, box } where box is the exact module area, used for decoding.
 */
function qrBlock({ cx, cy, size, plate = '#FFFFFF', dark = INK, ring = 'url(#goldDiag)', quiet = 4 }) {
  const m = qrMatrix(DESTINATION_URL);
  const cell = size / m.n;
  const plateSize = size + cell * quiet * 2;
  const px = cx - plateSize / 2;
  const py = cy - plateSize / 2;
  const mx = cx - size / 2;
  const my = cy - size / 2;

  let d = '';
  for (let r = 0; r < m.n; r++) {
    for (let c = 0; c < m.n; c++) {
      if (!m.get(r, c)) continue;
      const x = mx + c * cell;
      const y = my + r * cell;
      d += `M${x.toFixed(2)},${y.toFixed(2)}h${cell.toFixed(2)}v${cell.toFixed(2)}h${(-cell).toFixed(2)}z`;
    }
  }

  const svg = `
    <g>
      <rect x="${px}" y="${py}" width="${plateSize}" height="${plateSize}" rx="${plateSize * 0.028}" fill="${plate}"/>
      <path d="${d}" fill="${dark}" shape-rendering="crispEdges"/>
      <rect x="${px}" y="${py}" width="${plateSize}" height="${plateSize}" rx="${plateSize * 0.028}"
            fill="none" stroke="${ring}" stroke-width="${size * 0.013}"/>
      <rect x="${px - size * 0.032}" y="${py - size * 0.032}"
            width="${plateSize + size * 0.064}" height="${plateSize + size * 0.064}"
            rx="${plateSize * 0.045}" fill="none" stroke="${ring}" stroke-width="${size * 0.005}"/>
    </g>`;

  return {
    svg,
    box: {
      left: Math.round(mx),
      top: Math.round(my),
      width: Math.round(size),
      height: Math.round(size),
    },
    modules: m.n,
    version: m.version,
  };
}

/* -------------------------------------------------------------------- logo */

function logoDataUri() {
  const buf = fs.readFileSync(LOGO_PATH);
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  return { uri: `data:image/png;base64,${buf.toString('base64')}`, hash };
}

/** Composite the real logo at its true aspect ratio, centred on cx. */
function logo(uri, { cx, y, w, aspect }) {
  const h = w / aspect;
  return {
    svg: `<image x="${cx - w / 2}" y="${y}" width="${w}" height="${h}" href="${uri}"
            preserveAspectRatio="xMidYMid meet"/>`,
    h,
  };
}

/* ------------------------------------------------------------- 300 DPI PNG */

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Stamp a pHYs chunk so the PNG declares its physical resolution (300 DPI). */
function stampDpi(png, dpi) {
  const ppm = Math.round(dpi / 0.0254);
  const data = Buffer.alloc(9);
  data.writeUInt32BE(ppm, 0);
  data.writeUInt32BE(ppm, 4);
  data[8] = 1; // unit: metre
  const chunk = Buffer.alloc(4 + 4 + 9 + 4);
  chunk.writeUInt32BE(9, 0);
  chunk.write('pHYs', 4, 'ascii');
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 17)), 17);

  const parts = [png.subarray(0, 8)];
  let off = 8;
  while (off < png.length) {
    const len = png.readUInt32BE(off);
    const type = png.subarray(off + 4, off + 8).toString('ascii');
    if (type !== 'pHYs') parts.push(png.subarray(off, off + 12 + len));
    if (type === 'IHDR') parts.push(chunk);
    off += 12 + len;
  }
  return Buffer.concat(parts);
}

/* -------------------------------------------------------------- sign specs */

function tabletopBlack(logoUri, logoAspect) {
  const W = 1500, H = 2100, cx = W / 2;
  const L = logo(logoUri, { cx, y: 158, w: 1130, aspect: logoAspect });
  const head = fitCaps('ART WITHOUT LIMITS', { maxSize: 78, maxWidth: 1150, spacing: 0.13 });
  const qr = qrBlock({ cx, cy: 1528, size: 466 });
  return {
    W, H, qrBox: qr.box,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
        width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      ${defs()}
      <rect width="${W}" height="${H}" fill="#000000"/>
      ${L.svg}
      <rect width="${W}" height="${H}" fill="url(#sheen)"/>
      ${frame({ x: 74, y: 74, w: W - 148, h: H - 148, outer: 7, inner: 2.2, gap: 20 })}
      ${cornerScroll(96, 96, 150, 0)}
      ${cornerScroll(W - 96, 96, 150, 90)}
      ${cornerScroll(W - 96, H - 96, 150, 180)}
      ${cornerScroll(96, H - 96, 150, 270)}
      ${flourish(cx, 985, 780)}
      ${caps('ART WITHOUT LIMITS', { x: cx, y: 1102, size: head.size, fill: 'url(#goldText)', spacing: 0.13 })}
      ${italic('Custom creations, made to order', { x: cx, y: 1168, size: 54, fill: '#EFE4C8' })}
      <path d="M${cx - 300},1218 L${cx + 300},1218" stroke="url(#goldHoriz)" stroke-width="2"/>
      ${qr.svg}
      ${caps('SCAN TO EXPLORE', { x: cx, y: 1902, size: 50, fill: 'url(#goldText)', spacing: 0.2 })}
      ${italic('the collections & custom orders', { x: cx, y: 1962, size: 42, fill: '#DCCFAE' })}
    </svg>`,
  };
}

function tabletopIvory(logoUri, logoAspect) {
  const W = 1500, H = 2100, cx = W / 2;
  const panel = { x: 148, y: 142, w: W - 296, h: 790 };
  const logoW = 1060;
  const L = logo(logoUri, { cx, y: panel.y + (panel.h - logoW / logoAspect) / 2, w: logoW, aspect: logoAspect });
  const head = fitCaps('ART WITHOUT LIMITS', { maxSize: 78, maxWidth: 1150, spacing: 0.13 });
  const qr = qrBlock({ cx, cy: 1528, size: 466, plate: '#FFFFFF', dark: '#050505' });
  return {
    W, H, qrBox: qr.box,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
        width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      ${defs()}
      <rect width="${W}" height="${H}" fill="url(#vignetteIvory)"/>
      ${frame({ x: 74, y: 74, w: W - 148, h: H - 148, outer: 7, inner: 2.2, gap: 20 })}
      ${cornerScroll(96, 96, 150, 0)}
      ${cornerScroll(W - 96, 96, 150, 90)}
      ${cornerScroll(W - 96, H - 96, 150, 180)}
      ${cornerScroll(96, H - 96, 150, 270)}
      <rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" rx="16" fill="#000000"/>
      <rect x="${panel.x + 14}" y="${panel.y + 14}" width="${panel.w - 28}" height="${panel.h - 28}" rx="10"
            fill="none" stroke="url(#goldDiag)" stroke-width="3"/>
      ${L.svg}
      ${flourish(cx, 985, 780)}
      ${caps('ART WITHOUT LIMITS', { x: cx, y: 1102, size: head.size, fill: 'url(#goldDeep)', spacing: 0.13 })}
      ${italic('Custom creations, made to order', { x: cx, y: 1168, size: 54, fill: '#3A2E1B' })}
      <path d="M${cx - 300},1218 L${cx + 300},1218" stroke="url(#goldHoriz)" stroke-width="2"/>
      ${qr.svg}
      ${caps('SCAN TO EXPLORE', { x: cx, y: 1902, size: 50, fill: 'url(#goldDeep)', spacing: 0.2 })}
      ${italic('the collections & custom orders', { x: cx, y: 1962, size: 42, fill: '#3A2E1B' })}
    </svg>`,
  };
}

function vendorBanner(logoUri, logoAspect) {
  const W = 7200, H = 18000, cx = W / 2;
  const L = logo(logoUri, { cx, y: 980, w: 5120, aspect: logoAspect });
  const head = fitCaps('ART WITHOUT LIMITS', { maxSize: 430, maxWidth: 5800, spacing: 0.11 });
  const scan = fitCaps('SCAN TO EXPLORE THE COLLECTIONS', { maxSize: 250, maxWidth: 6000, spacing: 0.11 });
  const tail = fitCaps('WHERE CREATIVITY MEETS ELEGANCE', { maxSize: 235, maxWidth: 5800, spacing: 0.14 });
  const qr = qrBlock({ cx, cy: 13950, size: 3150 });
  return {
    W, H, qrBox: qr.box,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
        width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      ${defs()}
      <rect width="${W}" height="${H}" fill="#000000"/>
      ${L.svg}
      <rect width="${W}" height="${H}" fill="url(#sheen)"/>
      ${frame({ x: 300, y: 300, w: W - 600, h: H - 600, outer: 26, inner: 8, gap: 74 })}
      ${cornerScroll(424, 424, 780, 0)}
      ${cornerScroll(W - 424, 424, 780, 90)}
      ${cornerScroll(W - 424, H - 424, 780, 180)}
      ${cornerScroll(424, H - 424, 780, 270)}
      ${flourish(cx, 5010, 4300)}
      ${caps('ART WITHOUT LIMITS', { x: cx, y: 5600, size: head.size, fill: 'url(#goldText)', spacing: 0.11 })}
      ${italic('Custom creations, made to order', { x: cx, y: 5975, size: 200, fill: '#EFE4C8' })}
      <path d="M${cx - 1900},6260 L${cx + 1900},6260" stroke="url(#goldHoriz)" stroke-width="8"/>
      ${verticalOrnament(cx, 6680, 10920, 2450)}
      ${caps('SCAN TO EXPLORE THE COLLECTIONS', { x: cx, y: 11540, size: scan.size, fill: 'url(#goldText)', spacing: 0.11 })}
      <path d="M${cx - 1800},11840 L${cx + 1800},11840" stroke="url(#goldHoriz)" stroke-width="7"/>
      ${qr.svg}
      ${caps('WHERE CREATIVITY MEETS ELEGANCE', { x: cx, y: 16520, size: tail.size, fill: 'url(#goldText)', spacing: 0.14 })}
      ${flourish(cx, 17040, 4000)}
    </svg>`,
  };
}

/* --------------------------------------------------------------- rendering */

function render(svg, W) {
  const resvg = new Resvg(svg, {
    font: {
      fontFiles: fs
        .readdirSync(FONT_DIR)
        .filter((f) => /\.(ttf|otf)$/i.test(f))
        .map((f) => path.join(FONT_DIR, f)),
      loadSystemFonts: true,
      defaultFontFamily: 'Cinzel',
    },
    background: 'white',
    fitTo: { mode: 'width', value: W },
  });
  return stampDpi(Buffer.from(resvg.render().asPng()), DPI);
}

/** Decode the QR straight out of the finished PNG and compare with the URL. */
async function verify(pngBuffer, box) {
  const target = 1000;
  const { data, info } = await sharp(pngBuffer)
    .extract({ left: box.left, top: box.top, width: box.width, height: box.height })
    .resize({ width: target, kernel: 'nearest' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const rgba = new Uint8ClampedArray(info.width * info.height * 4);
  for (let i = 0, p = 0; i < data.length; i += 3, p += 4) {
    rgba[p] = data[i];
    rgba[p + 1] = data[i + 1];
    rgba[p + 2] = data[i + 2];
    rgba[p + 3] = 255;
  }
  const res = jsQR(rgba, info.width, info.height);
  const meta = await sharp(pngBuffer).metadata();
  return { decoded: res ? res.data : null, density: meta.density, pixels: `${meta.width}x${meta.height}` };
}

/* ------------------------------------------------------------- print PDFs */

const PT_PER_IN = 72;

/** Escape a string for a PDF literal (…) string. */
function pdfText(s) {
  return String(s)
    .replace(/[\\()]/g, (m) => `\\${m}`)
    .replace(/[^\x20-\x7e]/g, '?');
}

function pdfDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return (
    `D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}` +
    `${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`
  );
}

/**
 * Build a one-page PDF whose page box is the sign's true physical size, with
 * the rendered raster drawn to fill it. The image is embedded as JPEG
 * (DCTDecode), so no external PDF library is needed.
 */
function buildPdf({ jpeg, pxW, pxH, wIn, hIn, title }) {
  const wPt = +(wIn * PT_PER_IN).toFixed(2);
  const hPt = +(hIn * PT_PER_IN).toFixed(2);
  const content = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`;

  const parts = [];
  const offsets = [];
  let offset = 0;
  const put = (chunk) => {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'latin1');
    parts.push(buf);
    offset += buf.length;
  };
  const obj = (num, dict, stream) => {
    offsets[num] = offset;
    put(`${num} 0 obj\n${dict}\n`);
    if (stream) {
      put('stream\n');
      put(stream);
      put('\nendstream\n');
    }
    put('endobj\n');
  };

  put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources ` +
      `<< /ProcSet [/PDF /ImageC] /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
  );
  obj(
    4,
    `<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
    jpeg,
  );
  obj(5, `<< /Length ${Buffer.byteLength(content, 'latin1')} >>`, Buffer.from(content, 'latin1'));
  obj(
    6,
    `<< /Title (${pdfText(title)}) /Producer (${pdfText('First Lady Creations sign generator')}) ` +
      `/CreationDate (${pdfDate()}) >>`,
  );

  const xrefAt = offset;
  put(`xref\n0 ${offsets.length}\n`);
  put('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i++) put(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  put(`trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`);

  return Buffer.concat(parts);
}

/** Read a page back out of the written PDF: its page box and its image stream. */
function readPdf(file) {
  const buf = fs.readFileSync(file);
  const text = buf.toString('latin1');
  const box = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(text);
  const img = /\/Subtype \/Image[\s\S]*?\/Length (\d+) >>\nstream\n/.exec(text);
  if (!box || !img) throw new Error(`unreadable PDF: ${file}`);
  const start = img.index + img[0].length;
  const jpeg = buf.subarray(start, start + Number(img[1]));
  return { bytes: buf.length, wPt: Number(box[1]), hPt: Number(box[2]), jpeg };
}

/**
 * Rasterise the PDF page at its print resolution and decode the QR out of it —
 * i.e. what a printer's RIP and then a phone camera would see, not the SVG.
 */
async function decodePdfPageQr({ jpeg, pxW, pxH, srcW, srcH, qrBox, proofDpi, wIn, hIn }) {
  const rw = Math.round(wIn * proofDpi);
  const rh = Math.round(hIn * proofDpi);
  const s = rw / srcW; // qrBox is in the sign's own SVG pixel space
  let page = jpeg;
  if (rw !== pxW || rh !== pxH) {
    page = await sharp(jpeg).resize(rw, rh, { kernel: 'nearest' }).png().toBuffer();
  }
  const pad = 4;
  const left = Math.max(0, Math.floor(qrBox.left * s) - pad);
  const top = Math.max(0, Math.floor(qrBox.top * s) - pad);
  const width = Math.min(Math.ceil(qrBox.width * s) + pad * 2, rw - left);
  const height = Math.min(Math.ceil(qrBox.height * s) + pad * 2, rh - top);

  const { data, info } = await sharp(page)
    .extract({ left, top, width, height })
    .resize({ width: 1000, kernel: 'nearest' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const rgba = new Uint8ClampedArray(info.width * info.height * 4);
  for (let i = 0, p = 0; i < data.length; i += 3, p += 4) {
    rgba[p] = data[i];
    rgba[p + 1] = data[i + 1];
    rgba[p + 2] = data[i + 2];
    rgba[p + 3] = 255;
  }
  const res = jsQR(rgba, info.width, info.height);
  return { decoded: res ? res.data : null, raster: `${rw}x${rh}` };
}

/** Render the sign straight to the resolution the PDF embeds. */
async function pdfJpeg(spec, embedW) {
  const png = render(spec.svg, embedW);
  const meta = await sharp(png).metadata();
  const jpeg = await sharp(png)
    .flatten({ background: '#ffffff' })
    .toColourspace('srgb')
    .jpeg({ quality: 94, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toBuffer();
  return { jpeg, pxW: meta.width, pxH: meta.height };
}

/* -------------------------------------------------------------------- main */

const { uri, hash } = logoDataUri();
const logoMeta = await sharp(LOGO_PATH).metadata();
const aspect = logoMeta.width / logoMeta.height;

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(PDF_DIR, { recursive: true });

const jobs = [
  {
    file: 'flc-tabletop-sign-black-gold.png',
    spec: tabletopBlack(uri, aspect),
    print: {
      file: 'UNRELEASED-flc-tabletop-sign-black-gold-5x7.pdf',
      title: 'First Lady Creations — tabletop sign (black & gold)',
      wIn: 5,
      hIn: 7,
      embedDpi: 300,
    },
  },
  {
    file: 'flc-tabletop-sign-ivory-gold.png',
    spec: tabletopIvory(uri, aspect),
    print: {
      file: 'UNRELEASED-flc-tabletop-sign-ivory-gold-5x7.pdf',
      title: 'First Lady Creations — tabletop sign (ivory & gold)',
      wIn: 5,
      hIn: 7,
      embedDpi: 300,
    },
  },
  {
    file: 'flc-vendor-banner.png',
    spec: vendorBanner(uri, aspect),
    print: {
      file: 'UNRELEASED-flc-vendor-banner-24x60.pdf',
      title: 'First Lady Creations — vendor banner',
      wIn: 24,
      hIn: 60,
      embedDpi: 150, // large-format stock; 150 DPI is the standard for a 24x60 in banner
    },
  },
];

const report = [];
const printReport = [];

for (const job of jobs) {
  const png = render(job.spec.svg, job.spec.W);
  const outPath = path.join(OUT_DIR, job.file);
  fs.writeFileSync(outPath, png);
  const v = await verify(png, job.spec.qrBox);
  report.push({
    file: outPath,
    pixels: v.pixels,
    dpi: v.density,
    inches: `${(job.spec.W / DPI).toFixed(1)} x ${(job.spec.H / DPI).toFixed(1)}`,
    decoded: v.decoded,
    matches: v.decoded === DESTINATION_URL,
    kb: Math.round(png.length / 1024),
  });

  // --- print-ready PDF at true physical size, then decode its QR back out ---
  const embedW = Math.round(job.print.wIn * job.print.embedDpi);
  const { jpeg, pxW, pxH } = await pdfJpeg(job.spec, embedW);
  const pdf = buildPdf({
    jpeg,
    pxW,
    pxH,
    wIn: job.print.wIn,
    hIn: job.print.hIn,
    title: job.print.title,
  });
  const pdfPath = path.join(PDF_DIR, job.print.file);
  fs.writeFileSync(pdfPath, pdf);

  const back = readPdf(pdfPath);
  const boxOk =
    Math.abs(back.wPt - job.print.wIn * PT_PER_IN) < 0.05 &&
    Math.abs(back.hPt - job.print.hIn * PT_PER_IN) < 0.05;
  const qr = await decodePdfPageQr({
    jpeg: back.jpeg,
    pxW,
    pxH,
    srcW: job.spec.W,
    srcH: job.spec.H,
    qrBox: job.spec.qrBox,
    proofDpi: job.print.embedDpi,
    wIn: job.print.wIn,
    hIn: job.print.hIn,
  });
  printReport.push({
    file: pdfPath,
    inches: `${job.print.wIn} x ${job.print.hIn}`,
    box: `${back.wPt} x ${back.hPt} pt`,
    boxOk,
    embedded: `${pxW}x${pxH} px @ ${job.print.embedDpi} DPI`,
    raster: qr.raster,
    decoded: qr.decoded,
    matches: qr.decoded === DESTINATION_URL,
    kb: Math.round(back.bytes / 1024),
  });
}

const readme = `# PRINT FILES — ON HOLD. DO NOT SEND THESE TO A PRINTER YET.

These three PDFs are the print-ready files for the First Lady Creations market signs.
They are named \`UNRELEASED-\` on purpose.

**They must not go to a printer, and must not be released, until the owner has scanned
one of these signs on a real phone (an iPhone and an Android) and confirmed the QR opens
the collections page.** Nothing here has been scan-tested on a physical phone yet.

## What is in here

| File | Physical size |
| --- | --- |
${printReport.map((r) => `| \`${r.file.split('/').pop()}\` | ${r.inches} in |`).join('\n')}

Page sizes are true physical size, not scaled: the two tabletop signs are 5 x 7 in
(360 x 504 pt) and the vendor banner is 24 x 60 in (1728 x 4320 pt). Each page is one
full-bleed image, no crop marks, no bleed allowance beyond the page edge — tell the
printer if they want a bleed added.

The banner image is embedded at ${printReport[2]?.embedded.split(' ')[2] || '150'} DPI, which is standard for
large-format stock; the tabletop signs are embedded at 300 DPI.

## QR check performed when these files were made

Each PDF was written, read back, and its embedded page image rasterised at print
resolution and decoded with a QR reader. Results at build time:

${printReport.map((r) => `- \`${r.file.split('/').pop()}\` — decoded \`${r.decoded}\` (${r.matches ? 'matches the home URL' : 'DOES NOT MATCH — do not print'})`).join('\n')}

That proves the QR survives the PDF encoding. It does not prove it scans off paper
under market lighting — only a real phone on a real printed sign does that.

## To regenerate

\`\`\`
bash scripts/install-deps.sh
node scripts/make-signs.mjs
\`\`\`

Regenerating rewrites the PNGs in \`design/signs/\` and these PDFs. If any QR fails to
decode, the script exits non-zero and writes nothing you should print.
`;

fs.writeFileSync(path.join(PDF_DIR, 'README.md'), readme);

console.log(`logo  ${LOGO_PATH}`);
console.log(`logo sha256 ${hash}`);
console.log(`destination ${DESTINATION_URL}`);
for (const r of report) {
  console.log(
    `${path.basename(r.file)}  ${r.inches} in  ${r.pixels} px  ${r.dpi} DPI  ${r.kb} KB\n` +
      `    decoded QR -> ${r.decoded}\n    matches URL: ${r.matches ? 'YES' : 'NO'}`,
  );
}
for (const p of printReport) {
  console.log(
    `${path.basename(p.file)}  ${p.inches} in  page ${p.box}  ${p.kb} KB\n` +
      `    embedded ${p.embedded}\n    page rasterised ${p.raster} px, QR decoded -> ${p.decoded}\n` +
      `    page box correct: ${p.boxOk ? 'YES' : 'NO'}   matches URL: ${p.matches ? 'YES' : 'NO'}`,
  );
}
if (report.some((r) => !r.matches) || printReport.some((p) => !p.matches || !p.boxOk)) {
  console.error('QR verification FAILED');
  process.exit(1);
}
console.log('All three PNGs and all three print PDFs decode to the destination URL.');
