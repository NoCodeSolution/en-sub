import { SubtitleParseError, SUBTITLE_ENCODING_ERROR_MESSAGE } from './errors'

type UnicodeEncoding = 'utf-8' | 'utf-16le' | 'utf-16be'

function detectEncoding(bytes: Uint8Array): { encoding: UnicodeEncoding; offset: number } {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf
  ) {
    return { encoding: 'utf-8', offset: 3 }
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { encoding: 'utf-16le', offset: 2 }
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return { encoding: 'utf-16be', offset: 2 }
  }

  const sampleLength = Math.min(bytes.length, 200)
  let evenNulls = 0
  let oddNulls = 0
  for (let index = 0; index < sampleLength; index += 1) {
    if (bytes[index] === 0) {
      if (index % 2 === 0) {
        evenNulls += 1
      } else {
        oddNulls += 1
      }
    }
  }

  if (oddNulls >= 4 && oddNulls > evenNulls * 4) {
    return { encoding: 'utf-16le', offset: 0 }
  }
  if (evenNulls >= 4 && evenNulls > oddNulls * 4) {
    return { encoding: 'utf-16be', offset: 0 }
  }

  return { encoding: 'utf-8', offset: 0 }
}

export function assertValidSubtitleText(text: string): string {
  if (text.includes('\uFFFD') || text.includes('\u0000')) {
    throw new SubtitleParseError(SUBTITLE_ENCODING_ERROR_MESSAGE)
  }
  return text
}

export function decodeSubtitleBytes(bytes: Uint8Array): string {
  const { encoding, offset } = detectEncoding(bytes)

  if (encoding === 'utf-8') {
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(offset))
      return assertValidSubtitleText(text)
    } catch (error) {
      if (error instanceof SubtitleParseError) {
        throw error
      }
      throw new SubtitleParseError(SUBTITLE_ENCODING_ERROR_MESSAGE)
    }
  }

  if ((bytes.length - offset) % 2 !== 0) {
    throw new SubtitleParseError(SUBTITLE_ENCODING_ERROR_MESSAGE)
  }

  return assertValidSubtitleText(new TextDecoder(encoding).decode(bytes.subarray(offset)))
}
