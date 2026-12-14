export interface AccentPreset {
  id: string;
  name: string;
  hex: string;
}

export const DEFAULT_ACCENT_HEX = '#3DFF8F';
export const DARK_BG_HEX = '#070A08';

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'neon-green', name: 'Neon Green', hex: '#3DFF8F' },
  { id: 'electric-blue', name: 'Electric Blue', hex: '#3898FF' },
  { id: 'violet', name: 'Violet', hex: '#9E6BFF' },
  { id: 'pink', name: 'Hot Pink', hex: '#FF4FA3' },
  { id: 'orange', name: 'Tangerine', hex: '#FF7D33' },
  { id: 'red', name: 'Crimson', hex: '#FF4757' },
  { id: 'yellow', name: 'Solar Yellow', hex: '#FFE14D' },
  { id: 'white', name: 'Pure Mist', hex: '#F3F7F4' }
];

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number;
  s: number;
  l: number;
}

export interface HSV {
  h: number;
  s: number;
  v: number;
}

export interface DerivedAccentTokens {
  requestedHex: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentGlow: string;
  onAccent: '#070A08' | '#FFFFFF';
  wasAutoLightened: boolean;
}

export function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return (
      '#' +
      cleaned
        .split('')
        .map((c) => c + c)
        .join('')
        .toUpperCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return '#' + cleaned.toUpperCase();
  }
  return null;
}

export function hexToRgb(hex: string): RGB {
  const norm = normalizeHex(hex) || DEFAULT_ACCENT_HEX;
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const hn = ((h % 360) + 360) % 360 / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;

  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255)
  };
}

export function rgbToHsv({ r, g, b }: RGB): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (max !== min) {
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    v: Math.round(v * 100)
  };
}

export function hsvToRgb({ h, s, v }: HSV): RGB {
  const hn = (((h % 360) + 360) % 360) / 60;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const vn = Math.max(0, Math.min(100, v)) / 100;

  const i = Math.floor(hn);
  const f = hn - i;
  const p = vn * (1 - sn);
  const q = vn * (1 - f * sn);
  const t = vn * (1 - (1 - f) * sn);

  let r = 0;
  let g = 0;
  let b = 0;
  switch (i % 6) {
    case 0: r = vn; g = t; b = p; break;
    case 1: r = q; g = vn; b = p; break;
    case 2: r = p; g = vn; b = t; break;
    case 3: r = p; g = q; b = vn; break;
    case 4: r = t; g = p; b = vn; break;
    case 5: r = vn; g = p; b = q; break;
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255)
  };
}

export function relativeLuminance({ r, g, b }: RGB): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(rgbA: RGB, rgbB: RGB): number {
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const DARK_BG_RGB = hexToRgb(DARK_BG_HEX);
const WHITE_RGB: RGB = { r: 255, g: 255, b: 255 };

export function deriveAccentTokens(inputHex: string, isLightSurface = false): DerivedAccentTokens {
  const requestedHex = normalizeHex(inputHex) || DEFAULT_ACCENT_HEX;
  let rgb = hexToRgb(requestedHex);
  let wasAutoLightened = false;

  // On dark surfaces, ensure chosen accent is clearly visible against #070A08
  if (!isLightSurface) {
    const ratio = contrastRatio(rgb, DARK_BG_RGB);
    if (ratio < 3.4) {
      wasAutoLightened = true;
      const hsl = rgbToHsl(rgb);
      let l = Math.max(hsl.l, 30);
      while (l < 85) {
        const candidate = hslToRgb({ h: hsl.h, s: Math.max(hsl.s, hsl.s > 8 ? 45 : 0), l });
        if (contrastRatio(candidate, DARK_BG_RGB) >= 3.8) {
          rgb = candidate;
          break;
        }
        l += 3;
      }
      if (contrastRatio(rgb, DARK_BG_RGB) < 3.8) {
        rgb = hslToRgb({ h: hsl.h, s: hsl.s, l: 70 });
      }
    }
  }

  const effectiveHex = rgbToHex(rgb);
  const hsl = rgbToHsl(rgb);

  // Derive hover shade
  const hoverRgb = hslToRgb({
    h: hsl.h,
    s: hsl.s,
    l: hsl.l > 82 ? Math.max(68, hsl.l - 10) : Math.min(92, hsl.l + 8)
  });
  const accentHover = rgbToHex(hoverRgb);

  // Auto-pick readable text color on accent buttons
  const contrastWithDark = contrastRatio(rgb, DARK_BG_RGB);
  const contrastWithWhite = contrastRatio(rgb, WHITE_RGB);
  const onAccent: '#070A08' | '#FFFFFF' =
    contrastWithDark >= contrastWithWhite ? '#070A08' : '#FFFFFF';

  return {
    requestedHex,
    accent: effectiveHex,
    accentHover,
    accentSoft: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.14)`,
    accentGlow: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.30)`,
    onAccent,
    wasAutoLightened
  };
}

export function applyAccentTokensToDocument(tokens: DerivedAccentTokens): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--accent', tokens.accent);
  root.style.setProperty('--accent-hover', tokens.accentHover);
  root.style.setProperty('--accent-soft', tokens.accentSoft);
  root.style.setProperty('--accent-glow', tokens.accentGlow);
  root.style.setProperty('--on-accent', tokens.onAccent);
}

const artworkColorCache = new Map<string, string>();

/**
 * Extracts a vibrant accent color from album artwork using an offscreen canvas.
 * Falls back to null if CORS blocks image pixel reading.
 */
export async function extractAccentFromImage(imageUrl: string): Promise<string | null> {
  if (!imageUrl || typeof document === 'undefined') return null;
  const cached = artworkColorCache.get(imageUrl);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    const timeout = setTimeout(() => resolve(null), 3500);

    img.onload = () => {
      clearTimeout(timeout);
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let bestScore = -1;
        let bestRgb: RGB | null = null;
        let avgR = 0;
        let avgG = 0;
        let avgB = 0;
        let count = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 180) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          avgR += r;
          avgG += g;
          avgB += b;
          count++;

          const hsl = rgbToHsl({ r, g, b });
          // Prefer vibrant, mid-to-high brightness colors
          if (hsl.l < 15 || hsl.l > 92) continue;
          const satWeight = hsl.s / 100;
          const lightWeight = 1 - Math.abs(hsl.l - 58) / 55;
          const score = satWeight * 2.2 + lightWeight;
          if (score > bestScore) {
            bestScore = score;
            bestRgb = { r, g, b };
          }
        }

        if (!bestRgb && count > 0) {
          bestRgb = {
            r: Math.round(avgR / count),
            g: Math.round(avgG / count),
            b: Math.round(avgB / count)
          };
        }

        if (bestRgb) {
          const hex = rgbToHex(bestRgb);
          artworkColorCache.set(imageUrl, hex);
          resolve(hex);
        } else {
          resolve(null);
        }
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      clearTimeout(timeout);
      resolve(null);
    };

    img.src = imageUrl;
  });
}
