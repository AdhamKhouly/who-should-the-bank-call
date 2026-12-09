/* WebGL view of the toy decision tree. Loaded only when its station is near the viewport. */
import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Placed } from './treeLayout'

const YES = new THREE.Color('#f5c518'), NO = new THREE.Color('#5f7bd0'), SPLIT = new THREE.Color('#dfe6f7')

function Scene({ nodes, width, depth, pathIds, marker }: { nodes: Placed[]; width: number; depth: number; pathIds: Set<number>; marker: [number, number, number] | null }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const { invalidate, camera } = useThree()
  const cy = (-depth * 1.25) / 2

  useEffect(() => {
    const m = mesh.current
    if (!m) return
    const d = new THREE.Object3D(), c = new THREE.Color()
    nodes.forEach((p, i) => {
      const on = pathIds.has(p.node.id)
      const s = (p.leaf ? 0.42 : 0.3) * Math.max(0.55, 1 - p.node.depth * 0.045) * (on ? 1.5 : 1)
      d.position.set(p.x, p.y, p.z); d.scale.set(s, p.leaf ? s * 0.5 : s, s); d.rotation.set(0, p.leaf ? 0 : Math.PI / 4, 0); d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
      if (p.leaf) c.copy(NO).lerp(YES, p.node.yes / p.node.n); else c.copy(SPLIT)
      if (!on && pathIds.size) c.multiplyScalar(0.55)
      m.setColorAt(i, c)
    })
    m.count = nodes.length
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    invalidate()
  }, [nodes, pathIds, invalidate])

  useEffect(() => {
    const dist = Math.max(width * 1.15, depth * 2.05, 6) + 3
    camera.position.set(dist * 0.16, cy + dist * 0.1, dist)
    camera.lookAt(0, cy, 0); invalidate()
  }, [width, depth, cy, camera, invalidate])
  useEffect(() => { invalidate() }, [marker, invalidate])

  const [edges, hot] = useMemo(() => {
    const a: number[] = [], b: number[] = []
    for (const p of nodes) if (p.parent) (pathIds.has(p.node.id) && pathIds.has(p.parent.node.id) ? b : a).push(p.parent.x, p.parent.y, p.parent.z, p.x, p.y, p.z)
    const g = (v: number[]) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return geo }
    return [g(a), g(b)]
  }, [nodes, pathIds])
  useEffect(() => () => { edges.dispose(); hot.dispose() }, [edges, hot])

  return (
    <>
      <ambientLight intensity={1.7} />
      <directionalLight position={[6, 8, 10]} intensity={2.2} />
      <lineSegments geometry={edges}><lineBasicMaterial color="#4a67c4" transparent opacity={pathIds.size ? 0.45 : 0.9} /></lineSegments>
      <lineSegments geometry={hot}><lineBasicMaterial color="#f5c518" /></lineSegments>
      <instancedMesh ref={mesh} args={[undefined, undefined, 256]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>
      {marker && <mesh position={marker}><sphereGeometry args={[0.2, 20, 20]} /><meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.6} /></mesh>}
      <OrbitControls target={[0, cy, 0]} enableZoom={false} enablePan={false} minPolarAngle={Math.PI * 0.3} maxPolarAngle={Math.PI * 0.62} minAzimuthAngle={-0.9} maxAzimuthAngle={0.9} />
    </>
  )
}

export default function Tree3D(props: Parameters<typeof Scene>[0] & { onFail: () => void }) {
  const { onFail, ...rest } = props
  // Unmounting releases the context on purpose; only a loss while mounted is a failure.
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  return (
    <Canvas frameloop="demand" dpr={[1, 1.75]} camera={{ fov: 34, near: 0.1, far: 200, position: [3, 0, 14] }} gl={{ antialias: true, alpha: true }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', () => { if (alive.current) onFail() })} aria-hidden="true">
      <Scene {...rest} />
    </Canvas>
  )
}
