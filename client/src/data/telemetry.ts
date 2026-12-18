/**
 * Simulated SCADA feed for Westgate Depot.
 *
 * A small physical model rather than random numbers, so every figure on every
 * page agrees with every other: solar follows the sun and passing clouds, the
 * cold store's load follows its compressor racks, the battery absorbs surplus
 * up to its 30 kW limit, and the grid takes the remainder. The starting state
 * is exactly the design's 13:40 snapshot (86.4 kW = 51.0 load + 30.0 battery + 5.4 export).
 */

export const SAMPLE_MS = 5000
export const CAPACITY_KWP = 120
export const BATTERY_KWH = 200
export const CHARGE_LIMIT = 30
export const DISCHARGE_LIMIT = 40

/** Site clock starts at 13:40:00 on Sat 12 Dec 2026 and runs in real time. */
export const SITE_START = { h: 13, m: 40 }
const SUNRISE = 5.6, SUNSET = 18.07
const G_NOW = 812 // W/m² at 13:40, from the weather card
const shape = (h: number) => (h <= SUNRISE || h >= SUNSET ? 0 : Math.pow(Math.sin((Math.PI * (h - SUNRISE)) / (SUNSET - SUNRISE)), 1.25))
const G_MAX = G_NOW / shape(13 + 40 / 60)
/** Array output per W/m², fitted so 812 W/m² gives the design's 86.4 kW (soiling and temperature included). */
const K = 86.4 / G_NOW

export const STRING_IDS = ['S-01', 'S-02', 'S-03', 'S-04', 'S-05', 'S-06', 'S-07', 'S-08', 'S-09', 'S-10', 'S-11', 'S-12'] as const
const STRING_NOW = [7.5, 7.6, 7.4, 7.5, 7.6, 7.3, 5.6, 5.9, 7.5, 7.4, 7.6, 7.5]
const STRING_TODAY = [31.4, 31.9, 31.2, 31.6, 31.8, 31.0, 24.6, 23.4, 31.7, 31.5, 32.0, 31.9]
const STRING_TEMP = [41, 42, 41, 43, 42, 40, 39, 39, 40, 41, 42, 41]
export const INVERTERS = { 'INV-A': [0, 1, 2], 'INV-B': [3, 4, 5], 'INV-C': [6, 7, 8], 'INV-D': [9, 10, 11] } as const

/** Cold-store load: base services plus three refrigeration compressor racks that cycle. */
const BASE_LOAD = 44.2
const RACK_KW = [6.8, 6.8, 5.9]
const ROOMS = ['Freezer room 1', 'Freezer room 2', 'Chill room']
const SETPOINT = ['−22.0 °C', '−22.0 °C', '+2.0 °C']
const DOORS = [2, 3, 5, 6]

export type StringLive = { now: number; today: number; temp: number }
export type Cloud = { until: number; depth: number; ramp: number; start: number }

export type Telemetry = {
  /** Site-clock seconds since midnight. */
  t: number
  /** Real time of the last sample, for "updated 3 s ago". */
  at: number
  irradiance: number
  solar: number
  load: number
  /** Positive while charging. */
  battery: number
  /** Positive while exporting, negative while importing. */
  grid: number
  soc: number
  stored: number
  cellTemp: number
  racks: boolean[]
  ambient: number
  today: { solar: number; import: number; export: number; charged: number; discharged: number; selfUsed: number }
  strings: Record<string, StringLive>
  jitter: number[]
  cloud: Cloud | null
  seq: number
}

/** `notice` goes to notifications; `log` only to the site activity log. */
export type LiveEvent = { id: string; title: string; body: string; to: string; level: 'notice' | 'log' }

export function initial(at: number): Telemetry {
  const strings: Record<string, StringLive> = {}
  STRING_IDS.forEach((id, i) => { strings[id] = { now: STRING_NOW[i], today: STRING_TODAY[i], temp: STRING_TEMP[i] } })
  return {
    t: SITE_START.h * 3600 + SITE_START.m * 60, at,
    irradiance: G_NOW, solar: 86.4, load: 51.0, battery: 30.0, grid: 5.4,
    soc: 55.5, stored: 111, cellTemp: 24.0, racks: [true, false, false], ambient: 29,
    today: { solar: 364, import: 168, export: 11, charged: 71, discharged: 20, selfUsed: 282 },
    strings, jitter: STRING_IDS.map(() => 0), cloud: null, seq: 0,
  }
}

const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) }
const round1 = (x: number) => Math.round(x * 10) / 10
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** Advances the model by `dt` seconds; returns the next state and any events worth telling the operator. */
export function step(s: Telemetry, dt: number, at: number): { next: Telemetry; events: LiveEvent[] } {
  const events: LiveEvent[] = []
  const t = s.t + dt
  const h = (t / 3600) % 24
  const hhmm = clock(t)

  // Passing cumulus: about one every 4–5 minutes at 15% cover, 40–150 s long.
  let cloud = s.cloud
  if (cloud && t > cloud.until) {
    events.push({ id: `cloud-${s.seq}`, title: 'Passing cloud cleared', body: `Output dipped ${Math.round(cloud.depth * 100)}% for ${Math.round((cloud.until - cloud.start) / 60 * 10) / 10} min across all 12 strings, then recovered. Weather, not equipment.`, to: '/production', level: 'log' })
    cloud = null
  }
  if (!cloud && shape(h) > 0.05 && Math.random() < dt / 270) {
    const len = 40 + Math.random() * 110
    cloud = { start: t, until: t + len, depth: 0.18 + Math.random() * 0.24, ramp: 12 + Math.random() * 10 }
  }
  let shade = 0
  if (cloud) {
    const into = t - cloud.start, left = cloud.until - t
    shade = cloud.depth * clamp(Math.min(into, left) / cloud.ramp, 0, 1)
  }

  const irradiance = Math.max(0, G_MAX * shape(h) * (1 - shade) * (1 + gauss() * 0.004))
  const jitter = s.jitter.map((j) => clamp(j * 0.85 + gauss() * 0.004, -0.02, 0.02))
  const strings: Record<string, StringLive> = {}
  let solar = 0
  STRING_IDS.forEach((id, i) => {
    const now = Math.max(0, (STRING_NOW[i] / 86.4) * K * irradiance * (1 + jitter[i]))
    solar += now
    const prev = s.strings[id]
    const target = s.ambient + irradiance * 0.016 + (i % 3) * 0.6
    strings[id] = { now, today: prev.today + (now * dt) / 3600, temp: prev.temp + (target - prev.temp) * Math.min(1, dt / 300) }
  })

  // Compressor racks cycle on thermostat demand; warmer afternoons keep them busier.
  const racks = s.racks.map((on, i) => {
    const p = on ? dt / (i === 0 ? 900 : 300) : dt / (i === 0 ? 240 : 520)
    if (Math.random() >= p) return on
    events.push(on
      ? { id: `rack-${s.seq}-${i}`, title: `Compressor rack ${i + 1} cycled off`, body: `${ROOMS[i]} back at set point (${SETPOINT[i]}). Site load down ${RACK_KW[i].toFixed(1)} kW.`, to: '/overview', level: 'log' }
      : { id: `rack-${s.seq}-${i}`, title: `Compressor rack ${i + 1} started`, body: `${ROOMS[i]} rose to ${i === 2 ? '+3.' + (1 + Math.floor(Math.random() * 6)) : '−' + (20.4 + Math.random() * 0.6).toFixed(1)} °C after dock door ${DOORS[Math.floor(Math.random() * DOORS.length)]} opened. Site load up ${RACK_KW[i].toFixed(1)} kW.`, to: '/overview', level: 'log' })
    return !on
  })
  const load = BASE_LOAD + racks.reduce((a, on, i) => a + (on ? RACK_KW[i] : 0), 0) + gauss() * 0.35

  // Battery takes the surplus up to its limit, or covers the shortfall above the floor.
  const full = s.soc >= 99.5
  const atFloor = s.soc <= 20
  let battery = clamp(solar - load, -DISCHARGE_LIMIT, CHARGE_LIMIT)
  if (battery > 0 && full) battery = 0
  if (battery < 0 && atFloor) battery = 0
  const stored = clamp(s.stored + ((battery > 0 ? battery * 0.97 : battery / 0.97) * dt) / 3600, 0, BATTERY_KWH)
  const soc = (stored / BATTERY_KWH) * 100
  const grid = solar - load - battery
  const cellTemp = s.cellTemp + ((22.5 + Math.abs(battery) * 0.06) - s.cellTemp) * Math.min(1, dt / 600)

  const crossed = [60, 70, 80, 90, 100].find((m) => s.soc < m && soc >= m)
  if (crossed) events.push({ id: `soc-${crossed}`, title: crossed === 100 ? 'Battery full' : `Battery reached ${crossed}%`, body: crossed === 100 ? `200 kWh stored at ${hhmm}. Surplus solar now exports to the grid.` : `${Math.round(stored)} kWh stored, charging at ${battery.toFixed(1)} kW from solar.`, to: '/storage', level: 'notice' })
  if (s.grid >= 0 && grid < -0.5) events.push({ id: `imp-${s.seq}`, title: 'Grid import started', body: `Site load (${load.toFixed(1)} kW) is above solar (${solar.toFixed(1)} kW) and the battery is ${atFloor ? 'at its floor' : 'covering what it can'}.`, to: '/overview', level: 'notice' })

  const hrs = dt / 3600
  const today = {
    solar: s.today.solar + solar * hrs,
    import: s.today.import + Math.max(0, -grid) * hrs,
    export: s.today.export + Math.max(0, grid) * hrs,
    charged: s.today.charged + Math.max(0, battery) * hrs,
    discharged: s.today.discharged + Math.max(0, -battery) * hrs,
    selfUsed: s.today.selfUsed + Math.min(solar, load) * hrs,
  }
  return { next: { t, at, irradiance, solar, load, battery, grid, soc, stored, cellTemp, racks, ambient: s.ambient, today, strings, jitter, cloud, seq: s.seq + 1 }, events }
}

export function clock(t: number, seconds = false) {
  const x = Math.floor(t) % 86400
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(x / 3600))}:${p(Math.floor((x % 3600) / 60))}${seconds ? ':' + p(x % 60) : ''}`
}

export { round1 }

/** Overlays live output, energy today and module temperature onto a page's string rows. */
export function withLive<T extends { id: string; now: number; today: number; temp: number }>(rows: T[], L: Telemetry): T[] {
  return rows.map((r) => {
    const x = L.strings[r.id]
    return x ? { ...r, now: round1(x.now), today: round1(x.today), temp: Math.round(x.temp) } : r
  })
}

/** Scales a figure quoted for 812 W/m² to the sunlight right now. */
export const inThisLight = (L: Telemetry, atDesign: number) => (atDesign * L.irradiance) / G_NOW

/** Whole seconds since a real timestamp; for "updated 3 s ago". */
export const secondsSince = (at: number) => Math.max(0, Math.floor((Date.now() - at) / 1000))
