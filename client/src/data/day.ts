/** Saturday 12 December, hour by hour: recorded up to 13:40, forecast after. */
export type Hour = { h: number; p: number; f: number; l: number; b: number; g: number; why: string; now?: boolean; rest?: number; fc?: boolean }

export const HOURS: Hour[] = [
  { h: 5, p: 0, f: 0, l: 22, b: 0, g: -22, why: 'Before sunrise. The battery was already at its 20% floor, so the grid covered the site.' },
  { h: 6, p: 2, f: 2, l: 26, b: 0, g: -24, why: 'Sunrise at 06:12. Output was far below site load, so the grid made up the difference.' },
  { h: 7, p: 13, f: 14, l: 34, b: 0, g: -21, why: 'Morning ramp-up, on forecast. The grid still covered most of the site.' },
  { h: 8, p: 33, f: 34, l: 44, b: 0, g: -11, why: 'On forecast. Solar covered three quarters of site load.' },
  { h: 9, p: 55, f: 56, l: 48, b: 7, g: 0, why: 'From 09:20 solar covered the whole site, and the surplus started charging the battery.' },
  { h: 10, p: 58, f: 74, l: 50, b: 8, g: 0, why: 'A cloud band from 10:05 cut light levels. All 12 strings dropped together, so this is weather, not equipment.' },
  { h: 11, p: 58, f: 86, l: 52, b: 6, g: 0, why: 'The same cloud band, clearing at 11:50. Output was 28 kWh short of forecast.' },
  { h: 12, p: 88, f: 90, l: 50, b: 30, g: 8, why: 'Clear sky. The battery charged at its 30 kW limit and 8 kWh went to the grid.' },
  { h: 13, p: 57, f: 88, l: 34, b: 20, g: 3, now: true, rest: 29, why: 'In progress, 40 of 60 minutes. Output is on forecast and the battery is charging at its 30 kW limit.' },
  { h: 14, p: 78, f: 78, l: 52, b: 26, g: 0, fc: true, why: 'Forecast. The battery should reach 74% by 15:00.' },
  { h: 15, p: 60, f: 60, l: 50, b: 10, g: 0, fc: true, why: 'Forecast. The battery should peak at 79% as output falls toward site load.' },
  { h: 16, p: 38, f: 38, l: 46, b: -8, g: 0, fc: true, why: 'Forecast. Solar drops below site load around 15:50 and the battery takes over.' },
  { h: 17, p: 16, f: 16, l: 40, b: -24, g: 0, fc: true, why: 'Forecast. The battery covers most of the site as output fades.' },
  { h: 18, p: 2, f: 2, l: 34, b: -32, g: 0, fc: true, why: 'Forecast. Sunset at 18:04; the battery carries the site.' },
  { h: 19, p: 0, f: 0, l: 30, b: -30, g: 0, fc: true, why: 'Forecast. The battery carries the site after dark.' },
  { h: 20, p: 0, f: 0, l: 28, b: -23, g: -5, fc: true, why: 'Forecast. The battery reaches its 20% floor around 20:50, then the grid covers the night.' },
]

export const DAY_START = 5
export const DAY_END = 21

type Node = [number, number]
const at = (nodes: Node[], t: number) => {
  if (t <= nodes[0][0]) return nodes[0][1]
  for (let i = 1; i < nodes.length; i++) {
    const [x1, y1] = nodes[i]
    if (t <= x1) { const [x0, y0] = nodes[i - 1]; return y0 + ((y1 - y0) * (t - x0)) / (x1 - x0) }
  }
  return nodes[nodes.length - 1][1]
}
/** The hour in progress holds 40 minutes of energy, so scale it to an hourly rate. */
const rate = (o: Hour, v: number) => (o.now ? v * 1.5 : v)
const P: Node[] = [[4.5, 0], ...HOURS.map((o): Node => [o.h + 0.5, o.now ? o.p + (o.rest ?? 0) : o.p]), [21.5, 0]]
const F: Node[] = [[4.5, 0], ...HOURS.map((o): Node => [o.h + 0.5, o.f]), [21.5, 0]]
const LOAD: Node[] = HOURS.map((o) => [o.h + 0.5, rate(o, o.l)])
const BATT: Node[] = HOURS.map((o) => [o.h + 0.5, rate(o, o.b)])

/** Solar output in kW at a time of day. */
export const powerAt = (t: number) => at(P, t)

/** kWh in the battery at each hour boundary: 40 kWh (its 20% floor) overnight, then what went in and out. */
const STORED: Node[] = [[0, 40]]
{
  let kwh = 40
  for (const o of HOURS) {
    STORED.push([o.h, kwh])
    kwh = Math.max(40, kwh + (o.now ? 30 : o.b))
  }
  STORED.push([21, kwh])
}

export type Moment = { t: number; solar: number; load: number; battery: number; grid: number; soc: number; cloud: number }

/** Everything the depot was doing (or is expected to do) at a time of day. */
export function momentAt(t: number): Moment {
  // Hourly figures blur past sunset (18:04); panels don't, so the battery covers the difference.
  const raw = at(P, t), solar = raw * Math.min(1, Math.max(0, (18.4 - t) / 0.33))
  const load = at(LOAD, t), battery = at(BATT, t) - (raw - solar), f = at(F, t)
  return { t, solar, load, battery, grid: solar - load - battery, soc: at(STORED, t) / 2, cloud: f > 10 ? Math.min(1, Math.max(0, (1 - raw / f) * 2.6)) : 0 }
}

/** Running totals in kWh at hour boundaries. */
export const SOLAR_TOTAL: Node[] = [[5, 0], [6, 0], [7, 2], [8, 15], [9, 48], [10, 103], [11, 161], [12, 219], [13, 307], [13 + 2 / 3, 364], [14, 393], [15, 471], [16, 531], [17, 569], [18, 585], [19, 587], [21, 587]]
export const IMPORT_TOTAL: Node[] = [[0, 0], [1, 0], [5, 90], [6, 112], [7, 136], [8, 157], [9, 168], [13 + 2 / 3, 168], [20, 168], [21, 173], [24, 245]]

export function pad(n: number): string { return (n < 10 ? '0' : '') + n }
/** 13.5 → "13:30" */
export const hhmm = (t: number) => { const m = Math.round(t * 60); return pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60) }
