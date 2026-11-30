/**
 * Analyse d'un fichier STL (binaire ou ASCII) : volume, surface, encombrement.
 * Unités supposées : millimètres (convention des slicers).
 */
export interface MeshStats {
  triangles: number
  volumeCm3: number
  areaCm2: number
  sizeX: number
  sizeY: number
  sizeZ: number
}

function isBinary(buf: Buffer): boolean {
  if (buf.length < 84) return false
  const n = buf.readUInt32LE(80)
  // Un STL binaire fait 84 + 50·n octets (certains exportateurs ajoutent quelques octets)
  const expected = 84 + n * 50
  if (expected <= buf.length && buf.length - expected < 512) return true
  const head = buf.subarray(0, 256).toString('latin1').trimStart()
  return !head.startsWith('solid')
}

export function analyzeStl(buf: Buffer): MeshStats {
  let vol = 0
  let area = 0
  let tris = 0
  let minX = Infinity, minY = Infinity, minZ = Infinity
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity

  const bound = (x: number, y: number, z: number) => {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }

  const addTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
  ) => {
    tris++
    // Volume signé du tétraèdre (origine, a, b, c)
    vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6
    const ux = bx - ax, uy = by - ay, uz = bz - az
    const vx = cx - ax, vy = cy - ay, vz = cz - az
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    area += Math.sqrt(nx * nx + ny * ny + nz * nz) / 2
    bound(ax, ay, az)
    bound(bx, by, bz)
    bound(cx, cy, cz)
  }

  if (isBinary(buf)) {
    const n = buf.readUInt32LE(80)
    const count = Math.min(n, Math.floor((buf.length - 84) / 50))
    for (let i = 0; i < count; i++) {
      const o = 84 + i * 50 + 12
      addTri(
        buf.readFloatLE(o), buf.readFloatLE(o + 4), buf.readFloatLE(o + 8),
        buf.readFloatLE(o + 12), buf.readFloatLE(o + 16), buf.readFloatLE(o + 20),
        buf.readFloatLE(o + 24), buf.readFloatLE(o + 28), buf.readFloatLE(o + 32),
      )
    }
  } else {
    const text = buf.toString('latin1')
    const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g
    const v: number[] = []
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) {
      v.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]))
      if (v.length === 9) {
        addTri(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8])
        v.length = 0
      }
    }
  }

  if (tris === 0 || !Number.isFinite(vol)) throw new Error('Fichier STL vide ou illisible')

  return {
    triangles: tris,
    volumeCm3: Math.abs(vol) / 1000,
    areaCm2: area / 100,
    sizeX: maxX - minX,
    sizeY: maxY - minY,
    sizeZ: maxZ - minZ,
  }
}
