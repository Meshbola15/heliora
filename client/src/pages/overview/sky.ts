import type { Theme } from '../../state/theme'

export const SUNRISE = 5.6
export const SUNSET = 18.07

type RGB = [number, number, number]
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
const PALETTE: Record<Theme, { day: RGB; low: RGB; night: RGB }> = {
  light: { day: hex('#E3EDE7'), low: hex('#F4DDC3'), night: hex('#101A16') },
  dark: { day: hex('#1B2521'), low: hex('#33271D'), night: hex('#0B100E') },
}
export const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
const mix = (a: RGB, b: RGB, k: number) => a.map((v, i) => v + (b[i] - v) * k) as RGB

/** How far through daylight we are: 0 at sunrise, 1 at sunset. */
export const daylight = (t: number) => (t - SUNRISE) / (SUNSET - SUNRISE)

/** Sky colour for a time of day, and whether text on it should be light or dark. */
export function skyAt(t: number, theme: Theme) {
  const u = daylight(t)
  const alt = Math.sin(Math.PI * Math.min(1.15, Math.max(-0.15, u)))
  const p = PALETTE[theme]
  const night = smooth(0.1, -0.16, alt)
  const rgb = mix(mix(p.low, p.day, smooth(0.12, 0.6, alt)), p.night, night)
  const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255
  return { alt, night, css: `rgb(${rgb.map(Math.round).join(',')})`, onDark: lum < 0.5 }
}
