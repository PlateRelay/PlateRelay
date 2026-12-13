/*
 * The plain word for a sliced colour ("orange", "black"), for lines like "PETG 橙". Slices only carry a
 * colour value; the word comes from its hue, lightness and saturation.
 */

export const COLOUR_WORDS = ["black", "white", "grey", "red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink", "brown"] as const;
export type ColourWord = (typeof COLOUR_WORDS)[number];

export function colourWord(hex: string): ColourWord {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (l < 0.18) return "black";
  if (s < 0.15) return l > 0.85 ? "white" : l < 0.3 ? "black" : "grey";
  const h = d === 0 ? 0 : (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  if (h >= 15 && h < 45 && l < 0.4) return "brown";
  if (h < 15 || h >= 345) return l > 0.75 ? "pink" : "red";
  if (h < 45) return "orange";
  if (h < 70) return "yellow";
  if (h < 165) return "green";
  if (h < 195) return "cyan";
  if (h < 255) return "blue";
  if (h < 290) return "purple";
  return "pink";
}
