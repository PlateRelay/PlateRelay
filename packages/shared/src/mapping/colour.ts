/*
 * How different two colours look: CIEDE2000 between "#RRGGBB" colours, read as sRGB under D65.
 * About 1 is barely noticeable, 5 counts as the same filament colour by default, 15 as similar.
 */

type Lab = [number, number, number];

function toLab(hex: string): Lab {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** CIEDE2000 between two CIELAB colours. */
export function deltaE2000([l1, a1, b1]: Lab, [l2, a2, b2]: Lab): number {
  const c1 = Math.hypot(a1, b1);
  const c2 = Math.hypot(a2, b2);
  const cBar7 = ((c1 + c2) / 2) ** 7;
  const g = 0.5 * (1 - Math.sqrt(cBar7 / (cBar7 + 25 ** 7)));
  const a1p = a1 * (1 + g);
  const a2p = a2 * (1 + g);
  const c1p = Math.hypot(a1p, b1);
  const c2p = Math.hypot(a2p, b2);
  const hue = (a: number, b: number) => (a === 0 && b === 0 ? 0 : (deg(Math.atan2(b, a)) + 360) % 360);
  const h1p = hue(a1p, b1);
  const h2p = hue(a2p, b2);

  const dL = l2 - l1;
  const dC = c2p - c1p;
  let dh = 0;
  if (c1p * c2p !== 0) {
    dh = h2p - h1p;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
  }
  const dH = 2 * Math.sqrt(c1p * c2p) * Math.sin(rad(dh / 2));

  const lBar = (l1 + l2) / 2;
  const cBar = (c1p + c2p) / 2;
  let hBar = h1p + h2p;
  if (c1p * c2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hBar /= 2;
    else hBar = h1p + h2p < 360 ? (hBar + 360) / 2 : (hBar - 360) / 2;
  }
  const t = 1 - 0.17 * Math.cos(rad(hBar - 30)) + 0.24 * Math.cos(rad(2 * hBar)) + 0.32 * Math.cos(rad(3 * hBar + 6)) - 0.2 * Math.cos(rad(4 * hBar - 63));
  const sL = 1 + (0.015 * (lBar - 50) ** 2) / Math.sqrt(20 + (lBar - 50) ** 2);
  const sC = 1 + 0.045 * cBar;
  const sH = 1 + 0.015 * cBar * t;
  const cBarP7 = cBar ** 7;
  const rT = -2 * Math.sqrt(cBarP7 / (cBarP7 + 25 ** 7)) * Math.sin(rad(60 * Math.exp(-(((hBar - 275) / 25) ** 2))));
  return Math.sqrt((dL / sL) ** 2 + (dC / sC) ** 2 + (dH / sH) ** 2 + rT * (dC / sC) * (dH / sH));
}

/** CIEDE2000 between two "#RRGGBB" colours (any alpha after them is ignored). */
export function colourDifference(a: string, b: string): number {
  return deltaE2000(toLab(a), toLab(b));
}

/*
 * Bambu Studio's colour distance for mapping, kept to its own constants so suggestions come out the same:
 * sRGB to CIELAB (D65 white 95.047 / 100 / 108.883), Euclidean distance (DeltaE76), and the alpha gap
 * scaled to the lightness range.
 */
function studioLab(hex: string): Lab {
  const pivotRgb = (n: number) => (n > 0.04045 ? ((n + 0.055) / 1.055) ** 2.4 : n / 12.92) * 100;
  const [r, g, b] = [1, 3, 5].map((i) => pivotRgb(parseInt(hex.slice(i, i + 2), 16) / 255));
  const x = 0.412453 * r + 0.35758 * g + 0.180423 * b;
  const y = 0.212671 * r + 0.71516 * g + 0.072169 * b;
  const z = 0.019334 * r + 0.119193 * g + 0.950227 * b;
  const pivotXyz = (n: number) => (n > 0.008856 ? Math.cbrt(n) : 7.787 * n + 16 / 116);
  const [px, py, pz] = [x / 95.047, y / 100, z / 108.883].map(pivotXyz);
  return [116 * py - 16, 500 * (px - py), 200 * (py - pz)];
}

/** Bambu Studio's mapping distance between two colours with their opacity (0 to 1). */
export function studioColourDistance(a: string, alphaA: number, b: string, alphaB: number): number {
  const [l1, a1, b1] = studioLab(a);
  const [l2, a2, b2] = studioLab(b);
  const de = Math.hypot(l1 - l2, a1 - a2, b1 - b2);
  const da = (alphaA - alphaB) * 100;
  return Math.sqrt(de * de + da * da);
}