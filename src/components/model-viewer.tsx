'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { filamentLook } from '@/lib/shop/colors'
import { parse3MF, type ThreeMFSlot } from '@/lib/three/load-3mf'
import { modelFormatOf, type ModelFormat } from '@/lib/model-format'

export type { ModelFormat }

/** Informations transmises une fois le modèle chargé */
export interface ModelInfo {
  format: ModelFormat
  /** Couleurs embarquées dans le fichier (#rrggbb) : matériaux 3MF, filaments du slicer, peinture multicolore */
  fileColors: string[]
  /** Dimensions X × Y × Z en mm (Z vers le haut, comme dans le slicer) */
  size: [number, number, number]
}

export interface ModelViewerProps {
  filePath: string
  /** Format du fichier ; déduit de l'extension de `filePath` si absent (obligatoire pour une URL `blob:`) */
  format?: ModelFormat
  /**
   * 3MF : garde les couleurs du fichier même si `color` est fournie (pièce multicolore AMS / CANVAS).
   * Sans `color`, les couleurs du fichier sont de toute façon utilisées quand il en a.
   */
  keepFileColors?: boolean
  /** Appelé après chargement (format, couleurs du fichier, dimensions) */
  onLoad?: (info: ModelInfo) => void
  /** Classe de hauteur de la visionneuse (par défaut h-80) */
  heightClass?: string
  /** Nom de couleur (« Noir », « Bleu marine »…) ou hex ; teinte par défaut si inconnu */
  color?: string | null
  /** Plateau d'impression en mm [X, Y] — Centauri Carbon 2 : 256 × 256 */
  plate?: [number, number] | null
  autoRotate?: boolean
  /** Lignes de couche visibles au démarrage */
  layerLines?: boolean
  /** Hauteur de couche simulée (mm) */
  layerHeight?: number
}

type View = 'iso' | 'front' | 'top'

const VIEW_DIRS: Record<View, THREE.Vector3> = {
  iso: new THREE.Vector3(1, 0.8, 1.25).normalize(),
  front: new THREE.Vector3(0, 0.06, 1).normalize(),
  top: new THREE.Vector3(0, 1, 0.0015).normalize(),
}

interface Api {
  setView: (v: View, animate?: boolean) => void
  applyLook: (color: string | null | undefined, useFileColors: boolean) => void
  setLayers: (on: boolean) => void
}

/** Couleurs du fichier affichées ? Oui si forcé, ou si aucune couleur n'est imposée. */
const wantsFileColors = (color: string | null | undefined, keep: boolean) => keep || !color

/** Grille du plateau : un trait tous les 10 mm, plus marqué tous les 50 mm. */
function plateGrid(w: number, d: number) {
  const minor: number[] = []
  const major: number[] = []
  const hx = w / 2
  const hz = d / 2
  for (let x = 0; x <= hx; x += 10) {
    for (const s of x === 0 ? [1] : [1, -1]) {
      const arr = x % 50 === 0 ? major : minor
      arr.push(s * x, 0, -hz, s * x, 0, hz)
    }
  }
  for (let z = 0; z <= hz; z += 10) {
    for (const s of z === 0 ? [1] : [1, -1]) {
      const arr = z % 50 === 0 ? major : minor
      arr.push(-hx, 0, s * z, hx, 0, s * z)
    }
  }
  const g = new THREE.Group()
  const mk = (pts: number[], color: number, opacity: number) => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }))
  }
  g.add(mk(minor, 0x9aa3af, 0.35), mk(major, 0x7b8594, 0.6))
  // Contour du plateau
  const edge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)),
    new THREE.LineBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0.55 }),
  )
  g.add(edge)
  g.position.y = 0.03
  return g
}

export default function ModelViewer({
  filePath,
  format,
  keepFileColors = false,
  onLoad,
  heightClass = 'h-80',
  color,
  plate = [256, 256],
  autoRotate = true,
  layerLines = false,
  layerHeight = 0.2,
}: ModelViewerProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasHostRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<Api | null>(null)
  const colorRef = useRef(color)
  colorRef.current = color
  const keepRef = useRef(keepFileColors)
  keepRef.current = keepFileColors
  const onLoadRef = useRef(onLoad)
  onLoadRef.current = onLoad
  const fmt: ModelFormat = format ?? modelFormatOf(filePath) ?? 'stl'
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [progress, setProgress] = useState(0)
  const [dims, setDims] = useState<[number, number, number] | null>(null)
  const [layers, setLayers] = useState(layerLines)
  const layersRef = useRef(layers)
  layersRef.current = layers
  const [full, setFull] = useState<'off' | 'native' | 'css'>('off')
  const plateW = plate?.[0] ?? 0
  const plateD = plate?.[1] ?? 0

  useEffect(() => {
    const host = canvasHostRef.current
    if (!host) return
    setStatus('loading')
    setProgress(0)
    setDims(null)

    let needsRender = true
    let tween: { t0: number; dur: number; fromP: THREE.Vector3; toP: THREE.Vector3; fromT: THREE.Vector3; toT: THREE.Vector3 } | null = null

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 5000)
    camera.position.set(0, 90, 190)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.toneMappingExposure = 0.95
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.touchAction = 'none'
    host.appendChild(renderer.domElement)

    // Éclairage studio : environnement « pièce » pré-filtré + lumière principale portant l'ombre
    const pmrem = new THREE.PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const envTex = pmrem.fromScene(room, 0.04).texture
    room.dispose?.()
    scene.environment = envTex
    scene.environmentIntensity = 0.7

    const key = new THREE.DirectionalLight(0xffffff, 1.7)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.bias = -0.0004
    key.shadow.normalBias = 0.6
    key.shadow.radius = 4
    scene.add(key, key.target)
    const fill = new THREE.HemisphereLight(0xffffff, 0xb8c0cc, 0.35)
    scene.add(fill)

    // Plateau à l'échelle + sol qui reçoit l'ombre au-delà
    const disposables: { dispose: () => void }[] = [envTex, pmrem]
    if (plateW > 0 && plateD > 0) {
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(plateW, 2, plateD),
        new THREE.MeshStandardMaterial({ color: 0xe4e7ec, roughness: 0.85, metalness: 0 }),
      )
      bed.position.y = -1
      bed.receiveShadow = true
      scene.add(bed)
      const grid = plateGrid(plateW, plateD)
      scene.add(grid)
      disposables.push(bed.geometry, bed.material as THREE.Material)
      grid.traverse((o) => {
        if (o instanceof THREE.LineSegments) disposables.push(o.geometry, o.material as THREE.Material)
      })
    }
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2),
      new THREE.ShadowMaterial({ opacity: 0.16 }),
    )
    ground.position.y = plateW > 0 ? -2.01 : 0
    ground.receiveShadow = true
    scene.add(ground)
    disposables.push(ground.geometry, ground.material as THREE.Material)

    // Matériau plastique : légère réflexion, lignes de couche en option (shader)
    const layerUniforms = { uLayerOn: { value: layersRef.current ? 1 : 0 }, uLayerH: { value: layerHeight } }
    const onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, layerUniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vLayerY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLayerY = (modelMatrix * vec4(transformed, 1.0)).y;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vLayerY;\nuniform float uLayerOn;\nuniform float uLayerH;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          if (uLayerOn > 0.5) {
            float h = vLayerY / uLayerH;
            float fw = fwidth(h);
            float ridge = abs(fract(h) - 0.5) * 2.0;
            float fade = 1.0 - clamp(fw * 1.2, 0.0, 1.0);
            diffuseColor.rgb *= 1.0 - 0.14 * smoothstep(0.55, 1.0, ridge) * fade;
          }`,
        )
    }
    // Même shader (lignes de couche) pour le matériau principal et ceux des couleurs d'un 3MF
    const makePlastic = (params: THREE.MeshPhysicalMaterialParameters = {}) => {
      const m = new THREE.MeshPhysicalMaterial({
        color: 0x8b93a7,
        roughness: 0.48,
        metalness: 0,
        clearcoat: 0.12,
        clearcoatRoughness: 0.55,
        side: THREE.DoubleSide,
        ...params,
      })
      m.onBeforeCompile = onBeforeCompile
      m.customProgramCacheKey = () => 'makerit-layers'
      disposables.push(m)
      return m
    }
    const material = makePlastic()

    // 3MF : maillages et aspects d'origine (un matériau par couleur du fichier)
    const fileMeshes: { mesh: THREE.Mesh; fileMaterials: THREE.Material[] | null }[] = []
    const fileMatCache = new Map<string, THREE.MeshPhysicalMaterial>()
    const fileMaterial = (slot: ThreeMFSlot): THREE.Material => {
      if (!slot.color && !slot.vertexColors && !slot.map) return material
      const key = `${slot.color}|${slot.vertexColors ? 1 : 0}|${slot.map?.uuid ?? ''}`
      let m = fileMatCache.get(key)
      if (!m) {
        const look = filamentLook(slot.map || slot.vertexColors ? '#ffffff' : slot.color)
        m = makePlastic({ color: look.hex, roughness: look.roughness, metalness: look.metalness, vertexColors: !!slot.vertexColors, map: slot.map ?? null })
        fileMatCache.set(key, m)
      }
      return m
    }

    const applyLook = (c: string | null | undefined, useFileColors: boolean) => {
      const look = filamentLook(c)
      material.color.set(look.hex)
      material.roughness = look.roughness
      material.metalness = look.metalness
      const transparent = look.opacity < 1
      if (material.transparent !== transparent) material.needsUpdate = true
      material.transparent = transparent
      material.opacity = look.opacity
      material.depthWrite = !transparent
      for (const { mesh, fileMaterials } of fileMeshes) mesh.material = useFileColors && fileMaterials ? fileMaterials : material
      needsRender = true
    }
    applyLook(colorRef.current, wantsFileColors(colorRef.current, keepRef.current))

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.rotateSpeed = 0.8
    controls.zoomSpeed = 0.9
    controls.screenSpacePanning = true
    controls.maxPolarAngle = Math.PI * 0.495
    controls.autoRotate = autoRotate
    controls.autoRotateSpeed = 1.4
    let currentView: View = 'iso'
    let userMoved = false
    controls.addEventListener('start', () => {
      userMoved = true
      controls.autoRotate = false
      tween = null
    })

    const frame = { center: new THREE.Vector3(0, 40, 0), radius: 60 }

    const fitDistance = () => {
      const vFov = THREE.MathUtils.degToRad(camera.fov)
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect)
      return (frame.radius / Math.sin(Math.min(vFov, hFov) / 2)) * 1.3
    }

    const setView = (v: View, animate = true) => {
      currentView = v
      userMoved = false
      const dist = fitDistance()
      const toP = frame.center.clone().addScaledVector(VIEW_DIRS[v], dist)
      camera.near = Math.max(0.05, dist / 200)
      camera.far = dist * 20 + Math.max(plateW, plateD) * 4
      camera.updateProjectionMatrix()
      controls.minDistance = frame.radius * 0.4
      controls.maxDistance = Math.max(dist * 4, Math.max(plateW, plateD) * 2.5)
      if (!animate) {
        camera.position.copy(toP)
        controls.target.copy(frame.center)
        controls.update()
        needsRender = true
        return
      }
      tween = {
        t0: performance.now(),
        dur: 480,
        fromP: camera.position.clone(),
        toP,
        fromT: controls.target.clone(),
        toT: frame.center.clone(),
      }
    }

    apiRef.current = {
      setView: (v, animate) => {
        if (v === 'iso' && animate !== false) controls.autoRotate = autoRotate
        else controls.autoRotate = false
        setView(v, animate)
      },
      applyLook,
      setLayers: (on) => {
        layerUniforms.uLayerOn.value = on ? 1 : 0
        needsRender = true
      },
    }

    // Chargement du modèle (STL ou 3MF)
    let model: THREE.Object3D | null = null
    let disposed = false
    const modelGeometries: THREE.BufferGeometry[] = []
    const modelTextures: THREE.Texture[] = []

    /** Ajoute la pièce (déjà en Y vers le haut et posée au centre du plateau), puis cadre la vue. */
    const showModel = (obj: THREE.Object3D, size: THREE.Vector3, radius: number, fileColors: string[]) => {
      model = obj
      scene.add(obj)
      setDims([size.x, size.z, size.y])
      onLoadRef.current?.({ format: fmt, fileColors, size: [size.x, size.z, size.y] })

      frame.center.set(0, size.y / 2, 0)
      frame.radius = Math.max(radius, 5)

      // Lumière principale et caméra d'ombre calées sur la pièce
        const r = Math.max(frame.radius, Math.max(plateW, plateD) / 2) * 1.3
        key.position.set(r * 0.6, r * 1.6, r * 0.9)
        key.target.position.set(0, 0, 0)
        const sc = key.shadow.camera
        sc.left = -r
        sc.right = r
        sc.top = r
        sc.bottom = -r
        sc.near = 1
        sc.far = r * 4
        sc.updateProjectionMatrix()

        setView('iso', false)
        setStatus('ready')
        needsRender = true
    }

    const onProgress = (e: ProgressEvent) => {
      if (e.lengthComputable && e.total > 0) setProgress(Math.round((e.loaded / e.total) * 100))
    }
    const onError = (error: unknown) => {
      console.error(`${fmt.toUpperCase()} load error:`, error)
      if (!disposed) setStatus('error')
    }

    if (fmt === '3mf') {
      const fileLoader = new THREE.FileLoader()
      fileLoader.setResponseType('arraybuffer')
      fileLoader.load(
        filePath,
        (data) => {
          if (disposed) return
          try {
            const res = parse3MF(data as ArrayBuffer)
            modelGeometries.push(...res.geometries)
            modelTextures.push(...res.textures)
            // Le 3MF est en Z vers le haut, en mm : même conversion que pour un STL, appliquée au groupe
            const inner = new THREE.Group()
            inner.rotation.x = -Math.PI / 2
            for (const part of res.parts) {
              const fileMaterials = part.slots.some((s) => s.color || s.vertexColors || s.map) ? part.slots.map(fileMaterial) : null
              const mesh = new THREE.Mesh(part.geometry, material)
              mesh.matrixAutoUpdate = false
              mesh.matrix.copy(part.matrix)
              mesh.castShadow = true
              mesh.receiveShadow = true
              inner.add(mesh)
              fileMeshes.push({ mesh, fileMaterials })
            }
            const outer = new THREE.Group()
            outer.add(inner)
            outer.updateMatrixWorld(true)
            // Boîte englobante de tout le groupe (au sommet près), puis pose au centre du plateau
            const box = new THREE.Box3().setFromObject(outer, true)
            if (box.isEmpty()) throw new Error('3MF vide')
            const c = new THREE.Vector3()
            box.getCenter(c)
            inner.position.set(-c.x, -box.min.y, -c.z)
            outer.updateMatrixWorld(true)
            const size = new THREE.Vector3()
            box.getSize(size)
            applyLook(colorRef.current, wantsFileColors(colorRef.current, keepRef.current))
            showModel(outer, size, size.length() / 2, res.fileColors)
          } catch (err) {
            onError(err)
          }
        },
        onProgress,
        onError,
      )
    } else {
      new STLLoader().load(
        filePath,
        (geometry) => {
          if (disposed) {
            geometry.dispose()
            return
          }
          // Les STL sont en Z vers le haut ; three.js est en Y vers le haut. On reste en millimètres.
          geometry.rotateX(-Math.PI / 2)
          if (!geometry.getAttribute('normal')) geometry.computeVertexNormals()
          geometry.computeBoundingBox()
          const box = geometry.boundingBox!
          const c = new THREE.Vector3()
          box.getCenter(c)
          // Posé au centre du plateau
          geometry.translate(-c.x, -box.min.y, -c.z)
          geometry.computeBoundingBox()
          geometry.computeBoundingSphere()
          const size = new THREE.Vector3()
          geometry.boundingBox!.getSize(size)
          modelGeometries.push(geometry)

          const mesh = new THREE.Mesh(geometry, material)
          mesh.castShadow = true
          mesh.receiveShadow = true
          showModel(mesh, size, geometry.boundingSphere!.radius, [])
        },
        onProgress,
        onError,
      )
    }

    // Taille : suit le conteneur (plein écran compris)
    const resize = () => {
      const w = host.clientWidth || 600
      const h = host.clientHeight || 320
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = '100%'
      // Recadre si le client n'a pas bougé la caméra (rotation auto comprise)
      if (model && !userMoved && !tween) setView(currentView, false)
      needsRender = true
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    // Rendu à la demande, en pause hors écran ou onglet masqué (batterie sur mobile)
    let visible = true
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) loop()
    })
    io.observe(host)

    let animId = 0
    let last = performance.now()
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
    function loop() {
      cancelAnimationFrame(animId)
      if (!visible || document.hidden || disposed) return
      animId = requestAnimationFrame(loop)
      const now = performance.now()
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      if (tween) {
        const t = Math.min((now - tween.t0) / tween.dur, 1)
        const k = ease(t)
        camera.position.lerpVectors(tween.fromP, tween.toP, k)
        controls.target.lerpVectors(tween.fromT, tween.toT, k)
        if (t >= 1) tween = null
        needsRender = true
      }
      if (controls.update(dt)) needsRender = true
      if (needsRender) {
        renderer.render(scene, camera)
        needsRender = false
      }
    }
    const onVis = () => {
      last = performance.now()
      loop()
    }
    document.addEventListener('visibilitychange', onVis)
    loop()

    return () => {
      disposed = true
      apiRef.current = null
      cancelAnimationFrame(animId)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      controls.dispose()
      // Géométries et textures du modèle (STL ou 3MF, partagées entre instances), puis matériaux
      modelGeometries.forEach((g) => g.dispose())
      modelTextures.forEach((t) => t.dispose())
      fileMeshes.length = 0
      fileMatCache.clear()
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement)
    }
  }, [filePath, fmt, plateW, plateD, autoRotate, layerHeight])

  useEffect(() => {
    apiRef.current?.applyLook(color, wantsFileColors(color, keepFileColors))
  }, [color, keepFileColors])

  useEffect(() => {
    apiRef.current?.setLayers(layers)
  }, [layers])

  // Plein écran : API native si possible (Android, desktop), sinon plein écran CSS (iPhone)
  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === wrapRef.current ? 'native' : (f) => (f === 'native' ? 'off' : f))
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFull((f) => (f === 'css' ? 'off' : f))
    document.addEventListener('fullscreenchange', onChange)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => {
    if (full !== 'css') return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [full])

  function toggleFull() {
    const el = wrapRef.current
    if (!el) return
    if (full === 'native') return void document.exitFullscreen?.()
    if (full === 'css') return setFull('off')
    if (el.requestFullscreen && document.fullscreenEnabled) {
      // Certains navigateurs intégrés ne répondent jamais : repli CSS au bout de 400 ms
      const fallback = window.setTimeout(() => !document.fullscreenElement && setFull('css'), 400)
      el.requestFullscreen().catch(() => {
        window.clearTimeout(fallback)
        setFull('css')
      })
    } else setFull('css')
  }

  const overPlate = dims && plate && (dims[0] > plate[0] || dims[1] > plate[1])
  const btn =
    'h-8 min-w-8 px-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-white hover:text-indigo-700 transition flex items-center justify-center'

  return (
    <div
      ref={wrapRef}
      className={`overflow-hidden select-none bg-gradient-to-b from-slate-50 via-white to-slate-100 ${
        full === 'css' ? 'fixed inset-0 z-[100] w-screen h-[100dvh]' : full === 'native' ? 'relative h-full w-full' : `relative w-full ${heightClass}`
      }`}
    >
      <div ref={canvasHostRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />

      {status !== 'ready' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none">
          {status === 'loading' ? (
            <>
              <div className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
              {progress > 0 && progress < 100 && <span className="text-xs text-slate-500">{progress} %</span>}
            </>
          ) : (
            <span className="text-sm text-slate-500">Aperçu 3D indisponible</span>
          )}
        </div>
      )}

      {status === 'ready' && (
        <>
          <div className="absolute top-2 right-2 flex flex-wrap justify-end gap-0.5 rounded-xl bg-white/80 backdrop-blur p-1 shadow-sm ring-1 ring-slate-200/70">
            <button type="button" className={btn} onClick={() => apiRef.current?.setView('front')} title="Vue de face">Face</button>
            <button type="button" className={btn} onClick={() => apiRef.current?.setView('top')} title="Vue de dessus">Dessus</button>
            <button type="button" className={btn} onClick={() => apiRef.current?.setView('iso', false)} title="Vue isométrique">Iso</button>
            <button
              type="button"
              className={`${btn} ${layers ? 'bg-indigo-50 text-indigo-700' : ''}`}
              onClick={() => setLayers((l) => !l)}
              aria-pressed={layers}
              title="Afficher les lignes de couche"
            >
              Couches
            </button>
            <button type="button" className={btn} onClick={() => apiRef.current?.setView('iso')} title="Réinitialiser la vue" aria-label="Réinitialiser la vue">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v6h6M20 20v-6h-6M5.6 15a7 7 0 0011.8 2.4M18.4 9A7 7 0 006.6 6.6" /></svg>
            </button>
            <button type="button" className={btn} onClick={toggleFull} title={full === 'off' ? 'Plein écran' : 'Quitter le plein écran'} aria-label="Plein écran">
              {full === 'off' ? (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg>
              )}
            </button>
          </div>
          <div className="absolute bottom-2 left-2 right-2 flex flex-wrap items-end justify-between gap-2 pointer-events-none text-[11px]">
            {dims && (
              <span className="rounded-full bg-white/85 px-2.5 py-1 text-slate-600 shadow-sm ring-1 ring-slate-200/70">
                {dims.map((d) => d.toFixed(0)).join(' × ')} mm
                {plate && <span className="text-slate-400"> · plateau {plate[0]} × {plate[1]}</span>}
                {overPlate && <span className="text-amber-700"> · dépasse le plateau</span>}
              </span>
            )}
            <span className="hidden xl:inline rounded-full bg-white/70 px-2.5 py-1 text-slate-400">
              Glisser : tourner · molette / pincer : zoom · clic droit : déplacer
            </span>
          </div>
        </>
      )}
    </div>
  )
}
