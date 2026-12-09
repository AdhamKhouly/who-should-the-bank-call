/* The home page world: one continuous scene, driven by scroll progress (0..1).
   Acts: the desk -> the floor -> every call is a tile -> ranked -> cut -> campaign -> the catch.
   Furniture: Kenney Furniture Kit (CC0). Phone: Poly by Google (CC BY 3.0). Tiles: the real
   8,236 test-set calls from results.rankBits (same layout as CallField). */
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Bloom, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { results, timeSplit } from '../../data/project'
import { FIELD_COLS, FIELD_ROWS } from '../CallField'

export type Plan = { sorted: boolean; called: number | null; random: boolean }
export type WorldProps = {
  progress: MutableRefObject<number>
  plan: Plan | null          // visitor's choice in the campaign act; null = follow the scroll
  ringing: boolean
  onAnswer: () => void
  active: boolean
  onFail: () => void
}

const N = results.test.n
const yes = Uint8Array.from(results.rankBits, (c) => (c === '1' ? 1 : 0))
function mulberry(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const shuffled = (() => { const a = Uint16Array.from({ length: N }, (_, i) => i); const r = mulberry(810); for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t } return a })()
const jitter = (() => { const r = mulberry(109); return Float32Array.from({ length: N }, () => r()) })()
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/* ---------- room layout ---------- */
const K = 5.2                       // Kenney kit units -> world units (1 world unit = 1 call tile)
const COLS = 16, ROWS = 7
const SX = FIELD_COLS / COLS, SZ = FIELD_ROWS / ROWS
const CEIL = 11.4
const deskPos = (c: number, r: number): [number, number] => [(c + 0.5) * SX - FIELD_COLS / 2, (r + 0.5) * SZ - FIELD_ROWS / 2]
export const HERO: [number, number] = deskPos(6, ROWS - 1)

const PALETTE: Record<string, string> = {
  wood: '#31447e', metal: '#8ea0d6', metalMedium: '#52639c', metalDark: '#151f45', carpet: '#2a5be0', lamp: '#fff3c4', _defaultMat: '#1c2c63', glass: '#9db4ee',
}
/* One merged, vertex-coloured geometry per kit model so each model is a single instanced draw call. */
function useKit(name: string) {
  const { scene } = useGLTF(`/assets/models/office/${name}.glb`)
  return useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    scene.updateMatrixWorld(true)
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld)
      const col = new THREE.Color(PALETTE[(m.material as THREE.Material).name] ?? '#52639c')
      const n = g.attributes.position.count, arr = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
      g.deleteAttribute('uv')
      parts.push(g.index ? g.toNonIndexed() : g)
    })
    return mergeGeometries(parts, false)!
  }, [scene])
}

type Place = { x: number; y: number; z: number; ry?: number; s?: number }
function Kit({ name, places, emissive }: { name: string; places: Place[]; emissive?: string }) {
  const geo = useKit(name)
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    places.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, p.ry ?? 0, 0); d.scale.setScalar(K * (p.s ?? 1)); d.updateMatrix(); ref.current!.setMatrixAt(i, d.matrix) })
    ref.current!.instanceMatrix.needsUpdate = true
  }, [places])
  return (
    <instancedMesh ref={ref} args={[geo, undefined, places.length]} frustumCulled={false}>
      <meshStandardMaterial vertexColors flatShading roughness={0.7} metalness={0.05} emissive={emissive ?? '#000'} emissiveIntensity={emissive ? 1.6 : 0} toneMapped={!emissive} />
    </instancedMesh>
  )
}

function Room({ progress, ringing, onAnswer }: Pick<WorldProps, 'progress' | 'ringing' | 'onAnswer'>) {
  const group = useRef<THREE.Group>(null)
  const phone = useRef<THREE.Group>(null)
  const ringLight = useRef<THREE.PointLight>(null)
  const { scene: phoneScene } = useGLTF('/assets/models/hero-phone.glb')
  const phoneObj = useMemo(() => {
    const o = phoneScene.clone(true)
    o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.geometry = m.geometry.clone(); m.geometry.computeVertexNormals(); const mat = (m.material as THREE.MeshStandardMaterial).clone(); mat.roughness = 0.45; mat.flatShading = true; m.material = mat } })
    return o
  }, [phoneScene])
  const smallPhone = useMemo(() => {
    let g: THREE.BufferGeometry | null = null, mat: THREE.Material | null = null
    phoneObj.updateMatrixWorld(true)
    phoneObj.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh && !g) { g = m.geometry.clone().applyMatrix4(m.matrixWorld); mat = m.material as THREE.Material } })
    return { g: g!, mat: mat! }
  }, [phoneObj])

  const layout = useMemo(() => {
    const desks: Place[] = [], chairs: Place[] = [], screens: Place[] = [], keys: Place[] = [], mice: Place[] = [], phones: Place[] = [], glow: Place[] = [], lamps: Place[] = []
    const rnd = mulberry(77)
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      const [x, z] = deskPos(c, r)
      const hero = x === HERO[0] && z === HERO[1]
      // desk top is ~0.38*K high, spans x 0..0.72, z -0.38..0.18 in kit units; centre it on (x, z)
      desks.push({ x: x - 0.36 * K, y: 0, z: z + 0.1 * K })
      chairs.push({ x: x - 0.07 * K + (rnd() - 0.5) * 0.5, y: 0, z: z + 0.62 * K, ry: (rnd() - 0.5) * 0.9 })
      screens.push({ x: x - 0.3 * K, y: 0.38 * K, z: z - 0.12 * K })
      glow.push({ x: x - 0.105 * K, y: 0.38 * K + 0.165 * K, z: z - 0.12 * K + 0.012 })
      keys.push({ x: x - 0.24 * K, y: 0.38 * K, z: z + 0.16 * K })
      mice.push({ x: x + 0.1 * K, y: 0.38 * K, z: z + 0.13 * K })
      if (!hero) phones.push({ x: x + 0.24 * K, y: 0.38 * K, z: z - 0.02 * K, ry: 2.6 + (rnd() - 0.5) * 0.5 })
    }
    for (let c = 0; c < 8; c++) for (let r = 0; r < 4; r++) lamps.push({ x: (c + 0.5) * (FIELD_COLS / 8) - FIELD_COLS / 2, y: CEIL - 0.06, z: (r + 0.5) * (FIELD_ROWS / 4) - FIELD_ROWS / 2 })
    // back wall of windows and two side walls, 1.7x kit scale (8.84 wide, 11 high)
    const W = 1.7 * K, walls: Place[] = [], windows: Place[] = []
    const x0 = -FIELD_COLS / 2 - 10, z0 = -FIELD_ROWS / 2 - 9, nx = Math.ceil((FIELD_COLS + 20) / W), nz = Math.ceil((FIELD_ROWS + 30) / W)
    for (let i = 0; i < nx; i++) (i % 3 === 1 ? windows : walls).push({ x: x0 + i * W, y: 0, z: z0, s: 1.7 })
    for (let i = 0; i < nz; i++) { walls.push({ x: x0, y: 0, z: z0 + (i + 1) * W, ry: Math.PI / 2, s: 1.7 }); walls.push({ x: x0 + nx * W, y: 0, z: z0 + i * W, ry: -Math.PI / 2, s: 1.7 }) }
    return { desks, chairs, screens, keys, mice, phones, glow, lamps, walls, windows }
  }, [])

  const glowRef = useRef<THREE.InstancedMesh>(null), phonesRef = useRef<THREE.InstancedMesh>(null)
  const panelRef = useRef<THREE.InstancedMesh>(null), poolRef = useRef<THREE.InstancedMesh>(null), spillRef = useRef<THREE.InstancedMesh>(null)
  const { glowTex, floorTex } = useMemo(() => {
    // soft radial falloff for the fake light pools
    const c = document.createElement('canvas'); c.width = c.height = 128
    const g = c.getContext('2d')!, grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.32)'); grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128)
    // carpet tiles: faint seams and speckle
    const f = document.createElement('canvas'); f.width = f.height = 256
    const x = f.getContext('2d')!, rnd = mulberry(5)
    x.fillStyle = '#101d4a'; x.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${rnd() > 0.5 ? '150,170,255' : '0,0,20'},${0.04 + rnd() * 0.07})`; x.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5) }
    x.strokeStyle = 'rgba(4,10,34,0.9)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256)
    const ft = new THREE.CanvasTexture(f); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(3000 / 4.4, 3000 / 4.4); ft.anisotropy = 8; ft.colorSpace = THREE.SRGBColorSpace
    return { glowTex: new THREE.CanvasTexture(c), floorTex: ft }
  }, [])
  useEffect(() => () => { glowTex.dispose(); floorTex.dispose() }, [glowTex, floorTex])
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    layout.glow.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, 0, 0); d.scale.set(0.33 * K, 0.2 * K, 1); d.updateMatrix(); glowRef.current!.setMatrixAt(i, d.matrix) })
    glowRef.current!.instanceMatrix.needsUpdate = true
    layout.phones.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, p.ry ?? 0, 0); d.scale.setScalar(0.012); d.updateMatrix(); phonesRef.current!.setMatrixAt(i, d.matrix) })
    phonesRef.current!.instanceMatrix.needsUpdate = true
    // recessed ceiling panels (seen from below only) and the warm pools they throw on the carpet
    layout.lamps.forEach((p, i) => {
      d.position.set(p.x, p.y, p.z); d.rotation.set(Math.PI / 2, 0, 0); d.scale.set(6.4, 2.2, 1); d.updateMatrix(); panelRef.current!.setMatrixAt(i, d.matrix)
      d.position.set(p.x, 0.04, p.z); d.rotation.set(-Math.PI / 2, 0, 0); d.scale.set(22, 17, 1); d.updateMatrix(); poolRef.current!.setMatrixAt(i, d.matrix)
    })
    panelRef.current!.instanceMatrix.needsUpdate = true; poolRef.current!.instanceMatrix.needsUpdate = true
    // cool spill from every monitor onto the desk and the floor in front of it
    layout.glow.forEach((p, i) => { d.position.set(p.x, 0.06, p.z + 3.2); d.rotation.set(-Math.PI / 2, 0, 0); d.scale.set(6, 6.8, 1); d.updateMatrix(); spillRef.current!.setMatrixAt(i, d.matrix) })
    spillRef.current!.instanceMatrix.needsUpdate = true
  }, [layout])

  useFrame(({ clock }) => {
    const p = progress.current, g = group.current
    if (!g) return
    const sink = smooth(0.27, 0.38, p)
    g.visible = sink < 0.999
    g.scale.y = 1 - sink * 0.985           // the room flattens into the floor as the tiles rise out of it
    if (phone.current && ringLight.current) {
      const t = clock.elapsedTime
      const burst = ringing && t % 2.6 < 1.1 ? 1 : 0   // ring, pause, ring
      phone.current.rotation.z = burst * Math.sin(t * 62) * 0.05
      phone.current.position.y = 0.38 * K + burst * Math.abs(Math.sin(t * 31)) * 0.05
      ringLight.current.intensity = 20 + burst * (26 + 20 * Math.sin(t * 31))
    }
  })

  return (
    <group ref={group}>
      <Kit name="desk" places={layout.desks} />
      <Kit name="chairDesk" places={layout.chairs} />
      <Kit name="computerScreen" places={layout.screens} />
      <Kit name="computerKeyboard" places={layout.keys} />
      <Kit name="computerMouse" places={layout.mice} />
      <Kit name="wall" places={layout.walls} />
      <Kit name="wallWindow" places={layout.windows} />
      <instancedMesh ref={glowRef} args={[undefined, undefined, layout.glow.length]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#7f9cff" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={phonesRef} args={[smallPhone.g, smallPhone.mat, layout.phones.length]} frustumCulled={false} />
      {/* the one phone that is ringing */}
      <group ref={phone} position={[HERO[0] + 0.2 * K, 0.38 * K, HERO[1] - 0.02 * K]} rotation={[0, 2.35, 0]} scale={0.022}
        onPointerDown={(e) => { e.stopPropagation(); onAnswer() }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
        <primitive object={phoneObj} />
      </group>
      <instancedMesh ref={panelRef} args={[undefined, undefined, layout.lamps.length]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#fff1cf" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={poolRef} args={[undefined, undefined, layout.lamps.length]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glowTex} color="#ffbe6e" transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={spillRef} args={[undefined, undefined, layout.glow.length]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glowTex} color="#4f74ff" transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, CEIL, 0]}>
        <planeGeometry args={[FIELD_COLS + 24, FIELD_ROWS + 40]} />
        <meshBasicMaterial color="#050b22" />
      </mesh>
      {[-52, -18, 18, 52].flatMap((x) => [-16, 14].map((z) => (
        <mesh key={`${x}${z}`} position={[x, CEIL / 2, z]}><boxGeometry args={[1.7, CEIL, 1.7]} /><meshStandardMaterial color="#1a2a66" roughness={0.8} /></mesh>
      )))}
      {[[-30, 4], [40, -4]].map(([x, z]) => <pointLight key={x} position={[x, 9.5, z]} color="#ffcf8a" intensity={230} distance={60} decay={1.8} />)}
      <pointLight ref={ringLight} position={[HERO[0] + 2.2, 0.38 * K + 2.6, HERO[1] + 2.2]} color="#ffb85a" intensity={20} distance={20} decay={1.5} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[3000, 3000]} />
        <meshStandardMaterial map={floorTex} roughness={0.62} metalness={0.25} />
      </mesh>
    </group>
  )
}

/* ---------- the call field ---------- */
const YES = new THREE.Color('#f5c518'), NO = new THREE.Color('#4a67c4'), MISS = new THREE.Color('#ff7a59'), OFF = new THREE.Color('#162a6b')
function Tiles({ progress, plan }: Pick<WorldProps, 'progress' | 'plan'>) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const wall = useRef<THREE.Mesh>(null)
  const cur = useRef({ appear: -1, sort: 0, cut: 0, called: N, random: 0, dim: 0 })
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const color = useMemo(() => new THREE.Color(), [])

  useFrame(() => {
    const m = mesh.current
    if (!m) return
    const p = progress.current, c = cur.current
    const tAppear = smooth(0.3, 0.4, p)
    let tSort = smooth(0.45, 0.57, p), tCut = smooth(0.61, 0.68, p), tCalled = 1942, tRandom = 0
    if (plan && p > 0.7) { tSort = plan.sorted ? 1 : 0; tCut = plan.called == null ? 0 : 1; tCalled = plan.called ?? c.called; tRandom = plan.random ? 1 : 0 }
    const before = c.appear + c.sort * 3 + c.cut * 7 + c.called * 1e-3 + c.random * 13 + c.dim * 17
    const chase = (k: 'appear' | 'sort' | 'cut' | 'random', t: number, sp: number) => { const d = t - c[k]; c[k] += Math.sign(d) * Math.min(Math.abs(d), sp) }
    chase('appear', tAppear, 0.05); chase('sort', tSort, 0.014); chase('cut', tCut, 0.035); chase('random', tRandom, 0.08); c.dim = smooth(0.9, 0.96, p)
    const dc = tCalled - c.called; c.called = Math.abs(dc) < 1 ? tCalled : c.called + dc * 0.14
    m.visible = c.appear > 0.001
    if (wall.current) {
      const show = c.cut * (1 - c.random) * (c.sort > 0.9 ? 1 : 0) * (1 - c.dim)
      wall.current.visible = show > 0.02
      wall.current.position.x = c.called / FIELD_ROWS - FIELD_COLS / 2
      ;(wall.current.material as THREE.MeshBasicMaterial).opacity = 0.5 * show
    }
    if (before === c.appear + c.sort * 3 + c.cut * 7 + c.called * 1e-3 + c.random * 13 + c.dim * 17 || !m.visible) return
    for (let r = 0; r < N; r++) {
      const s = shuffled[r]
      const k = ease(Math.min(1, Math.max(0, c.sort * 1.6 - jitter[r] * 0.6)))
      const sx = Math.floor(s / FIELD_ROWS), sz = s % FIELD_ROWS, rx = Math.floor(r / FIELD_ROWS), rz = r % FIELD_ROWS
      const made = c.random > 0.5 ? s < c.called : r < c.called
      const skip = Math.max(c.cut * (made ? 0 : 1), c.dim * 0.85)
      const grow = Math.min(1, Math.max(0, c.appear * 1.5 - jitter[r] * 0.5))
      const lift = Math.sin(k * Math.PI) * (2 + jitter[r] * 7)
      const h = (yes[r] ? 1.7 - skip * 0.9 : 0.38 - skip * 0.22) * grow + 0.001
      dummy.position.set(sx + (rx - sx) * k - FIELD_COLS / 2 + 0.5, h / 2 + lift, sz + (rz - sz) * k - FIELD_ROWS / 2 + 0.5)
      dummy.scale.set(1, h, 1); dummy.updateMatrix(); m.setMatrixAt(r, dummy.matrix)
      if (yes[r]) color.copy(YES).lerp(MISS, skip); else color.copy(NO).lerp(OFF, skip)
      m.setColorAt(r, color)
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, N]} frustumCulled={false} visible={false}>
        <boxGeometry args={[0.68, 1, 0.68]} />
        <meshStandardMaterial roughness={0.5} metalness={0.05} />
      </instancedMesh>
      <mesh ref={wall} visible={false} position={[0, 4, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[FIELD_ROWS + 4, 8]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.4} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  )
}

/* ---------- the catch: ROC AUC on a random split against the later 20% of calls ---------- */
const H = (auc: number) => (auc - 0.5) * 130      // pillar height; the floor is 0.500, a random ranking
const PX = 26                                    // pillars stand right of centre, clear of the copy
function Pillars({ progress }: { progress: MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null)
  const solids = useRef<(THREE.Mesh | null)[]>([])
  const { camera, size } = useThree()
  const v = useMemo(() => new THREE.Vector3(), [])
  const edges = useMemo(() => timeSplit.models.map((m) => new THREE.EdgesGeometry(new THREE.BoxGeometry(11, H(m.random), 11))), [])
  useEffect(() => () => edges.forEach((e) => e.dispose()), [edges])
  useFrame(() => {
    const p = progress.current, g = group.current
    if (!g) return
    const show = smooth(0.9, 0.94, p), fall = ease(smooth(0.945, 0.985, p))
    g.visible = show > 0.01
    g.scale.y = Math.max(0.001, show)
    // labels live in the page (see Home.tsx); project each pillar top to the screen
    const labels = document.querySelectorAll<HTMLElement>('.pillar-label')
    timeSplit.models.forEach((m, i) => {
      const val = m.random + (m.later - m.random) * fall, mesh = solids.current[i]
      if (mesh) { mesh.scale.y = H(val); mesh.position.y = H(val) / 2 }
      const l = labels[i]; if (!l) return
      l.style.opacity = String(show)
      if (show < 0.01) return
      v.set(PX + (i - 1) * 30, H(m.random) * show + 3, 4).project(camera)
      l.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px) translate(-50%, -100%)`
      const n = l.querySelector('strong'); if (n) n.textContent = val.toFixed(3)
    })
  })
  return (
    <group ref={group} visible={false} position={[PX, 0, 4]}>
      {timeSplit.models.map((m, i) => (
        <group key={m.name} position={[(i - 1) * 30, 0, 0]}>
          <lineSegments geometry={edges[i]} position={[0, H(m.random) / 2, 0]}><lineBasicMaterial color="#9db4ee" transparent opacity={0.8} /></lineSegments>
          <mesh ref={(n) => { solids.current[i] = n }} position={[0, 0.5, 0]}><boxGeometry args={[10.4, 1, 10.4]} /><meshStandardMaterial color={i === 0 ? '#ff7a59' : '#f5c518'} roughness={0.45} emissive={i === 0 ? '#ff7a59' : '#f5c518'} emissiveIntensity={0.3} /></mesh>
        </group>
      ))}
    </group>
  )
}

/* ---------- camera path ---------- */
type Key = { p: number; pos: [number, number, number]; look: [number, number, number] }
const [hx, hz] = HERO
const KEYS: Key[] = [
  { p: 0.0, pos: [hx + 3.4, 3.5, hz + 5.6], look: [hx - 3.4, 2.4, hz - 5] },
  { p: 0.1, pos: [hx + 4.0, 3.8, hz + 6.4], look: [hx - 3.6, 2.4, hz - 5.5] },
  { p: 0.24, pos: [hx + 14, 9.4, hz + 13], look: [-8, 1.5, -12] },
  { p: 0.4, pos: [0, 112, 52], look: [0, 0, -13] },
  { p: 0.57, pos: [0, 106, 58], look: [0, 0, -13] },
  { p: 0.68, pos: [-14, 60, 64], look: [-20, 0, 0] },
  { p: 0.76, pos: [0, 110, 56], look: [0, 0, 14] },
  { p: 0.9, pos: [0, 112, 56], look: [0, 0, 14] },
  { p: 0.97, pos: [20, 42, 112], look: [6, 19, 0] },
  { p: 1.0, pos: [21, 41, 114], look: [6, 19, 0] },
]
function Rig({ progress }: { progress: MutableRefObject<number> }) {
  const { camera, pointer, size } = useThree()
  const pos = useMemo(() => new THREE.Vector3(), []), look = useMemo(() => new THREE.Vector3(), []), a = useMemo(() => new THREE.Vector3(), []), b = useMemo(() => new THREE.Vector3(), [])
  const lookCur = useRef(new THREE.Vector3(...KEYS[0].look))
  const first = useRef(true)
  useFrame(() => {
    const p = progress.current
    let i = 0
    while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++
    const k0 = KEYS[i], k1 = KEYS[i + 1]
    const t = smooth(k0.p, k1.p, p)
    pos.copy(a.set(...k0.pos)).lerp(b.set(...k1.pos), t)
    look.copy(a.set(...k0.look)).lerp(b.set(...k1.look), t)
    // overhead shots need more distance on narrow windows so the whole field stays in frame
    const overhead = smooth(0.26, 0.4, p), aspect = size.width / size.height
    pos.multiplyScalar(1 + overhead * (1 - smooth(0.9, 0.97, p)) * Math.max(0, 1.75 / aspect - 1))
    pos.x += pointer.x * (1.2 + overhead * 5); pos.y += pointer.y * (0.5 + overhead * 2)
    if (first.current) { camera.position.copy(pos); lookCur.current.copy(look); first.current = false }
    camera.position.lerp(pos, 0.12); lookCur.current.lerp(look, 0.12)
    camera.lookAt(lookCur.current)
  })
  return null
}

const ROOM_BG = new THREE.Color('#060d2a'), SKY_BG = new THREE.Color('#0a1a44')
function Lights({ progress }: { progress: MutableRefObject<number> }) {
  const amb = useRef<THREE.AmbientLight>(null), sun = useRef<THREE.DirectionalLight>(null), rim = useRef<THREE.DirectionalLight>(null)
  const { scene, gl } = useThree()
  useEffect(() => { scene.fog = new THREE.Fog('#060d2a', 14, 120); return () => { scene.fog = null } }, [scene])
  useFrame(() => {
    const up = smooth(0.26, 0.4, progress.current)
    if (amb.current) amb.current.intensity = 0.2 + up * 1.45
    if (sun.current) sun.current.intensity = 0.12 + up * 2.6
    if (rim.current) rim.current.intensity = 0.25 + up * 0.3
    const fog = scene.fog as THREE.Fog | null
    if (fog) { fog.near = 14 + up * 190; fog.far = 120 + up * 520; fog.color.lerpColors(ROOM_BG, SKY_BG, up) }
    gl.setClearColor(fog ? fog.color : ROOM_BG)
  })
  return (
    <>
      <ambientLight ref={amb} intensity={0.2} color="#7f97ff" />
      <directionalLight ref={sun} position={[-60, 90, 70]} intensity={0.12} color="#ffffff" />
      <directionalLight ref={rim} position={[70, 30, -50]} intensity={0.25} color="#5f7bd0" />
    </>
  )
}

export default function World({ progress, plan, ringing, onAnswer, active, onFail }: WorldProps) {
  return (
    <Canvas frameloop={active ? 'always' : 'never'} dpr={[1, 1.5]} camera={{ position: KEYS[0].pos, fov: 38, near: 0.5, far: 900 }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => { gl.setClearColor('#0a1a44'); gl.domElement.addEventListener('webglcontextlost', () => onFail()) }}>
      <Lights progress={progress} />
      <Suspense fallback={null}>
        <Room progress={progress} ringing={ringing} onAnswer={onAnswer} />
      </Suspense>
      <Tiles progress={progress} plan={plan} />
      <Pillars progress={progress} />
      <Rig progress={progress} />
      <EffectComposer multisampling={0}>
        <Bloom intensity={0.95} luminanceThreshold={0.7} luminanceSmoothing={0.2} mipmapBlur />
        <Vignette eskil={false} offset={0.2} darkness={0.82} />
        <Noise opacity={0.045} />
      </EffectComposer>
    </Canvas>
  )
}
for (const m of ['desk', 'chairDesk', 'computerScreen', 'computerKeyboard', 'computerMouse', 'wall', 'wallWindow']) useGLTF.preload(`/assets/models/office/${m}.glb`)
useGLTF.preload('/assets/models/hero-phone.glb')
