import * as THREE from 'three'
import type { Moment } from '../../data/day'
import type { Theme } from '../../state/theme'
import { daylight, skyAt, smooth, SUNRISE, SUNSET } from './sky'

/**
 * Westgate Depot as an architect's model, seen from the north so the sun
 * crosses left (east) to right (west). Every string is 25 real panels, in its
 * real place: 12 strings, 300 panels. Loaded on demand, so three.js never
 * delays the figures around it.
 */

type Roof = { x: number; z: number; w: number; d: number; h: number; strings: [string, number, number][] }
const ROOFS: Roof[] = [
  { x: 0, z: -2.5, w: 13.4, d: 3, h: 2.5, strings: [['S-01', -5.2, 0], ['S-02', -2.6, 0], ['S-03', 0, 0], ['S-04', 2.6, 0], ['S-05', 5.2, 0]] },
  { x: -5.15, z: 1.4, w: 3.1, d: 4.2, h: 1.75, strings: [['S-09', 0, 0]] },
  { x: -1.75, z: 1.4, w: 3.1, d: 4.2, h: 1.25, strings: [['S-07', 0, -1], ['S-08', 0, 1]] },
  { x: 3.4, z: 1.4, w: 6.6, d: 4.2, h: 2, strings: [['S-06', -1.6, -1], ['S-10', 1.6, -1], ['S-11', -1.6, 1], ['S-12', 1.6, 1]] },
]
const SOILED = new Set(['S-07', 'S-08'])
const HUB = new THREE.Vector3(7.6, 0.9, 0.2)
const BATTERY = new THREE.Vector3(10.6, 0, 2.6)
const PYLON = new THREE.Vector3(11.2, 0, -4.2)
const GREEN = new THREE.Color('#1FE88A')
const RED = new THREE.Color('#E5484D')
const DOTS = 14

export type Anchor = 'sun' | 'site' | 'battery' | 'grid' | 'string'
export type SceneEvents = {
  /** Called each frame with screen positions, in CSS pixels, for the labels. */
  place: (at: Partial<Record<Anchor, { x: number; y: number }>>) => void
  hover: (string: string | null) => void
  pick: (string: string) => void
  /** The sun is being dragged to this time of day. */
  scrub: (t: number) => void
}
type Panel = { string: string; x: number; y: number; z: number; delay: number; lift: number; order: number }
type Flow = { curve: THREE.QuadraticBezierCurve3; dots: THREE.InstancedMesh; line: THREE.Line; phase: number; kw: () => number; hue: () => THREE.Color }

const easeOut = (k: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 4)

export default class DepotScene {
  private gl: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(25, 1, 1, 120)
  private ro: ResizeObserver
  private io: IntersectionObserver
  private raf = 0
  private visible = true
  private last = 0
  private clock = 0
  private startAt: number | null = null
  private size = { w: 1, h: 1 }

  private m: Moment | null = null
  private theme: Theme = 'light'
  private shade = 1
  private booked: Record<string, true> = {}
  private bookedAt: Record<string, number> = {}

  private key = new THREE.DirectionalLight('#fff', 2.6)
  private fill = new THREE.HemisphereLight('#fff', '#b9c6bf', 1.5)
  private shadowMat = new THREE.ShadowMaterial({ opacity: 0.16 })
  private wall = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 })
  private trim = new THREE.MeshStandardMaterial({ color: '#cfd8d3', roughness: 0.9 })
  private door = new THREE.MeshStandardMaterial({ color: '#9aa8a1', roughness: 0.8, emissive: '#ffd9a0', emissiveIntensity: 0 })
  private wire = new THREE.LineBasicMaterial({ color: '#0a0a0a', transparent: true, opacity: 0.22 })
  private cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.95 })
  private panels: Panel[] = []
  private mesh!: THREE.InstancedMesh
  private hits: THREE.Mesh[] = []
  private centres = new Map<string, THREE.Vector3>()
  private sun = new THREE.Mesh(new THREE.SphereGeometry(0.62, 40, 28), new THREE.MeshBasicMaterial({ color: GREEN }))
  private ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.025, 8, 64), new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0 }))
  private cells: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>[] = []
  private flows: Flow[] = []
  private clouds: THREE.Group[] = []

  private ray = new THREE.Raycaster()
  private pointer = { x: 0, y: 0, px: -999, py: -999, on: false }
  private sway = { x: 0, y: 0 }
  private floorHit = new THREE.Vector3(999, 0, 999)
  private hovered: string | null = null
  private dragging = false
  private grabbed = false
  private tmp = new THREE.Object3D()
  private v = new THREE.Vector3()
  private c = new THREE.Color()
  private canvas: HTMLCanvasElement
  private ev: SceneEvents
  private still: boolean

  constructor(canvas: HTMLCanvasElement, ev: SceneEvents, still: boolean) {
    this.canvas = canvas
    this.ev = ev
    this.still = still
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.gl.shadowMap.enabled = true
    this.gl.shadowMap.type = THREE.PCFShadowMap
    this.build()
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas)
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.wake() })
    this.io.observe(canvas)
    canvas.addEventListener('pointermove', this.onMove)
    canvas.addEventListener('pointerleave', this.onLeave)
    canvas.addEventListener('pointerdown', this.onDown)
    canvas.addEventListener('pointerup', this.onUp)
    canvas.addEventListener('click', this.onClick)
    canvas.addEventListener('pointercancel', this.onUp)
    this.resize()
  }

  /** Begins the build-up: the model assembles while the camera settles. */
  start() { this.startAt = this.clock; this.wake() }

  set(m: Moment, theme: Theme, shade: number, booked: Record<string, true>) {
    for (const id of Object.keys(booked)) if (!this.booked[id] && this.m) this.bookedAt[id] = this.clock
    this.m = m; this.theme = theme; this.shade = shade; this.booked = booked
    this.wake()
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect(); this.io.disconnect()
    const c = this.canvas
    c.removeEventListener('pointermove', this.onMove)
    c.removeEventListener('pointerleave', this.onLeave)
    c.removeEventListener('pointerdown', this.onDown)
    c.removeEventListener('pointerup', this.onUp)
    c.removeEventListener('click', this.onClick)
    c.removeEventListener('pointercancel', this.onUp)
    this.scene.traverse((o) => {
      const x = o as THREE.Mesh
      x.geometry?.dispose()
      if (x.material) (Array.isArray(x.material) ? x.material : [x.material]).forEach((k) => k.dispose())
    })
    this.key.dispose()
    this.gl.dispose()
  }

  /* ---------- Model ---------- */

  private box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = this.scene) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    b.position.set(x, y, z)
    b.castShadow = b.receiveShadow = true
    parent.add(b)
    return b
  }

  private bar(a: THREE.Vector3, b: THREE.Vector3, r: number) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6), this.trim)
    s.position.copy(a).lerp(b, 0.5)
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    s.castShadow = true
    this.scene.add(s)
  }

  private build() {
    const { scene } = this
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), this.shadowMat)
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor, this.fill, this.key, this.key.target)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048)
    this.key.shadow.radius = 5
    this.key.shadow.normalBias = 0.03
    Object.assign(this.key.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 60 })

    // Buildings, with a parapet line and loading doors facing us.
    for (const r of ROOFS) {
      this.box(r.w, r.h, r.d, this.wall, r.x, r.h / 2, r.z)
      for (const s of [-1, 1]) {
        this.box(r.w, 0.12, 0.09, this.trim, r.x, r.h + 0.06, r.z + s * (r.d / 2 - 0.045))
        this.box(0.09, 0.12, r.d, this.trim, r.x + s * (r.w / 2 - 0.045), r.h + 0.06, r.z)
      }
      if (r.z > 0) {
        const n = r.w > 4 ? 4 : 2
        for (let i = 0; i < n; i++) this.box(0.85, 0.9, 0.06, this.door, r.x + (i - (n - 1) / 2) * 1.45, 0.47, r.z + r.d / 2 + 0.02)
      }
      for (const [id, sx, sz] of r.strings) {
        const cx = r.x + sx, cz = r.z + sz
        this.centres.set(id, new THREE.Vector3(cx, r.h + 0.3, cz))
        const hit = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.5, 1.9))
        hit.position.set(cx, r.h + 0.2, cz)
        hit.updateMatrixWorld()
        hit.userData.id = id
        this.hits.push(hit)
        for (let i = 0; i < 25; i++) {
          const x = cx + ((i % 5) - 2) * 0.44, z = cz + (Math.floor(i / 5) - 2) * 0.34
          this.panels.push({ string: id, x, y: r.h + 0.16, z, delay: 0.5 + (x + 7) * 0.055 + (z + 4) * 0.05, lift: 0, order: i })
        }
      }
    }
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.035, 0.3), new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.35 }), this.panels.length)
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.panels.forEach((p, i) => this.mesh.setColorAt(i, this.c.set(SOILED.has(p.string) ? '#B93A42' : '#1C2A25')))
    scene.add(this.mesh)

    // Inverter cabinet: where every flow meets.
    this.box(0.5, 1, 1.6, this.trim, HUB.x, 0.5, HUB.z)

    // Battery container with ten charge cells on the face.
    this.box(3, 1.35, 1.3, this.wall, BATTERY.x, 0.68, BATTERY.z)
    for (let i = 0; i < 10; i++) {
      const cell = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.85, 0.05), new THREE.MeshBasicMaterial())
      cell.position.set(BATTERY.x - 1.17 + i * 0.26, 0.68, BATTERY.z + 0.66)
      scene.add(cell)
      this.cells.push(cell)
    }

    // Grid pylon and its outgoing lines.
    const top = 4.6
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      this.bar(new THREE.Vector3(PYLON.x + sx * 0.62, 0, PYLON.z + sz * 0.62), new THREE.Vector3(PYLON.x + sx * 0.12, top, PYLON.z + sz * 0.12), 0.035)
    }
    for (const y of [0.9, 1.9, 2.8]) {
      const r = 0.62 - (0.5 * y) / top, q = 0.62 - (0.5 * (y + 0.9)) / top
      this.bar(new THREE.Vector3(PYLON.x - r, y, PYLON.z + r), new THREE.Vector3(PYLON.x + q, y + 0.9, PYLON.z + q), 0.02)
      this.bar(new THREE.Vector3(PYLON.x + r, y, PYLON.z + r), new THREE.Vector3(PYLON.x - q, y + 0.9, PYLON.z + q), 0.02)
    }
    for (const y of [3.4, 4.2]) {
      this.bar(new THREE.Vector3(PYLON.x, y, PYLON.z - 1.3), new THREE.Vector3(PYLON.x, y, PYLON.z + 1.3), 0.03)
      for (const s of [-1.25, 1.25]) {
        const span = new THREE.QuadraticBezierCurve3(new THREE.Vector3(PYLON.x, y, PYLON.z + s), new THREE.Vector3(PYLON.x + 9, y - 1.6, PYLON.z + s - 2), new THREE.Vector3(PYLON.x + 22, y + 0.6, PYLON.z + s - 5))
        scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(span.getPoints(30)), this.wire))
      }
    }

    // The path the sun takes today.
    const arc: THREE.Vector3[] = []
    for (let i = 0; i <= 90; i++) arc.push(this.sunAt(SUNRISE + ((SUNSET - SUNRISE) * i) / 90, new THREE.Vector3()))
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(arc), this.wire), this.sun, this.ring)

    // Energy flows. Faster and denser dots mean more power.
    const solar = () => (this.m?.solar ?? 0) / 4
    for (const r of ROOFS) this.flow(new THREE.Vector3(r.x, r.h + 0.35, r.z), HUB, 2.6, solar, () => GREEN)
    this.flow(HUB, new THREE.Vector3(BATTERY.x, 1.35, BATTERY.z), 1.6, () => this.m?.battery ?? 0, () => GREEN)
    this.flow(HUB, new THREE.Vector3(PYLON.x, 3.4, PYLON.z), 1.4, () => this.m?.grid ?? 0, () => ((this.m?.grid ?? 0) < 0 ? RED : GREEN))
    this.flow(HUB, new THREE.Vector3(5.58, 0.55, 3.6), 0, () => this.m?.load ?? 0, () => GREEN, new THREE.Vector3(8.1, 1.9, 5))

    // Clouds gather when output falls short of a clear sky.
    const puff = new THREE.SphereGeometry(1, 20, 14)
    for (const [x, z, s] of [[-6, -3, 1.1], [1, -5, 1.35], [6.5, -1, 0.95]]) {
      const g = new THREE.Group()
      for (const [px, py, pr] of [[-1.3, 0, 0.75], [0, 0.3, 1.1], [1.25, 0.05, 0.85], [2.2, -0.15, 0.5]]) {
        const b = new THREE.Mesh(puff, this.cloudMat)
        b.position.set(px, py, 0); b.scale.set(pr, pr * 0.72, pr * 0.8); b.castShadow = true
        g.add(b)
      }
      g.position.set(x, 5.4, z)
      g.userData = { x, s }
      scene.add(g)
      this.clouds.push(g)
    }
  }

  private flow(a: THREE.Vector3, b: THREE.Vector3, rise: number, kw: Flow['kw'], hue: Flow['hue'], via?: THREE.Vector3) {
    const mid = via ?? a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y) + rise)
    const curve = new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone())
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial(), DOTS)
    dots.frustumCulled = false
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(40)), this.wire)
    this.scene.add(dots, line)
    this.flows.push({ curve, dots, line, phase: this.flows.length * 0.13, kw, hue })
  }

  private sunAt(t: number, out: THREE.Vector3) {
    const a = Math.PI * daylight(t)
    return out.set(2 - 11.5 * Math.cos(a), 0.4 + 4.9 * Math.sin(a), -8)
  }

  /* ---------- Pointer ---------- */

  private locate(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect()
    const p = this.pointer
    p.px = e.clientX - r.left; p.py = e.clientY - r.top
    p.x = (p.px / r.width) * 2 - 1; p.y = -((p.py / r.height) * 2 - 1)
    p.on = true
  }
  private project(v: THREE.Vector3) {
    this.v.copy(v).project(this.camera)
    return { x: ((this.v.x + 1) / 2) * this.size.w, y: ((1 - this.v.y) / 2) * this.size.h }
  }
  private nearSun() {
    const s = this.project(this.sun.position)
    return this.sun.visible && Math.hypot(s.x - this.pointer.px, s.y - this.pointer.py) < 44
  }
  private onMove = (e: PointerEvent) => {
    this.locate(e)
    if (this.dragging) {
      // Nearest point on the sun's path to the pointer.
      let best = SUNRISE, d = Infinity
      const p = new THREE.Vector3()
      for (let i = 0; i <= 150; i++) {
        const t = SUNRISE + ((SUNSET - SUNRISE) * i) / 150
        const s = this.project(this.sunAt(t, p))
        const q = Math.hypot(s.x - this.pointer.px, (s.y - this.pointer.py) * 0.35)
        if (q < d) { d = q; best = t }
      }
      this.ev.scrub(best)
    } else {
      this.ray.setFromCamera(new THREE.Vector2(this.pointer.x, this.pointer.y), this.camera)
      const hit = this.ray.intersectObjects(this.hits)[0]
      const id = (hit?.object.userData.id as string | undefined) ?? null
      if (hit) this.floorHit.copy(hit.point); else this.floorHit.set(999, 0, 999)
      if (id !== this.hovered) { this.hovered = id; this.ev.hover(id) }
      this.canvas.style.cursor = this.nearSun() ? 'grab' : id ? 'pointer' : ''
    }
    this.wake()
  }
  private onLeave = () => {
    this.pointer.on = false; this.pointer.x = this.pointer.y = 0; this.pointer.px = this.pointer.py = -999
    this.floorHit.set(999, 0, 999)
    if (this.hovered) { this.hovered = null; this.ev.hover(null) }
    this.wake()
  }
  private onDown = (e: PointerEvent) => {
    this.locate(e)
    if (this.nearSun()) {
      this.dragging = this.grabbed = true
      this.canvas.setPointerCapture(e.pointerId)
      this.canvas.style.cursor = 'grabbing'
    } else { this.grabbed = false; this.onMove(e) }
  }
  // A click, not a press: on touch, a press may be the start of a scroll.
  private onClick = () => { if (!this.grabbed && this.hovered) this.ev.pick(this.hovered) }
  private onUp = () => { this.dragging = false; this.canvas.style.cursor = '' }

  /* ---------- Frame ---------- */

  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    this.size = { w, h }
    // Sharp on small screens, but never more than about 3.6 million pixels a frame.
    this.gl.setPixelRatio(Math.min(2, window.devicePixelRatio, Math.sqrt(3.6e6 / (w * h))))
    this.gl.setSize(w, h, false)
    this.camera.aspect = w / h
    this.wake()
  }

  private wake() { if (!this.raf && this.visible) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame) } }

  private frame = (now: number) => {
    this.raf = 0
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
    this.last = now
    this.clock += dt
    if (this.m && this.size.w > 1) this.draw(dt, this.m)
    // With reduced motion, only redraw when something changes.
    if (this.visible && !this.still) this.raf = requestAnimationFrame(this.frame)
  }

  private draw(dt: number, m: Moment) {
    const { w, h } = this.size
    const since = this.still ? 99 : this.startAt === null ? 0 : this.clock - this.startAt
    const follow = this.still ? 1 : 1 - Math.exp(-dt * 5)
    const sky = skyAt(m.t, this.theme)
    const dark = this.theme === 'dark'
    const lit = smooth(-0.05, 0.35, sky.alt)

    this.gl.setClearColor(this.c.set(sky.css), 1)
    this.wall.color.set(dark ? '#4a5751' : '#ffffff')
    this.trim.color.set(dark ? '#64726b' : '#c9d3cd')
    this.door.color.set(dark ? '#2d3733' : '#93a29a')
    this.door.emissiveIntensity = sky.night * 0.95
    this.wire.color.set(sky.onDark ? '#ffffff' : '#0a0a0a')

    // Sun, its light and the shadows it throws.
    this.sunAt(m.t, this.sun.position)
    const up = smooth(-0.08, 0.06, sky.alt) * easeOut((since - 0.2) / 1.2)
    this.sun.visible = up > 0.01
    const hot = this.dragging || (this.pointer.on && this.nearSun())
    this.sun.scale.setScalar(up * (this.dragging ? 1.18 : 1))
    this.ring.position.copy(this.sun.position)
    this.ring.lookAt(this.camera.position)
    const rm = this.ring.material
    rm.opacity += ((hot ? 1 : 0) - rm.opacity) * follow
    this.ring.scale.setScalar(0.8 + rm.opacity * 0.35)
    this.key.position.copy(this.sun.position).multiplyScalar(1.6)
    this.key.position.y = Math.max(2.6, this.key.position.y)
    const light = lit * (1 - m.cloud * 0.55) * this.shade
    if (lit < 0.03) this.key.position.set(-8, 14, 8)
    this.key.color.set('#ffffff').lerp(this.c.set('#ffc98a'), 1 - smooth(0.1, 0.6, sky.alt))
    this.key.intensity = 0.25 + light * (dark ? 2.3 : 2.1)
    this.fill.intensity = (dark ? 0.55 : 0.5) + lit * (dark ? 0.9 : 1.55)
    this.fill.groundColor.set(dark ? '#1d2622' : '#b4c1ba')
    this.shadowMat.opacity = (dark ? 0.42 : 0.2) * (0.35 + 0.65 * light)

    // Panels: assemble, then swell under the pointer.
    this.panels.forEach((p, i) => {
      const k = easeOut((since - p.delay) / 1.1)
      const near = this.pointer.on ? Math.exp(-(((p.x - this.floorHit.x) ** 2 + (p.z - this.floorHit.z) ** 2) / 1.1)) : 0
      const b = this.bookedAt[p.string]
      const wash = b === undefined ? 9 : this.clock - b - p.order * 0.035
      const splash = wash > 0 && wash < 0.9 ? Math.sin((wash / 0.9) * Math.PI) : 0
      p.lift += (near * 0.42 + splash * 0.6 - p.lift) * (this.still ? 1 : 1 - Math.exp(-dt * 9))
      this.tmp.position.set(p.x, p.y + p.lift + (1 - k) * 3.2, p.z)
      this.tmp.rotation.set(-0.12 - p.lift * 0.5, 0, (1 - k) * 1.2)
      this.tmp.scale.setScalar(Math.max(0.0001, k))
      this.tmp.updateMatrix()
      this.mesh.setMatrixAt(i, this.tmp.matrix)
      const soiled = SOILED.has(p.string)
      const isBooked = !!this.booked[p.string] && (b === undefined || wash > 0)
      this.c.set(soiled ? (isBooked ? '#1E7A50' : '#B93A42') : dark ? '#0E1512' : '#1C2A25')
      if (this.hovered === p.string) this.c.lerp(soiled && !isBooked ? RED : GREEN, 0.6)
      const at = this.mesh.instanceColor!
      const a = follow * 1.6 > 1 ? 1 : follow * 1.6
      at.setXYZ(i, at.getX(i) + (this.c.r - at.getX(i)) * a, at.getY(i) + (this.c.g - at.getY(i)) * a, at.getZ(i) + (this.c.b - at.getZ(i)) * a)
    })
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.instanceColor!.needsUpdate = true

    // Battery cells fill from the left.
    this.cells.forEach((cell, i) => {
      const f = Math.min(1, Math.max(0, m.soc / 10 - i))
      cell.material.color.set(sky.onDark ? '#34403a' : '#d3dcd7').lerp(GREEN, f)
    })

    // Flows.
    const born = smooth(1.5, 2.6, since)
    for (const f of this.flows) {
      const kw = f.kw(), mag = Math.abs(kw)
      f.phase += Math.sign(kw) * dt * (0.1 + mag * 0.006)
      const n = mag < 0.4 ? 0 : Math.min(DOTS, 2 + Math.round(mag / 5))
      ;(f.dots.material as THREE.MeshBasicMaterial).color.copy(f.hue())
      f.line.visible = born > 0.1
      for (let i = 0; i < DOTS; i++) {
        const u = (((i / Math.max(1, n) + f.phase) % 1) + 1) % 1
        f.curve.getPoint(u, this.tmp.position)
        this.tmp.rotation.set(0, 0, 0)
        this.tmp.scale.setScalar(i < n ? Math.max(0.0001, born * Math.min(1, Math.sin(u * Math.PI) * 4)) : 0.0001)
        this.tmp.updateMatrix()
        f.dots.setMatrixAt(i, this.tmp.matrix)
      }
      f.dots.instanceMatrix.needsUpdate = true
    }

    const cover = Math.max(m.cloud, (1 - this.shade) * 2.2)
    this.cloudMat.color.set(dark ? '#56635d' : '#ffffff')
    this.cloudMat.emissive.set('#ffffff')
    this.cloudMat.emissiveIntensity = dark ? 0 : 0.34 * lit
    this.clouds.forEach((g, i) => {
      const s = g.scale.x + (Math.min(1, cover * 1.3) * (g.userData.s as number) - g.scale.x) * follow
      g.scale.setScalar(Math.max(0.0001, s))
      g.visible = s > 0.02
      g.position.x = (g.userData.x as number) + Math.sin(this.clock * 0.16 + i * 2) * 1.3
      g.position.y = 5.4 + Math.sin(this.clock * 0.5 + i) * 0.12
    })

    // Camera: swings down into place, leans with the pointer, lifts as you scroll away.
    const settle = this.still ? 1 : easeOut(since / 3)
    this.sway.x += ((this.dragging ? 0 : this.pointer.x) - this.sway.x) * follow * 0.5
    this.sway.y += ((this.dragging ? 0 : this.pointer.y) - this.sway.y) * follow * 0.5
    const gone = this.still ? 0 : Math.min(1, Math.max(0, -this.canvas.getBoundingClientRect().top / h))
    const angle = -0.36 + (1 - settle) * -0.9 + this.sway.x * 0.09 + gone * 0.35
    const pitch = 0.5 + (1 - settle) * 0.6 - this.sway.y * 0.05 + gone * 0.35
    const wide = w / h > 1.5
    const dist = (wide ? 35 : 35 * Math.max(1, 1.62 / (w / h))) * (1 + (1 - settle) * 0.35)
    this.camera.position.set(Math.sin(angle) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(angle) * Math.cos(pitch) * dist)
    this.camera.lookAt(wide ? 1.5 : 2.6, 1.2, -1.2)
    // Leave room for the reading on the left and the timeline below.
    this.camera.setViewOffset(w, h, wide ? -w * 0.1 : 0, h * 0.02, w, h)
    this.camera.updateMatrixWorld()

    this.gl.render(this.scene, this.camera)

    const str = this.hovered ? this.centres.get(this.hovered) : undefined
    this.ev.place({
      sun: this.sun.visible ? this.project(this.sun.position) : undefined,
      site: this.project(new THREE.Vector3(3.4, 0.4, 4.2)),
      battery: this.project(new THREE.Vector3(BATTERY.x, 0, BATTERY.z + 0.9)),
      grid: this.project(new THREE.Vector3(PYLON.x, 4.8, PYLON.z)),
      string: str && this.project(str),
    })
  }
}
