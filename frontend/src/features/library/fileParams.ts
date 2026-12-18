export function parseLibraryFileId(raw: string | null): number | null {
  if (!raw || !/^\d+$/.test(raw)) {
    return null
  }
  const value = Number(raw)
  if (!Number.isSafeInteger(value) || value <= 0) {
    return null
  }
  return value
}
