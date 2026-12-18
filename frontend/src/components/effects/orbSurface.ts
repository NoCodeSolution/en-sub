export interface Point {
  x: number
  y: number
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

export function pathFromPoints(points: readonly Point[]): string {
  const count = points.length
  if (count === 0) {
    return ''
  }
  const first = points[0]
  if (!first) {
    return ''
  }
  let d = `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count]
    const p1 = points[i]
    const p2 = points[(i + 1) % count]
    const p3 = points[(i + 2) % count]
    if (!p0 || !p1 || !p2 || !p3) {
      continue
    }
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
  }
  return `${d} Z`
}

export function makeSurface(
  rx: number,
  ry: number,
  dirX: number,
  dirY: number,
  pressure: number,
  phase: number,
  scale = 1,
): string {
  const cx = 130
  const cy = 130
  const dir = Math.atan2(dirY, dirX)
  const points: Point[] = []
  const count = 64

  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2
    const delta = Math.atan2(Math.sin(a - dir), Math.cos(a - dir))
    const facing = Math.max(0, Math.cos(delta))
    const leading = Math.pow(facing, 2.25)
    const trailing = Math.pow(Math.max(0, -Math.cos(delta)), 2.05)
    const side = Math.pow(Math.abs(Math.sin(delta)), 4.5)
    const idleWave =
      0.82 * Math.sin(a * 3 + phase) +
      0.48 * Math.cos(a * 5 - phase * 0.72) +
      0.22 * Math.sin(a * 7 + phase * 0.42) +
      0.26 * Math.sin(a * 2 - phase * 0.38)
    const liquidPull = pressure * 2 * (14.5 * leading - 4.4 * trailing + 1.05 * side * Math.sin(phase + delta * 1.7))
    const r = 1 + ((idleWave + liquidPull) * scale) / 113
    points.push({ x: cx + Math.cos(a) * rx * r, y: cy + Math.sin(a) * ry * r })
  }

  return pathFromPoints(points)
}
