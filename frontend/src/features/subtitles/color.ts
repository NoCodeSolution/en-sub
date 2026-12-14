const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value)
}

export function hexToRgba(hex: string, opacity: number): string {
  const safeHex = isHexColor(hex) ? hex : '#000000'
  const safeOpacity = Number.isFinite(opacity) ? Math.min(1, Math.max(0, opacity)) : 0.65
  const red = Number.parseInt(safeHex.slice(1, 3), 16)
  const green = Number.parseInt(safeHex.slice(3, 5), 16)
  const blue = Number.parseInt(safeHex.slice(5, 7), 16)
  return `rgba(${red}, ${green}, ${blue}, ${safeOpacity})`
}
