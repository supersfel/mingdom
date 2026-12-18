/**
 * Text contrast (WCAG 2) for the "no unreadable text" rule.
 * Pure functions here; `scripts/contrast-audit.js` runs them over a real page in a browser.
 */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/** Parses the color strings browsers return from getComputedStyle (rgb/rgba/hex/transparent). */
export function parseColor(input: string): Rgba | null {
  const s = input.trim().toLowerCase();
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
  if (hex) {
    const h = hex[1] ?? '';
    const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
      a: 1,
    };
  }
  // color-mix() computes to `color(srgb r g b / a)` with 0–1 channels.
  const srgb = /^color\(srgb\s+([^)]+)\)$/.exec(s);
  if (srgb) {
    const parts = (srgb[1] ?? '')
      .split(/[\s/]+/)
      .filter(Boolean)
      .map(Number);
    if (parts.length < 3 || parts.some((n) => !Number.isFinite(n))) return null;
    const [r = 0, g = 0, b = 0, a = 1] = parts;
    const channel = (v: number) => clamp(Math.round(v * 255), 0, 255);
    return { r: channel(r), g: channel(g), b: channel(b), a: clamp(a, 0, 1) };
  }
  const fn = /^rgba?\(([^)]+)\)$/.exec(s);
  if (!fn) return null;
  const parts = (fn[1] ?? '')
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  if (parts.length < 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [r = 0, g = 0, b = 0, a = 1] = parts;
  return { r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255), a: clamp(a, 0, 1) };
}

/** Lays `top` (possibly see-through) over an opaque `bottom`. */
export function blend(top: Rgba, bottom: Rgba): Rgba {
  const mix = (t: number, b: number) => Math.round(t * top.a + b * (1 - top.a));
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a: 1 };
}

export function luminance({ r, g, b }: Rgba): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two opaque colors, 1 (none) to 21 (black on white). */
export function contrastRatio(fg: Rgba | string, bg: Rgba | string): number {
  const a = typeof fg === 'string' ? parseColor(fg) : fg;
  const b = typeof bg === 'string' ? parseColor(bg) : bg;
  if (!a || !b) return 21;
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** WCAG AA: 4.5:1 for body text, 3:1 for large text (24px+, or 18.66px+ bold). */
export function isReadable(ratio: number, text: { fontSizePx: number; bold: boolean }): boolean {
  const large = text.fontSizePx >= 24 || (text.bold && text.fontSizePx >= 18.66);
  return ratio >= (large ? 3 : 4.5);
}

export interface ContrastProblem {
  text: string;
  /** A short CSS-like path to find the element, e.g. `main > div.card > button`. */
  where: string;
  ratio: number;
  color: string;
  background: string;
  fontSizePx: number;
}

/**
 * Finds text that is hard to read against what is actually behind it.
 * Self-contained on purpose (only the helpers above), so `contrastAuditSource()` can ship it into
 * a real browser page. Text over images or gradients cannot be judged and is skipped.
 */
export function auditContrast(
  doc: Document,
  options: { visibleOnly?: boolean } = {},
): ContrastProblem[] {
  const visibleOnly = options.visibleOnly ?? true;
  const view = doc.defaultView;
  if (!view) return [];
  const white: Rgba = { r: 255, g: 255, b: 255, a: 1 };
  const problems: ContrastProblem[] = [];

  const describe = (el: Element) => {
    const parts: string[] = [];
    for (let e: Element | null = el; e && e !== doc.body && parts.length < 4; e = e.parentElement) {
      const cls = typeof e.className === 'string' ? e.className.trim().split(/\s+/)[0] : '';
      parts.unshift(e.tagName.toLowerCase() + (cls ? `.${cls}` : ''));
    }
    return parts.join(' > ');
  };

  /** What is painted behind `el`, or null when an image/gradient is in the way. */
  /** Elements painted at the text, top first: the real paint order when the browser can tell. */
  const stackAt = (el: Element): Element[] => {
    if (visibleOnly && typeof doc.elementsFromPoint === 'function') {
      const rect = el.getBoundingClientRect();
      const hits = doc.elementsFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      const at = hits.indexOf(el);
      if (at !== -1) return hits.slice(at);
    }
    const chain: Element[] = [];
    for (let e: Element | null = el; e; e = e.parentElement) chain.push(e);
    return chain;
  };

  /**
   * Every color that may be painted behind `el` (one per gradient stop), or null when a picture
   * (url image) is in the way and the text cannot be judged.
   */
  const backdrops = (el: Element): Rgba[] | null => {
    const layers: Rgba[][] = [];
    for (const e of stackAt(el)) {
      const style = view.getComputedStyle(e);
      const image = style.backgroundImage || 'none';
      if (image.includes('url(')) return null;
      const stops =
        image === 'none'
          ? []
          : (image.match(/rgba?\([^)]*\)|#[0-9a-f]{3,6}\b/gi) ?? [])
              .map((c) => parseColor(c))
              .filter((c): c is Rgba => c !== null);
      const solid = parseColor(style.backgroundColor);
      const layer = [...stops.filter((c) => c.a > 0)];
      // Top first: an element paints its gradient above its own background color.
      if (layer.length > 0) layers.push(layer);
      if (solid && solid.a > 0) layers.push([solid]);
      const opaque = layer.length > 0 && layer.every((c) => c.a >= 1);
      if (opaque || (solid && solid.a >= 1)) break;
    }
    // Paint bottom-up. Unknown canvas below everything: white.
    let base: Rgba[] = [white];
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i] ?? [];
      const next: Rgba[] = [];
      for (const top of layer) for (const b of base) next.push(top.a >= 1 ? top : blend(top, b));
      base = next.slice(0, 24);
    }
    return base;
  };

  for (const el of Array.from(doc.body.querySelectorAll('*'))) {
    const own = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent ?? '')
      .join('')
      .trim();
    if (!own) continue;
    const style = view.getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none') continue;
    if (visibleOnly) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.bottom < 0 || rect.top > view.innerHeight) continue;
    }
    let opacity = 1;
    for (let e: Element | null = el; e; e = e.parentElement) {
      opacity *= Number(view.getComputedStyle(e).opacity || '1');
    }
    if (opacity < 0.05) continue; // effectively invisible (e.g. mid fade-in)
    const fg = parseColor(style.color);
    const behind = backdrops(el);
    if (!fg || !behind || behind.length === 0) continue;
    // The worst spot counts: text must be readable over every part of a gradient.
    let ratio = 21;
    let bg = behind[0] ?? white;
    for (const b of behind) {
      const r = contrastRatio(blend({ ...fg, a: fg.a * opacity }, b), b);
      if (r < ratio) [ratio, bg] = [r, b];
    }
    const fontSizePx = parseFloat(style.fontSize) || 16;
    const bold = Number(style.fontWeight) >= 700 || style.fontWeight === 'bold';
    if (!isReadable(ratio, { fontSizePx, bold })) {
      problems.push({
        text: own.slice(0, 40),
        where: describe(el),
        ratio: Math.round(ratio * 100) / 100,
        color: style.color,
        background: `rgb(${bg.r}, ${bg.g}, ${bg.b})`,
        fontSizePx,
      });
    }
  }
  return problems;
}

/** JavaScript source that defines `auditContrast` and its helpers, for running inside a page. */
export function contrastAuditSource(): string {
  return [clamp, parseColor, blend, luminance, contrastRatio, isReadable, auditContrast]
    .map((fn) => fn.toString())
    .join('\n');
}
