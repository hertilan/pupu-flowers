import { siteConfig } from '@/config/site.config';

type Hsl = { h: number; s: number; l: number };

export function hexToHsl(hex: string): Hsl {
  let value = hex.replace('#', '').trim();
  if (value.length === 3) value = value.split('').map((c) => c + c).join('');
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

const fmt = ({ h, s, l }: Hsl) => `${h} ${s}% ${l}%`;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const shift = (c: Hsl, dl: number, ds = 0): Hsl => ({ h: c.h, s: clamp(c.s + ds, 0, 100), l: clamp(c.l + dl, 0, 100) });

/** CSS variable overrides derived from `siteConfig.colors` (light + dark). */
export function buildThemeCss(colors = siteConfig.colors) {
  const primary = hexToHsl(colors.primary);
  const accent = hexToHsl(colors.accent);
  const success = hexToHsl(colors.success);

  const darkPrimary: Hsl = { h: primary.h, s: Math.min(primary.s, 70), l: 62 };
  const darkAccent: Hsl = { h: accent.h, s: Math.min(accent.s, 80), l: 55 };
  const darkSuccess: Hsl = { h: success.h, s: Math.min(success.s, 55), l: 45 };

  const light = {
    '--radius': siteConfig.theme.radius,
    '--primary': fmt(primary),
    '--secondary-foreground': fmt(primary),
    '--accent-foreground': fmt(primary),
    '--ring': fmt(primary),
    '--sidebar-primary': fmt(primary),
    '--sidebar-accent-foreground': fmt(primary),
    '--sidebar-ring': fmt(primary),
    '--destructive': fmt(accent),
    '--highlight': fmt(shift(accent, 8, -4)),
    '--success': fmt(success),
    '--gradient-hero': `linear-gradient(135deg, hsl(${fmt(primary)}) 0%, hsl(${fmt(shift(primary, 13, -30))}) 100%)`,
    '--gradient-cta': `linear-gradient(135deg, hsl(${fmt(primary)}) 0%, hsl(${fmt(shift(primary, 9, -20))}) 100%)`,
    '--gradient-success': `linear-gradient(135deg, hsl(${fmt(success)}) 0%, hsl(${fmt(shift(success, 10, -16))}) 100%)`,
    '--gradient-destructive': `linear-gradient(135deg, hsl(${fmt(accent)}) 0%, hsl(${fmt(shift(accent, -8, -9))}) 100%)`,
    '--shadow-glow': `0 0 40px hsl(${fmt(primary)} / 0.22)`,
  };

  const dark = {
    '--primary': fmt(darkPrimary),
    '--accent-foreground': fmt(shift(darkPrimary, 10)),
    '--ring': fmt(darkPrimary),
    '--sidebar-primary': fmt(darkPrimary),
    '--sidebar-accent-foreground': fmt(shift(darkPrimary, 10)),
    '--sidebar-ring': fmt(darkPrimary),
    '--destructive': fmt(darkAccent),
    '--highlight': fmt(darkAccent),
    '--success': fmt(darkSuccess),
    '--gradient-hero': `linear-gradient(135deg, hsl(${fmt(shift(darkPrimary, -22))}) 0%, hsl(${fmt(darkPrimary)}) 100%)`,
    '--gradient-cta': `linear-gradient(135deg, hsl(${fmt(shift(darkPrimary, -22))}) 0%, hsl(${fmt(darkPrimary)}) 100%)`,
    '--gradient-success': `linear-gradient(135deg, hsl(${fmt(shift(darkSuccess, -10))}) 0%, hsl(${fmt(darkSuccess)}) 100%)`,
    '--gradient-destructive': `linear-gradient(135deg, hsl(${fmt(shift(darkAccent, -10))}) 0%, hsl(${fmt(darkAccent)}) 100%)`,
    '--shadow-glow': `0 0 40px hsl(${fmt(darkPrimary)} / 0.28)`,
  };

  const block = (vars: Record<string, string>) =>
    Object.entries(vars).map(([k, v]) => `${k}:${v};`).join('');

  return `:root{${block(light)}}.dark{${block(dark)}}`;
}
