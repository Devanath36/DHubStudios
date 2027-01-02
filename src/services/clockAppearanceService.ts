export interface ClockGlowPreset {
  id: string;
  label: string;
  hex: string;
}

export interface ClockGlowSettings {
  enabled: boolean;
  intensity: number; // 0 to 100
  color: string; // #RRGGBB
}

export const CLOCK_GLOW_STORAGE_KEY = 'dh_studio_clock_glow_v1';

export const CLOCK_GLOW_PRESETS: readonly ClockGlowPreset[] = [
  { id: 'emerald', label: 'Emerald', hex: '#00D995' },
  { id: 'cyan', label: 'Cyan', hex: '#06B6D4' },
  { id: 'amber', label: 'Amber', hex: '#F59E0B' },
  { id: 'indigo', label: 'Indigo', hex: '#6366F1' },
  { id: 'rose', label: 'Rose', hex: '#F43F5E' },
  { id: 'silver', label: 'Ice White', hex: '#CBD5E1' },
];

export const DEFAULT_CLOCK_GLOW_SETTINGS: ClockGlowSettings = {
  enabled: true,
  intensity: 75,
  color: '#00D995',
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function clampIntensity(val: unknown): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return DEFAULT_CLOCK_GLOW_SETTINGS.intensity;
  return Math.min(100, Math.max(0, Math.round(num)));
}

function normalizeHex(raw: unknown): string {
  if (typeof raw === 'string' && HEX_COLOR_RE.test(raw.trim())) {
    return raw.trim().toUpperCase();
  }
  return DEFAULT_CLOCK_GLOW_SETTINGS.color;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHex(hex).slice(1);
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

/**
 * Darkens very bright hues slightly for crisp visibility on light-mode surfaces.
 */
function darkenForLightSurface(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const factor = luminance > 0.72 ? 0.52 : luminance > 0.52 ? 0.76 : 0.92;
  const dr = Math.round(r * factor);
  const dg = Math.round(g * factor);
  const db = Math.round(b * factor);
  return `rgb(${dr}, ${dg}, ${db})`;
}

export function loadClockGlowSettings(): ClockGlowSettings {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_CLOCK_GLOW_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(CLOCK_GLOW_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CLOCK_GLOW_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ClockGlowSettings>;
    return {
      enabled:
        typeof parsed.enabled === 'boolean'
          ? parsed.enabled
          : DEFAULT_CLOCK_GLOW_SETTINGS.enabled,
      intensity: clampIntensity(parsed.intensity),
      color: normalizeHex(parsed.color),
    };
  } catch {
    return { ...DEFAULT_CLOCK_GLOW_SETTINGS };
  }
}

export function applyClockGlowCssVars(settings: ClockGlowSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const { r, g, b } = hexToRgb(settings.color);
  const scale = settings.enabled ? settings.intensity / 100 : 0;

  // Dynamic glow radii & alphas scaled smoothly from 0% to 100% intensity
  const lightDotColor = darkenForLightSurface(settings.color);
  const lightPeakAlpha = (0.72 * scale).toFixed(3);
  const lightPeakRadius = `${(1 + 5.5 * scale).toFixed(2)}px`;
  const lightSoftAlpha = (0.18 * scale).toFixed(3);

  const darkPeakAlpha = (0.98 * scale).toFixed(3);
  const darkPeakRadius = `${(1 + 6 * scale).toFixed(2)}px`;
  const darkOuterAlpha = (0.58 * scale).toFixed(3);
  const darkOuterRadius = `${(2 + 12 * scale).toFixed(2)}px`;
  const darkSoftAlpha = (0.28 * scale).toFixed(3);

  root.style.setProperty('--dh-colon-color-dark', normalizeHex(settings.color));
  root.style.setProperty('--dh-colon-color-light', lightDotColor);
  root.style.setProperty(
    '--dh-colon-glow-light-peak',
    `rgba(${r}, ${g}, ${b}, ${lightPeakAlpha})`
  );
  root.style.setProperty('--dh-colon-glow-light-radius', lightPeakRadius);
  root.style.setProperty(
    '--dh-colon-glow-light-soft',
    `rgba(${r}, ${g}, ${b}, ${lightSoftAlpha})`
  );
  root.style.setProperty(
    '--dh-colon-glow-dark-peak',
    `rgba(${r}, ${g}, ${b}, ${darkPeakAlpha})`
  );
  root.style.setProperty('--dh-colon-glow-dark-radius', darkPeakRadius);
  root.style.setProperty(
    '--dh-colon-glow-dark-outer',
    `rgba(${r}, ${g}, ${b}, ${darkOuterAlpha})`
  );
  root.style.setProperty('--dh-colon-glow-dark-outer-radius', darkOuterRadius);
  root.style.setProperty(
    '--dh-colon-glow-dark-soft',
    `rgba(${r}, ${g}, ${b}, ${darkSoftAlpha})`
  );
  root.dataset.clockColonGlow = settings.enabled ? 'on' : 'off';
}

export function saveClockGlowSettings(
  next: Partial<ClockGlowSettings>
): ClockGlowSettings {
  const merged: ClockGlowSettings = {
    enabled:
      typeof next.enabled === 'boolean'
        ? next.enabled
        : DEFAULT_CLOCK_GLOW_SETTINGS.enabled,
    intensity: clampIntensity(next.intensity),
    color: normalizeHex(next.color),
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CLOCK_GLOW_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // Ignore storage quota or privacy mode errors
    }
  }

  applyClockGlowCssVars(merged);
  return merged;
}
