/**
 * Accent colours are personal preferences, not uniforms. Any colour a user picks is
 * clamped into a luminous band so it always reads as light on the night background.
 */
export const ACCENT_LIMITS = { sMin: 0.3, sMax: 1, lMin: 0.62, lMax: 0.8 };

export function hexToHsl(hex) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex.trim());
  if (!m) return null;
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return { h, s, l };
}

export function hslToHex({ h, s, l }) {
  const f = (n) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function clampAccent(hex) {
  const hsl = hexToHsl(hex);
  if (!hsl) return '#8fb4ff';
  const { sMin, sMax, lMin, lMax } = ACCENT_LIMITS;
  return hslToHex({ h: hsl.h, s: Math.min(sMax, Math.max(sMin, hsl.s)), l: Math.min(lMax, Math.max(lMin, hsl.l)) });
}

export const withAlpha = (hex, a) => {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex);
  if (!m) return hex;
  return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${a})`;
};
