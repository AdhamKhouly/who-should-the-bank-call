/* The WebGL stage of the data space: 8,236 points of light that fly between formations.
   Two draw calls over one geometry (cores + additive glow); the morph runs in the vertex shader.
   Rendering is on demand: frames are drawn only while something moves. Loaded lazily by Journey. */
import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import gsap from 'gsap'
import { build, jitter, N, type Area3, type Formation, type Spec, specKey } from './formations'

const INK = '#081640'
const VERT = /* glsl */ `
  attribute vec3 aFrom; attribute vec3 aTo; attribute vec3 cFrom; attribute vec3 cTo;
  attribute float sFrom; attribute float sTo; attribute float aDelay;
  uniform float uMix; uniform float uScale; uniform float uArc; uniform float uGlow;
  varying vec3 vCol; varying float vSize; varying float vFade; varying float vHot;
  void main() {
    // staggered flight: every point leaves and lands at its own moment
    float t = clamp(uMix * 1.5 - aDelay * 0.5, 0.0, 1.0);
    t = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
    vec3 p = mix(aFrom, aTo, t);
    float arc = sin(t * 3.14159) * uArc;
    p.z += arc * (5.0 + aDelay * 16.0);
    p.x += arc * (aDelay - 0.5) * 9.0;
    p.y += arc * (fract(aDelay * 7.0) - 0.5) * 7.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vCol = mix(cFrom, cTo, t);
    vHot = smoothstep(0.55, 0.9, vCol.r);                 // yellow and coral glow; blue does not
    vSize = mix(sFrom, sTo, t);
    float px = vSize * uScale / -mv.z;
    gl_PointSize = max(px * mix(1.0, 2.7, uGlow), 0.0);
    vFade = 1.0 - smoothstep(150.0, 330.0, -mv.z) * 0.9;   // depth fog
  }`
const FRAG = /* glsl */ `
  precision highp float;
  uniform float uGlow;
  varying vec3 vCol; varying float vSize; varying float vFade; varying float vHot;
  void main() {
    if (vSize < 0.02) discard;
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    if (uGlow > 0.5) {
      if (vHot < 0.02) discard;
      float g = pow(1.0 - r * 2.0, 2.2);
      gl_FragColor = vec4(vCol * g * 0.2 * vHot * vFade, 1.0);
    } else {
      float core = smoothstep(0.5, 0.34, r);
      vec3 c = vCol * (0.82 + 0.5 * (1.0 - smoothstep(0.0, 0.32, r)));
      gl_FragColor = vec4(mix(vec3(0.031, 0.086, 0.251), c, vFade), core * (0.35 + 0.65 * vFade));
    }
  }`

function Points({ spec, fast, onSettle }: { spec: Spec; fast: boolean; onSettle: (f: Formation) => void }) {
  const { invalidate, size, camera, gl } = useThree()
  const first = useMemo(() => build(spec), []) // eslint-disable-line react-hooks/exhaustive-deps
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const mk = (a: Float32Array, n: number) => new THREE.BufferAttribute(a, n)
    // entrance: the calls fly in from a loose cloud
    const cloud = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) { cloud[i * 3] = (jitter[i] - 0.5) * 220; cloud[i * 3 + 1] = (jitter[(i * 7) % N] - 0.5) * 120; cloud[i * 3 + 2] = -40 - jitter[(i * 13) % N] * 140 }
    g.setAttribute('position', mk(first.pos.slice(), 3))
    g.setAttribute('aFrom', mk(cloud, 3)); g.setAttribute('aTo', mk(first.pos.slice(), 3))
    g.setAttribute('cFrom', mk(first.col.slice(), 3)); g.setAttribute('cTo', mk(first.col.slice(), 3))
    g.setAttribute('sFrom', mk(first.size.slice(), 1)); g.setAttribute('sTo', mk(first.size.slice(), 1))
    g.setAttribute('aDelay', mk(jitter, 1))
    return g
  }, [first])
  const shared = useMemo(() => ({ uMix: { value: 0 }, uScale: { value: 1 }, uArc: { value: 1 } }), [])
  const core = useMemo(() => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: false, uniforms: { ...shared, uGlow: { value: 0 } } }), [shared])
  const glow = useMemo(() => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uGlow: { value: 1 } } }), [shared])
  const key = specKey(spec), last = useRef('')

  useEffect(() => () => { geo.dispose(); core.dispose(); glow.dispose(); gsap.killTweensOf(shared.uMix) }, [geo, core, glow, shared])
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    shared.uScale.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan((cam.fov * Math.PI) / 360))
    invalidate()
  }, [size, camera, gl, shared, invalidate])

  useEffect(() => {
    if (last.current === key) return
    const firstRun = last.current === ''
    last.current = key
    const f = firstRun ? first : build(spec)
    const A = (n: string) => geo.getAttribute(n) as THREE.BufferAttribute
    if (!firstRun) {
      // freeze the current in-flight state as the new starting point
      const m = shared.uMix.value
      const from = A('aFrom').array as Float32Array, to = A('aTo').array as Float32Array
      const cf = A('cFrom').array as Float32Array, ct = A('cTo').array as Float32Array
      const sf = A('sFrom').array as Float32Array, st = A('sTo').array as Float32Array
      for (let i = 0; i < N; i++) {
        let t = Math.min(1, Math.max(0, m * 1.5 - jitter[i] * 0.5)); t = t * t * t * (t * (t * 6 - 15) + 10)
        for (let k = 0; k < 3; k++) { const j = i * 3 + k; from[j] += (to[j] - from[j]) * t; cf[j] += (ct[j] - cf[j]) * t }
        sf[i] += (st[i] - sf[i]) * t
      }
      to.set(f.pos); ct.set(f.col); st.set(f.size)
      for (const n of ['aFrom', 'aTo', 'cFrom', 'cTo', 'sFrom', 'sTo']) A(n).needsUpdate = true
    }
    gsap.killTweensOf(shared.uMix)
    shared.uMix.value = 0
    shared.uArc.value = fast ? 0 : 1
    gsap.to(shared.uMix, { value: 1, duration: fast ? 0.45 : firstRun ? 2.6 : 2.4, ease: 'power1.inOut', onUpdate: invalidate })
    onSettle(f)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  return (<>
    <points geometry={geo} material={glow} frustumCulled={false} renderOrder={1} />
    <points geometry={geo} material={core} frustumCulled={false} renderOrder={2} />
  </>)
}

function Rig({ cam, shift, moving }: { cam: Formation['cam']; shift: number; moving: boolean }) {
  const { camera, size, invalidate } = useThree()
  const pos = useRef(new THREE.Vector3(...cam.pos)), look = useRef(new THREE.Vector3(...cam.look))
  const swoop = useRef({ v: 0 }), ptr = useRef({ x: 0, y: 0 }), ready = useRef(false)
  useEffect(() => {
    // cam.pos gives the viewing direction; the distance is whatever makes the formation fill the free area
    const c = camera as THREE.PerspectiveCamera, tan = Math.tan((c.fov * Math.PI) / 360), aspect = size.width / size.height
    const free = Math.max(0.3, 1 - 2 * shift - 0.02)
    const dir = new THREE.Vector3(cam.pos[0] - cam.look[0], cam.pos[1] - cam.look[1], cam.pos[2] - cam.look[2]).normalize()
    // an oblique view makes the near edge larger, so stand back in proportion to the yaw
    const d = Math.max(cam.fit[0] / (2 * tan * aspect * free), cam.fit[1] / (2 * tan * 0.8)) * (1 + 0.85 * Math.abs(dir.x))
    const to = { x: cam.look[0] + dir.x * d, y: cam.look[1] + dir.y * d, z: cam.look[2] + dir.z * d }
    if (!ready.current) { pos.current.set(to.x, to.y, to.z); look.current.set(...cam.look); camera.position.set(to.x * 0.4, to.y + 30, to.z + 70); ready.current = true }
    gsap.to(pos.current, { ...to, duration: 2.6, ease: 'power3.inOut', overwrite: true, onUpdate: invalidate })
    gsap.to(look.current, { x: cam.look[0], y: cam.look[1], z: cam.look[2], duration: 2.6, ease: 'power3.inOut', overwrite: true })
    // every step: pull back a little, then settle in
    if (moving) gsap.fromTo(swoop.current, { v: 0 }, { v: 1, duration: 2.6, ease: 'sine.inOut', overwrite: true })
  }, [cam, camera, size, shift]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const move = (e: PointerEvent) => { ptr.current = { x: e.clientX / window.innerWidth - 0.5, y: e.clientY / window.innerHeight - 0.5 }; invalidate() }
    window.addEventListener('pointermove', move, { passive: true })
    return () => { window.removeEventListener('pointermove', move); gsap.killTweensOf(pos.current); gsap.killTweensOf(look.current); gsap.killTweensOf(swoop.current) }
  }, [invalidate])
  useEffect(() => {
    // push the scene to the right of the copy column
    const c = camera as THREE.PerspectiveCamera
    c.setViewOffset(size.width, size.height, -size.width * shift, 0, size.width, size.height)
    invalidate()
    return () => c.clearViewOffset()
  }, [camera, size, shift, invalidate])
  const goal = useRef(new THREE.Vector3())
  useFrame(() => {
    const pull = Math.sin(swoop.current.v * Math.PI) * 0.16
    goal.current.copy(pos.current).sub(look.current).multiplyScalar(1 + pull).add(look.current)
    goal.current.x += ptr.current.x * 10; goal.current.y -= ptr.current.y * 7
    if (camera.position.distanceToSquared(goal.current) > 0.0004) { camera.position.lerp(goal.current, 0.085); invalidate() }
    camera.lookAt(look.current)
  })
  return null
}

function AreaMesh({ a }: { a: Area3 }) {
  const geo = useMemo(() => {
    const v: number[] = []
    for (let i = 0; i < a.top.length - 1; i++) {
      const [x0, y0] = a.top[i], [x1, y1] = a.top[i + 1]
      v.push(x0, a.base, a.z, x1, a.base, a.z, x1, y1, a.z, x0, a.base, a.z, x1, y1, a.z, x0, y0, a.z)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g
  }, [a])
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo}><meshBasicMaterial color={a.color} transparent opacity={a.opacity} side={THREE.DoubleSide} depthWrite={false} /></mesh>
}

function Ground({ y }: { y: number }) {
  const ref = useRef<THREE.GridHelper>(null)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    const g = ref.current
    if (!g) return
    const m = g.material as THREE.LineBasicMaterial; m.transparent = true; m.opacity = 0.34; m.depthWrite = false
    gsap.to(g.position, { y, duration: 2.2, ease: 'power2.inOut', onUpdate: invalidate })
  }, [y, invalidate])
  return <gridHelper ref={ref} args={[900, 150, '#2c4bb0', '#1b3384']} position={[0, -21, 0]} />
}

function Annotations({ f, k }: { f: Formation; k: string }) {
  return (
    <group key={k}>
      {f.areas.map((a, i) => <AreaMesh key={i} a={a} />)}
      {f.lines.map((l, i) => <Line key={i} points={l.pts} color={l.color} lineWidth={l.width ?? 1.4} dashed={l.dashed} dashSize={0.7} gapSize={0.5} transparent opacity={0.9} />)}
      {f.labels.map((l, i) => (
        <Html key={i} position={l.at} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className={`jr-label jr-label-${l.align ?? 'center'} ${l.tone ? `is-${l.tone}` : ''}`} style={{ animationDelay: `${1.5 + i * 0.06}s` }}>
            <b>{l.text}</b>{l.sub && <span>{l.sub}</span>}
          </div>
        </Html>
      ))}
    </group>
  )
}

export default function Stage({ spec, fast, shift, running, formation, onFormation, onFail }: {
  spec: Spec; fast: boolean; shift: number; running: boolean; formation: Formation | null; onFormation: (f: Formation) => void; onFail: () => void
}) {
  return (
    <Canvas frameloop={running ? 'demand' : 'never'} dpr={[1, 1.5]} camera={{ position: [0, 30, 190], fov: 34, near: 1, far: 900 }}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', () => onFail())} aria-hidden="true">
      <color attach="background" args={[INK]} />
      <fog attach="fog" args={[INK, 120, 420]} />
      <Ground y={formation?.floor ?? -21} />
      <Points spec={spec} fast={fast} onSettle={onFormation} />
      {formation && <Rig cam={formation.cam} shift={shift} moving={!fast} />}
      {formation && <Annotations f={formation} k={specKey(spec)} />}
      <EffectComposer multisampling={0}>
        <Bloom intensity={0.32} luminanceThreshold={0.66} luminanceSmoothing={0.25} mipmapBlur radius={0.7} levels={5} />
        <Vignette offset={0.28} darkness={0.62} />
      </EffectComposer>
    </Canvas>
  )
}
