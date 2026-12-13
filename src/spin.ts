/**
 * One frame of a bitmap pushed `depth` cells deep and turned about its upright axis.
 * Looks along each row from the front and keeps the first cell it meets.
 * out[y * ow + x]: 0 nothing, 1 face (front or back), 2 side.
 */
export function spinFrame(mask: Uint8Array, w: number, h: number, angle: number, depth: number, out: Uint8Array, ow: number) {
  const c = Math.cos(angle), s = Math.sin(angle), half = depth / 2
  const reach = Math.ceil(w / 2 + half)
  for (let y = 0; y < h; y++) for (let px = 0; px < ow; px++) {
    const sx = px - ow / 2 + 0.5
    let hit = 0
    for (let t = -reach; t <= reach && !hit; t += 0.5) {
      const z = -sx * s + t * c
      if (z < -half || z > half) continue
      const x = Math.floor(sx * c + t * s + w / 2)
      if (x < 0 || x >= w || !mask[y * w + x]) continue
      hit = half - Math.abs(z) < 0.5 && (z < 0) === (c > 0) ? 1 : 2
    }
    out[y * ow + px] = hit
  }
}
