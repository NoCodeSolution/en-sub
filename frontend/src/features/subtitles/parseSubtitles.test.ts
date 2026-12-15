import { describe, expect, it } from 'vitest'
import { decodeSubtitleBytes } from './decodeSubtitleText'
import {
  detectSubtitleFormat,
  parseSubtitleContent,
  parseSubtitleFile,
  parseSubtitles,
  parseTimestamp,
  SubtitleParseError,
} from './parseSubtitles'

function encodeUtf16(
  text: string,
  littleEndian: boolean,
  withBom: boolean,
): Uint8Array<ArrayBuffer> {
  const bytes: number[] = []
  if (withBom) {
    bytes.push(littleEndian ? 0xff : 0xfe, littleEndian ? 0xfe : 0xff)
  }
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    if (littleEndian) {
      bytes.push(code & 0xff, code >>> 8)
    } else {
      bytes.push(code >>> 8, code & 0xff)
    }
  }
  return new Uint8Array(bytes)
}

describe('detectSubtitleFormat', () => {
  it('detects .srt and .vtt case-insensitively', () => {
    expect(detectSubtitleFormat('movie.en.srt')).toBe('srt')
    expect(detectSubtitleFormat('movie.RU.SRT')).toBe('srt')
    expect(detectSubtitleFormat('movie.vtt')).toBe('vtt')
    expect(detectSubtitleFormat('movie.VTT')).toBe('vtt')
  })

  it('returns null for unsupported extensions', () => {
    expect(detectSubtitleFormat('movie.txt')).toBeNull()
    expect(detectSubtitleFormat('subtitles')).toBeNull()
  })
})

describe('parseTimestamp', () => {
  it('parses SRT and VTT timestamps', () => {
    expect(parseTimestamp('00:01:02,345')).toBe(62_345)
    expect(parseTimestamp('01:02:03.4')).toBe(3_723_400)
    expect(parseTimestamp('01:02.5')).toBe(62_500)
    expect(parseTimestamp('00:00:00,050')).toBe(50)
  })

  it('rejects invalid timestamps', () => {
    expect(parseTimestamp('bad')).toBeNull()
    expect(parseTimestamp('00:99:00,000')).toBeNull()
    expect(parseTimestamp('')).toBeNull()
  })
})

describe('parseSubtitles — SRT', () => {
  it('parses CRLF + BOM, multi-line text, inline tags and entities', () => {
    const srt =
      '\uFEFF1\r\n00:00:01,000 --> 00:00:03,500\r\n<i>Hello,</i> world!\r\nSecond &amp; &lt;tag&gt;\r\n\r\n2\r\n00:00:05,000 --> 00:00:06,000\r\nDon\'t stop!\r\n'
    expect(parseSubtitles(srt, 'srt')).toEqual([
      { startMs: 1000, endMs: 3500, text: 'Hello, world!\nSecond & <tag>' },
      { startMs: 5000, endMs: 6000, text: "Don't stop!" },
    ])
  })

  it('sorts out-of-order cues and skips malformed blocks', () => {
    const srt =
      '2\n00:00:05,000 --> 00:00:07,000\nSecond\n\nbroken block\n\n1\n00:00:01,000 --> 00:00:03,000\nFirst\n\n3\n00:00:99,000 --> 00:00:10,000\nInvalid\n'
    expect(parseSubtitles(srt, 'srt')).toEqual([
      { startMs: 1000, endMs: 3000, text: 'First' },
      { startMs: 5000, endMs: 7000, text: 'Second' },
    ])
  })

  it('skips cues with endMs < startMs and empty text', () => {
    const srt =
      '1\n00:00:05,000 --> 00:00:02,000\nBackwards\n\n2\n00:00:06,000 --> 00:00:07,000\n<i></i>\n'
    expect(parseSubtitles(srt, 'srt')).toEqual([])
  })
})

describe('parseSubtitles — VTT', () => {
  it('parses WEBVTT header, NOTE, STYLE, cue ids, settings and inline timestamps', () => {
    const vtt =
      'WEBVTT - Demo\nKind: captions\nLanguage: en\n\n' +
      'NOTE comment line 1\ncomment line 2\n\n' +
      'STYLE\n::cue { color: red }\n\n' +
      'REGION\nid:fred\n\n' +
      'cue-1\n00:01.000 --> 00:03.000 align:start position:10%\nLine one\nLine two\n\n' +
      '00:00:04.250 --> 00:00:06.000\n<00:00:04.500><c>Hi</c> there\n'
    expect(parseSubtitles(vtt, 'vtt')).toEqual([
      { startMs: 1000, endMs: 3000, text: 'Line one\nLine two' },
      { startMs: 4250, endMs: 6000, text: 'Hi there' },
    ])
  })

  it('handles CRLF in VTT', () => {
    const vtt = 'WEBVTT\r\n\r\n1\r\n00:00:01.000 --> 00:00:02.000\r\nHello\r\nworld\r\n'
    expect(parseSubtitles(vtt, 'vtt')).toEqual([
      { startMs: 1000, endMs: 2000, text: 'Hello\nworld' },
    ])
  })
})

describe('decodeSubtitleBytes and file encodings', () => {
  const sample = '1\n00:00:01,000 --> 00:00:02,000\nПривет, мир!\n'

  it('decodes UTF-8 with BOM', () => {
    const utf8 = new TextEncoder().encode(`\uFEFF${sample}`)
    expect(decodeSubtitleBytes(utf8)).toBe(sample)
  })

  it('decodes UTF-16LE and UTF-16BE with BOM', async () => {
    const le = encodeUtf16(sample, true, true)
    const be = encodeUtf16(sample, false, true)
    expect(decodeSubtitleBytes(le)).toBe(sample)
    expect(decodeSubtitleBytes(be)).toBe(sample)

    const trackLe = await parseSubtitleFile(new File([le], 'le.srt'), 'ru')
    const trackBe = await parseSubtitleFile(new File([be], 'be.srt'), 'ru')
    expect(trackLe.cues[0]?.text).toBe('Привет, мир!')
    expect(trackBe.cues[0]?.text).toBe('Привет, мир!')
  })

  it('detects UTF-16LE without BOM by null-byte pattern', () => {
    const le = encodeUtf16(sample, true, false)
    expect(decodeSubtitleBytes(le)).toBe(sample)
  })

  it('rejects Windows-1251 bytes with a clear SubtitleParseError', async () => {
    const header = new TextEncoder().encode('1\n00:00:01,000 --> 00:00:02,000\n')
    const cp1251Hello = new Uint8Array([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2, 0x0a])
    const bytes = new Uint8Array(header.length + cp1251Hello.length)
    bytes.set(header)
    bytes.set(cp1251Hello, header.length)

    expect(() => decodeSubtitleBytes(bytes)).toThrow(SubtitleParseError)
    await expect(parseSubtitleFile(new File([bytes], 'cp1251.srt'), 'ru')).rejects.toThrow(
      /UTF-8 или UTF-16/,
    )
  })

  it('rejects text containing U+FFFD replacement character', () => {
    expect(() => decodeSubtitleBytes(new TextEncoder().encode(`\uFFFD${sample}`))).toThrow(
      SubtitleParseError,
    )
  })
})

describe('parseSubtitleContent / parseSubtitleFile errors', () => {
  it('throws SubtitleParseError when no cues are found', async () => {
    expect(() => parseSubtitleContent('WEBVTT\n\nNOTE empty\n', 'empty.vtt', 'en')).toThrow(
      SubtitleParseError,
    )
    await expect(
      parseSubtitleFile(new File(['no cues here'], 'empty.srt'), 'en'),
    ).rejects.toThrow(SubtitleParseError)
  })

  it('throws SubtitleParseError for unsupported file extension', async () => {
    await expect(parseSubtitleFile(new File(['x'], 'subs.txt'), 'en')).rejects.toThrow(
      /Неподдерживаемый формат/,
    )
  })
})
