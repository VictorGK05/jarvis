import { useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Vec3 } from '../../design/geometry'

/**
 * Vizualizarea 3D (three.js). Se încarcă doar când e deschis un design (chunk separat).
 * Rotire cu degetul / mouse-ul, zoom cu ciupire / rotița, deplasare cu două degete / clic dreapta.
 */
export default function DesignViewer({ positions, size, color }: { positions: Float32Array; size: Vec3; color: string }) {
  const [auto, setAuto] = useState(true)
  const [resetKey, setResetKey] = useState(0)

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.computeVertexNormals()
    return g
  }, [positions])
  const edges = useMemo(() => new THREE.EdgesGeometry(geometry, 25), [geometry])
  useEffect(() => () => { geometry.dispose(); edges.dispose() }, [geometry, edges])

  const span = Math.max(size[0], size[1], size[2], 20)
  const plate = Math.ceil((Math.max(size[0], size[1]) * 1.6 + 20) / 10) * 10
  const target: [number, number, number] = [0, size[2] / 2, 0]
  const camera: [number, number, number] = [span * 1.3, span * 1.1 + size[2] * 0.3, span * 1.5]

  return (
    <div className="relative h-full w-full">
      <Canvas key={resetKey} dpr={[1, 2]} camera={{ position: camera, fov: 40, near: 1, far: span * 40 }}
        onPointerDown={() => setAuto(false)} gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <color attach="background" args={['#03080c']} />
        <ambientLight intensity={0.55} />
        <directionalLight position={[span, span * 2, span]} intensity={1.6} />
        <directionalLight position={[-span, span, -span]} intensity={0.5} color="#00e5ff" />
        {/* modelul e în coordonate Z-sus (ca slicerele); three.js are Y-sus */}
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <mesh geometry={geometry}>
            <meshStandardMaterial color={color} metalness={0.1} roughness={0.55} transparent opacity={0.92} />
          </mesh>
          <lineSegments geometry={edges}>
            <lineBasicMaterial color="#d8f6ff" transparent opacity={0.35} />
          </lineSegments>
        </group>
        <gridHelper args={[plate, plate / 10, '#0aa3b8', '#0e3a4a']} position={[0, -0.01, 0]} />
        <OrbitControls target={target} autoRotate={auto} autoRotateSpeed={1.2} enableDamping makeDefault maxDistance={span * 8} minDistance={span * 0.3} />
      </Canvas>
      <div className="pointer-events-none absolute left-3 top-2 font-hud text-xs tracking-widest text-cyan-dim">
        {size.map((x) => Math.round(x)).join(' × ')} mm
      </div>
      <div className="absolute right-2 bottom-2 flex gap-1">
        <button onClick={() => setAuto((x) => !x)} className="rounded border border-line bg-bg/70 px-2 py-1 text-[11px] text-muted">{auto ? 'Oprește rotirea' : 'Rotire'}</button>
        <button onClick={() => { setResetKey((k) => k + 1); setAuto(true) }} className="rounded border border-line bg-bg/70 px-2 py-1 text-[11px] text-muted">Centrează</button>
      </div>
    </div>
  )
}
