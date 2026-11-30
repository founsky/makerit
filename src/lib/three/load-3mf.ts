/**
 * Lecture des fichiers 3MF pour la visionneuse (navigateur uniquement).
 *
 * - 3MF « simples » (un seul .model, éventuellement des matériaux / couleurs) : ThreeMFLoader de three.js.
 * - 3MF de slicer (Bambu Studio, OrcaSlicer, ElegooSlicer) : extension Production, le 3D/3dmodel.model
 *   référence des composants dans 3D/Objects/*.model via `p:path`. ThreeMFLoader r176 ignore `p:path` et
 *   fusionne les objets de tous les fichiers dans une seule table d'identifiants : il tombe juste par chance
 *   quand les id sont uniques, se trompe sinon, ignore l'unité et ne connaît pas les couleurs de filament
 *   (Metadata/*.config) ni la peinture multicolore. On utilise donc ici un lecteur léger dédié.
 *
 * Le résultat est exprimé en millimètres, dans le repère du fichier (Z vers le haut) : la visionneuse fait
 * elle-même la conversion Y-up et la pose sur le plateau.
 */
import * as THREE from 'three'
import { unzipSync } from 'three/examples/jsm/libs/fflate.module.js'
import { ThreeMFLoader } from 'three/examples/jsm/loaders/3MFLoader.js'

/** Aspect d'un groupe de triangles tel que décrit par le fichier. `color` null : aucune couleur embarquée. */
export interface ThreeMFSlot {
  color: string | null
  vertexColors?: boolean
  map?: THREE.Texture | null
}

export interface ThreeMFPart {
  /** Géométrie non indexée (normales plates, comme un STL) ; groupe i ↔ slots[i] */
  geometry: THREE.BufferGeometry
  /** Transformation complète (build item × composants × unité), en mm, Z vers le haut */
  matrix: THREE.Matrix4
  slots: ThreeMFSlot[]
}

export interface ThreeMFResult {
  parts: ThreeMFPart[]
  /** Toutes les géométries créées (partagées entre instances) : à libérer par l'appelant */
  geometries: THREE.BufferGeometry[]
  /** Textures créées : à libérer par l'appelant */
  textures: THREE.Texture[]
  /** Couleurs distinctes embarquées dans le fichier (#rrggbb) */
  fileColors: string[]
  parser: 'three' | 'makerit'
}

const UNIT_MM: Record<string, number> = {
  micron: 0.001,
  millimeter: 1,
  centimeter: 10,
  inch: 25.4,
  foot: 304.8,
  meter: 1000,
}

const decoder = new TextDecoder()

/** Valeur d'un attribut XML dans le corps d'une balise (rapide : indexOf plutôt qu'une regex par attribut). */
function attr(body: string, name: string): string | null {
  const needle = `${name}="`
  let i = body.indexOf(needle)
  while (i !== -1) {
    const prev = i === 0 ? ' ' : body[i - 1]
    if (prev === ' ' || prev === '\n' || prev === '\t' || prev === '\r') {
      const start = i + needle.length
      const end = body.indexOf('"', start)
      return end === -1 ? null : body.slice(start, end)
    }
    i = body.indexOf(needle, i + 1)
  }
  return null
}

/** Attribut d'espace de noms quel que soit le préfixe choisi (p:path, prod:path…). */
function nsAttr(body: string, local: string): string | null {
  const m = body.match(new RegExp(`(?:^|\\s)[\\w.-]+:${local}="([^"]*)"`))
  return m ? m[1] : null
}

/** Transformation 3MF « m00 m01 m02 m10 … m32 » → Matrix4 (même convention que ThreeMFLoader). */
function parseTransform(s: string | null): THREE.Matrix4 {
  const m = new THREE.Matrix4()
  if (!s) return m
  const t = s.trim().split(/\s+/).map(Number)
  if (t.length < 12 || t.some((v) => !Number.isFinite(v))) return m
  m.set(t[0], t[3], t[6], t[9], t[1], t[4], t[7], t[10], t[2], t[5], t[8], t[11], 0, 0, 0, 1)
  return m
}

function normColor(c: string | null): string | null {
  if (!c) return null
  const m = c.trim().match(/^#?([0-9a-f]{6})/i)
  return m ? `#${m[1].toLowerCase()}` : null
}

/**
 * Peinture multicolore (paint_color Bambu, mmu_segmentation Prusa/Orca) : arbre de subdivision du triangle
 * codé en hexadécimal, lu à partir du dernier caractère. On garde l'état dominant (pondéré par la surface
 * approximative de chaque sous-triangle) : 0 = non peint, n = filament n.
 */
function dominantPaint(code: string): number {
  const nib: number[] = []
  for (let i = code.length - 1; i >= 0; i--) {
    const v = parseInt(code[i], 16)
    if (Number.isNaN(v)) return 0
    nib.push(v)
  }
  let p = 0
  const w = new Map<number, number>()
  const walk = (weight: number, depth: number) => {
    if (p >= nib.length || depth > 32) return
    const c = nib[p++]
    const split = c & 3
    if (split === 0) {
      let s = c >> 2
      if (s === 3) s = 3 + (nib[p++] ?? 0)
      w.set(s, (w.get(s) ?? 0) + weight)
    } else {
      const n = split + 1
      for (let k = 0; k < n; k++) walk(weight / n, depth + 1)
    }
  }
  walk(1, 0)
  let best = 0
  let bw = -1
  for (const [s, v] of w) if (v > bw) [best, bw] = [s, v]
  return best
}

// ---------------------------------------------------------------------------------------------------------
// Lecteur léger (extension Production)
// ---------------------------------------------------------------------------------------------------------

interface MeshData {
  positions: Float32Array
  /** Clé locale de chaque groupe : 'base' (couleur de la pièce), 'f<n>' (filament n), 'c#rrggbb' */
  keys: string[]
  counts: number[]
}

interface ObjData {
  mesh?: MeshData
  components?: { path: string | null; id: string; matrix: THREE.Matrix4 }[]
}

interface ModelFile {
  unit: string
  objects: Map<string, { body: string; head: string; parsed?: ObjData }>
  props: Map<string, string[]>
  build: { id: string; path: string | null; matrix: THREE.Matrix4 }[]
}

function parseModelText(text: string): ModelFile {
  const modelTag = text.match(/<model\b([^>]*)>/)
  const unit = (modelTag && attr(modelTag[1], 'unit')) || 'millimeter'

  // Matériaux de base et groupes de couleurs → table pid → couleurs
  const props = new Map<string, string[]>()
  for (const m of text.matchAll(/<basematerials\b([^>]*)>([\s\S]*?)<\/basematerials>/g)) {
    const id = attr(m[1], 'id')
    if (!id) continue
    props.set(id, [...m[2].matchAll(/<base\b([^>]*)>/g)].map((b) => normColor(attr(b[1], 'displaycolor')) ?? ''))
  }
  for (const m of text.matchAll(/<(?:[\w-]+:)?colorgroup\b([^>]*)>([\s\S]*?)<\/(?:[\w-]+:)?colorgroup>/g)) {
    const id = attr(m[1], 'id')
    if (!id) continue
    props.set(id, [...m[2].matchAll(/<(?:[\w-]+:)?color\b([^>]*)>/g)].map((b) => normColor(attr(b[1], 'color')) ?? ''))
  }

  const objects = new Map<string, { body: string; head: string }>()
  for (const m of text.matchAll(/<object\b([^>]*?)(?:\/>|>([\s\S]*?)<\/object>)/g)) {
    const id = attr(m[1], 'id')
    if (id) objects.set(id, { head: m[1], body: m[2] ?? '' })
  }

  const build: ModelFile['build'] = []
  const buildBlock = text.match(/<build\b[^>]*>([\s\S]*?)<\/build>/)
  if (buildBlock) {
    for (const m of buildBlock[1].matchAll(/<item\b([^>]*)>/g)) {
      const id = attr(m[1], 'objectid')
      if (id) build.push({ id, path: nsAttr(m[1], 'path'), matrix: parseTransform(attr(m[1], 'transform')) })
    }
  }
  return { unit, objects, props, build }
}

function parseMesh(head: string, body: string, props: Map<string, string[]>): MeshData {
  const vStart = body.indexOf('<vertices')
  const vEnd = body.indexOf('</vertices>')
  const tStart = body.indexOf('<triangles')
  const tEnd = body.indexOf('</triangles>')
  const vText = vStart >= 0 && vEnd > vStart ? body.slice(vStart, vEnd) : ''
  const tText = tStart >= 0 && tEnd > tStart ? body.slice(tStart, tEnd) : ''

  const verts: number[] = []
  for (const m of vText.matchAll(/<vertex\b([^>]*)>/g)) {
    verts.push(Number(attr(m[1], 'x')), Number(attr(m[1], 'y')), Number(attr(m[1], 'z')))
  }

  const objPid = attr(head, 'pid')
  const objIdx = attr(head, 'pindex')
  const colorOf = (pid: string | null, idx: string | null) => {
    if (pid == null) return null
    const list = props.get(pid)
    return (list && list[Number(idx ?? 0)]) || null
  }
  const objColor = colorOf(objPid, objIdx)

  const tri: number[] = []
  const triKey: number[] = []
  const keys: string[] = []
  const keyIndex = new Map<string, number>()
  const nVerts = verts.length / 3
  for (const m of tText.matchAll(/<triangle\b([^>]*)>/g)) {
    const b = m[1]
    const v1 = Number(attr(b, 'v1'))
    const v2 = Number(attr(b, 'v2'))
    const v3 = Number(attr(b, 'v3'))
    if (!(v1 < nVerts && v2 < nVerts && v3 < nVerts && v1 >= 0 && v2 >= 0 && v3 >= 0)) continue
    let key = 'base'
    const paint = attr(b, 'paint_color') ?? attr(b, 'slic3rpe:mmu_segmentation')
    const state = paint ? dominantPaint(paint) : 0
    if (state > 0) key = `f${state}`
    else {
      const p1 = attr(b, 'p1')
      const c = attr(b, 'pid') != null || p1 != null ? colorOf(attr(b, 'pid') ?? objPid, p1 ?? objIdx) : objColor
      if (c) key = `c${c}`
    }
    let k = keyIndex.get(key)
    if (k === undefined) {
      k = keys.length
      keys.push(key)
      keyIndex.set(key, k)
    }
    tri.push(v1, v2, v3)
    triKey.push(k)
  }

  // Géométrie non indexée, triangles regroupés par aspect
  const counts = new Array<number>(keys.length).fill(0)
  for (const k of triKey) counts[k]++
  const offsets: number[] = []
  let acc = 0
  for (const c of counts) {
    offsets.push(acc)
    acc += c
  }
  const positions = new Float32Array(acc * 9)
  const cursor = offsets.slice()
  for (let t = 0; t < triKey.length; t++) {
    let o = cursor[triKey[t]]++ * 9
    for (let j = 0; j < 3; j++) {
      const v = tri[t * 3 + j] * 3
      positions[o++] = verts[v]
      positions[o++] = verts[v + 1]
      positions[o++] = verts[v + 2]
    }
  }
  return { positions, keys, counts }
}

/** Couleurs de filament et extrudeur par objet / pièce (Bambu Studio, OrcaSlicer, ElegooSlicer). */
function readSlicerConfig(get: (p: string) => Uint8Array | undefined) {
  let filaments: string[] = []
  const objects = new Map<string, number>()
  const parts = new Map<string, number>()
  try {
    const proj = get('Metadata/project_settings.config')
    if (proj) {
      const json = JSON.parse(decoder.decode(proj)) as { filament_colour?: string[] }
      if (Array.isArray(json.filament_colour)) filaments = json.filament_colour.map((c) => normColor(c) ?? '')
    }
  } catch {
    /* config illisible : pas de couleurs de filament */
  }
  try {
    const ms = get('Metadata/model_settings.config')
    if (ms) {
      const xml = decoder.decode(ms)
      const extruderIn = (s: string) => {
        const m = s.match(/<metadata\s+key="extruder"\s+value="(\d+)"/)
        return m ? Number(m[1]) : null
      }
      for (const o of xml.matchAll(/<object\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/object>/g)) {
        const inner = o[2]
        for (const p of inner.matchAll(/<part\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/part>/g)) {
          const e = extruderIn(p[2])
          if (e) parts.set(`${o[1]}/${p[1]}`, e)
        }
        const e = extruderIn(inner.replace(/<part\b[\s\S]*?<\/part>/g, ''))
        if (e) objects.set(o[1], e)
      }
    }
  } catch {
    /* idem */
  }
  return { filaments, objects, parts }
}

function parseProduction(zip: Record<string, Uint8Array>, rootPath: string, scale: number): ThreeMFResult {
  const index = new Map<string, string>()
  for (const k of Object.keys(zip)) index.set(k.replace(/^\/+/, '').toLowerCase(), k)
  const get = (p: string) => {
    const clean = p.replace(/^\/+/, '')
    let k = index.get(clean.toLowerCase())
    if (!k) {
      try {
        k = index.get(decodeURIComponent(clean).toLowerCase())
      } catch {
        /* chemin mal encodé */
      }
    }
    return k ? zip[k] : undefined
  }

  const files = new Map<string, ModelFile | null>()
  const fileFor = (p: string) => {
    const key = p.replace(/^\/+/, '').toLowerCase()
    if (!files.has(key)) {
      const data = get(p)
      files.set(key, data ? parseModelText(decoder.decode(data)) : null)
    }
    return files.get(key)!
  }

  const cfg = readSlicerConfig(get)
  const geomCache = new Map<string, THREE.BufferGeometry>()
  const parts: ThreeMFPart[] = []
  const colors = new Set<string>()

  const resolveSlot = (key: string, extruder: number | null): ThreeMFSlot => {
    let color: string | null = null
    if (key.startsWith('c')) color = key.slice(1)
    else if (key.startsWith('f')) color = cfg.filaments[Number(key.slice(1)) - 1] || null
    else if (extruder != null) color = cfg.filaments[extruder - 1] || null
    if (color) colors.add(color)
    return { color }
  }

  const emit = (path: string, id: string, matrix: THREE.Matrix4, buildId: string, partId: string | null, depth: number) => {
    if (depth > 16) return
    const file = fileFor(path)
    const entry = file?.objects.get(id)
    if (!file || !entry) return
    if (!entry.parsed) {
      const body = entry.body
      const parsed: ObjData = {}
      if (body.includes('<mesh')) parsed.mesh = parseMesh(entry.head, body, file.props)
      const compBlock = body.match(/<components\b[^>]*>([\s\S]*?)<\/components>/)
      if (compBlock) {
        parsed.components = [...compBlock[1].matchAll(/<component\b([^>]*)>/g)]
          .map((c) => ({ path: nsAttr(c[1], 'path'), id: attr(c[1], 'objectid') ?? '', matrix: parseTransform(attr(c[1], 'transform')) }))
          .filter((c) => c.id)
      }
      entry.parsed = parsed
      entry.body = '' // libère le texte une fois lu
    }
    const obj = entry.parsed
    if (obj.mesh && obj.mesh.positions.length) {
      const gk = `${path.toLowerCase()}#${id}`
      let geometry = geomCache.get(gk)
      if (!geometry) {
        geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.BufferAttribute(obj.mesh.positions, 3))
        let start = 0
        obj.mesh.counts.forEach((c, i) => {
          geometry!.addGroup(start * 3, c * 3, i)
          start += c
        })
        geometry.computeVertexNormals()
        geomCache.set(gk, geometry)
      }
      const extruder =
        (partId != null ? cfg.parts.get(`${buildId}/${partId}`) : undefined) ??
        cfg.objects.get(buildId) ??
        (cfg.filaments.length ? 1 : null)
      parts.push({ geometry, matrix, slots: obj.mesh.keys.map((k) => resolveSlot(k, extruder)) })
    }
    for (const c of obj.components ?? []) {
      emit(c.path ?? path, c.id, matrix.clone().multiply(c.matrix), buildId, depth === 0 ? c.id : partId, depth + 1)
    }
  }

  const root = fileFor(rootPath)
  if (!root) throw new Error('3MF : modèle principal introuvable')
  const unitScale = new THREE.Matrix4().makeScale(scale, scale, scale)
  for (const item of root.build) {
    emit(item.path ?? rootPath, item.id, unitScale.clone().multiply(item.matrix), item.id, null, 0)
  }
  if (!parts.length) throw new Error('3MF : aucun maillage')
  return { parts, geometries: [...geomCache.values()], textures: [], fileColors: [...colors], parser: 'makerit' }
}

// ---------------------------------------------------------------------------------------------------------
// ThreeMFLoader (3MF simples)
// ---------------------------------------------------------------------------------------------------------

function parseWithThree(buffer: ArrayBuffer, scale: number): ThreeMFResult {
  const group = new ThreeMFLoader().parse(buffer)
  group.updateMatrixWorld(true)
  const unitScale = new THREE.Matrix4().makeScale(scale, scale, scale)
  const geomCache = new Map<THREE.BufferGeometry, THREE.BufferGeometry>()
  const origGeoms = new Set<THREE.BufferGeometry>()
  const origMats = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()
  const colors = new Set<string>()
  const parts: ThreeMFPart[] = []

  group.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    origGeoms.add(mesh.geometry)
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    let geometry = geomCache.get(mesh.geometry)
    if (!geometry) {
      geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
      geometry.deleteAttribute('normal')
      geometry.computeVertexNormals()
      if (!Array.isArray(mesh.material) || !geometry.groups.length) {
        geometry.clearGroups()
        geometry.addGroup(0, geometry.getAttribute('position').count, 0)
      }
      geomCache.set(mesh.geometry, geometry)
    }
    const slots = mats.map((mat): ThreeMFSlot => {
      origMats.add(mat)
      const m = mat as THREE.MeshStandardMaterial
      const map = m.map ?? null
      if (map) textures.add(map)
      const vertexColors = !!m.vertexColors && !!geometry!.getAttribute('color')
      const hex = m.color ? `#${m.color.getHexString()}` : null
      // Matériau par défaut de ThreeMFLoader : blanc, sans texture ni couleurs de sommets
      const colored = !!map || vertexColors || (hex != null && hex !== '#ffffff')
      if (!colored) return { color: null }
      if (hex && !map && !vertexColors) colors.add(hex)
      return { color: hex, vertexColors, map }
    })
    parts.push({ geometry, matrix: unitScale.clone().multiply(mesh.matrixWorld), slots })
  })
  origGeoms.forEach((g) => g.dispose())
  origMats.forEach((m) => m.dispose())
  if (!parts.length) throw new Error('3MF : aucun maillage')
  return { parts, geometries: [...geomCache.values()], textures: [...textures], fileColors: [...colors], parser: 'three' }
}

/** Lit un 3MF. Lève une erreur si le fichier est illisible. */
export function parse3MF(buffer: ArrayBuffer): ThreeMFResult {
  const zip = unzipSync(new Uint8Array(buffer))
  const keys = Object.keys(zip)

  // Modèle principal : relation de _rels/.rels, sinon premier 3D/*.model
  let rootPath: string | null = null
  const relsKey = keys.find((k) => /(^|\/)_rels\/\.rels$/i.test(k))
  if (relsKey) {
    const rels = decoder.decode(zip[relsKey])
    for (const m of rels.matchAll(/<Relationship\b([^>]*)>/gi)) {
      const target = attr(m[1], 'Target')
      if (target && /\.model$/i.test(target) && /3dmodel/i.test(attr(m[1], 'Type') ?? '')) {
        rootPath = target.replace(/^\/+/, '')
        break
      }
    }
  }
  if (!rootPath || !keys.some((k) => k.toLowerCase() === rootPath!.toLowerCase())) {
    rootPath = keys.find((k) => /^3D\/[^/]+\.model$/i.test(k)) ?? keys.find((k) => /\.model$/i.test(k)) ?? null
  }
  if (!rootPath) throw new Error('3MF : aucun fichier .model')

  const rootKey = keys.find((k) => k.toLowerCase() === rootPath!.toLowerCase())!
  const rootText = decoder.decode(zip[rootKey])
  const modelTag = rootText.match(/<model\b([^>]*)>/)
  const scale = UNIT_MM[(modelTag && attr(modelTag[1], 'unit')) || 'millimeter'] ?? 1
  const production = /<(?:component|item)\b[^>]*\s[\w.-]+:path="/.test(rootText)
  const slicer = keys.some((k) => /^Metadata\/(project|model)_settings\.config$/i.test(k))

  if (!production && !slicer) {
    try {
      return parseWithThree(buffer, scale)
    } catch (e) {
      console.warn('ThreeMFLoader a échoué, lecteur de repli :', e)
    }
  }
  return parseProduction(zip, rootKey, scale)
}
