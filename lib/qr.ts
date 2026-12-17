/**
 * Generador QR SVG puro en TypeScript (Byte mode, ECC Level M, versiones 1 a 6).
 * Sin dependencias externas; pensado para enlaces cortos de fichas de empresa (/e/[slug]).
 */

const CAPACITY_BYTE_M = [0, 14, 26, 42, 62, 84, 106]
const TOTAL_CODEWORDS = [0, 26, 44, 70, 100, 134, 172]
const EC_PER_BLOCK_M = [0, 10, 16, 26, 18, 24, 16]
const NUM_BLOCKS_M = [0, 1, 1, 1, 2, 2, 4]
const ALIGNMENT_CENTERS: number[][] = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]]

const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGenerator(degree: number): number[] {
  let poly = [1]
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0)
    const factor = GF_EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], factor)
    }
    poly = next
  }
  return poly
}

function rsEncode(data: number[], ecLen: number): number[] {
  const gen = rsGenerator(ecLen)
  const msg = [...data, ...new Array<number>(ecLen).fill(0)]
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i]
    if (coef === 0) continue
    for (let j = 0; j < gen.length; j++) {
      msg[i + j] ^= gfMul(gen[j], coef)
    }
  }
  return msg.slice(data.length)
}

function pickVersion(byteLen: number): number {
  for (let v = 1; v <= 6; v++) {
    if (byteLen <= CAPACITY_BYTE_M[v]) return v
  }
  return 6
}

function encodeData(text: string, version: number): number[] {
  const raw = Array.from(new TextEncoder().encode(text)).slice(0, CAPACITY_BYTE_M[version])
  const dataCodewords = TOTAL_CODEWORDS[version] - EC_PER_BLOCK_M[version] * NUM_BLOCKS_M[version]
  const bits: number[] = []
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1)
  }
  pushBits(0b0100, 4) // Byte mode
  pushBits(raw.length, 8) // Char count (versions 1-9)
  for (const b of raw) pushBits(b, 8)
  const maxBits = dataCodewords * 8
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0)
  while (bits.length % 8 !== 0) bits.push(0)
  const bytes: number[] = []
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]
    bytes.push(b)
  }
  const pads = [0xec, 0x11]
  let p = 0
  while (bytes.length < dataCodewords) {
    bytes.push(pads[p++ % 2])
  }

  const blocks = NUM_BLOCKS_M[version]
  const ecLen = EC_PER_BLOCK_M[version]
  const blockSize = Math.floor(dataCodewords / blocks)
  const extra = dataCodewords % blocks
  const dataBlocks: number[][] = []
  const ecBlocks: number[][] = []
  let offset = 0
  for (let b = 0; b < blocks; b++) {
    const len = blockSize + (b >= blocks - extra ? 1 : 0)
    const slice = bytes.slice(offset, offset + len)
    offset += len
    dataBlocks.push(slice)
    ecBlocks.push(rsEncode(slice, ecLen))
  }

  const interleaved: number[] = []
  const maxDataLen = blockSize + (extra > 0 ? 1 : 0)
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) interleaved.push(blk[i])
  }
  for (let i = 0; i < ecLen; i++) {
    for (const blk of ecBlocks) interleaved.push(blk[i])
  }
  return interleaved
}

function buildMatrix(version: number, codewords: number[]): { size: number; modules: boolean[][] } {
  const size = 17 + version * 4
  const modules: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  const reserved: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false))

  const set = (r: number, c: number, val: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = val
      reserved[r][c] = true
    }
  }

  const placeFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr
        const c = c0 + dc
        if (r < 0 || r >= size || c < 0 || c >= size) continue
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
        const isBlack =
          inOuter && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4))
        set(r, c, isBlack)
      }
    }
  }

  placeFinder(0, 0)
  placeFinder(0, size - 7)
  placeFinder(size - 7, 0)

  const centers = ALIGNMENT_CENTERS[version]
  for (const r of centers) {
    for (const c of centers) {
      if (reserved[r][c]) continue
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isBlack = Math.max(Math.abs(dr), Math.abs(dc)) !== 1
          set(r + dr, c + dc, isBlack)
        }
      }
    }
  }

  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }

  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true
      reserved[i][8] = true
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true
    reserved[size - 1 - i][8] = true
  }
  set(size - 8, 8, true)

  const bitStream: number[] = []
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) bitStream.push((cw >> i) & 1)
  }

  let bitIdx = 0
  let up = true
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--
    for (let i = 0; i < size; i++) {
      const r = up ? size - 1 - i : i
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc
        if (reserved[r][c]) continue
        const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0
        // Mask 0: (r + c) % 2 === 0
        modules[r][c] = Boolean(bit ^ ((r + c) % 2 === 0 ? 1 : 0))
      }
    }
    up = !up
  }

  // Format info for ECC M (00) + Mask 0 (000) -> 00000 -> BCH(15,5) ^ 0x5412 = 0x5412 (Wait: M=00, mask 0 => 101010000010010 = 0x5412)
  const formatBits = 0x5412
  for (let i = 0; i < 15; i++) {
    const bit = Boolean((formatBits >> i) & 1)
    if (i < 6) modules[i][8] = bit
    else if (i < 8) modules[i + 1][8] = bit
    else modules[size - 15 + i][8] = bit

    if (i < 8) modules[8][size - 1 - i] = bit
    else if (i < 9) modules[8][15 - i] = bit
    else modules[8][15 - i - 1] = bit
  }

  return { size, modules }
}

export function generateQrSvg(text: string, opts?: { size?: number; margin?: number }): string {
  const version = pickVersion(new TextEncoder().encode(text).length)
  const codewords = encodeData(text, version)
  const { size, modules } = buildMatrix(version, codewords)
  const margin = opts?.margin ?? 2
  const viewSize = size + margin * 2
  const px = opts?.size ?? 168

  const parts: string[] = []
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        parts.push(`M${c + margin},${r + margin}h1v1h-1z`)
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="${px}" height="${px}" role="img" aria-label="Código QR de la ficha de empresa" shape-rendering="crispEdges"><rect width="${viewSize}" height="${viewSize}" fill="#ffffff"/><path d="${parts.join("")}" fill="#121210"/></svg>`
}
