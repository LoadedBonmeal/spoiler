/** A logo cut into QR modules. Solid cells get thin joints and can blink out; thin strokes and small letters are never touched. */
export interface Cells { C: number; R: number; px: number; w: number; h: number; solid: Uint8Array; any: Uint8Array; eye: [number, number]; tint: string }

export const hash = (x: number, y: number, s: number) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/**
 * data: the logo drawn at cols * px by rows * px. solid: 1 for cells deep inside a shape. any: 1 for cells with some ink.
 * eye: the cell with the most solid cells around it, where the flight into the room ends; tint: its colour.
 */
export function cut(data: Uint8ClampedArray, C: number, R: number, px: number): Cells {
  const w = C * px, ink = new Float32Array(C * R), any = new Uint8Array(C * R), solid = new Uint8Array(C * R)
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
    let sum = 0
    for (let py = 0; py < px; py++) for (let qx = 0; qx < px; qx++) sum += data[(((y * px + py) * w + x * px + qx) * 4) + 3]
    ink[y * C + x] = sum / (px * px * 255)
    any[y * C + x] = ink[y * C + x] > 0.04 ? 1 : 0
  }
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= C || y >= R ? 0 : ink[y * C + x])
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++)
    if (at(x, y) > 0.95 && Math.min(at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)) > 0.55) solid[y * C + x] = 1
  // Distance to the nearest cell that is not solid, one ring at a time.
  let eye: [number, number] = [C >> 1, R >> 1], best = -1
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
    if (!solid[y * C + x]) continue
    let r = 1
    ring: for (; r < 9; r++) for (let d = -r; d <= r; d++)
      for (const [a, b] of [[x + d, y - r], [x + d, y + r], [x - r, y + d], [x + r, y + d]]) if (at(a, b) < 0.95) break ring
    const score = r - Math.hypot(x - C / 2, y - R / 2) / (C + R)
    if (score > best) { best = score; eye = [x, y] }
  }
  const i = (((eye[1] + 0.5) * px | 0) * w + ((eye[0] + 0.5) * px | 0)) * 4
  return { C, R, px, w, h: R * px, solid, any, eye, tint: `rgb(${data[i]} ${data[i + 1]} ${data[i + 2]})` }
}

/** Is this solid cell blinked out at this tick? Every cell has its own clock. */
export const out = (x: number, y: number, tick: number, share = 0.09) => hash(x, y, Math.floor(tick * 0.07 + hash(x, y, 99) * 1000)) < share
