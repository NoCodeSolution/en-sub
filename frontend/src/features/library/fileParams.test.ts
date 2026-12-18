import { describe, expect, it } from 'vitest'
import { parseLibraryFileId } from './fileParams'

describe('parseLibraryFileId', () => {
  it('parses positive integer ids', () => {
    expect(parseLibraryFileId('7')).toBe(7)
    expect(parseLibraryFileId('12345')).toBe(12345)
  })

  it('rejects missing, zero, negative or non-numeric values', () => {
    expect(parseLibraryFileId(null)).toBeNull()
    expect(parseLibraryFileId('')).toBeNull()
    expect(parseLibraryFileId('0')).toBeNull()
    expect(parseLibraryFileId('-3')).toBeNull()
    expect(parseLibraryFileId('abc')).toBeNull()
    expect(parseLibraryFileId('1.5')).toBeNull()
  })
})
