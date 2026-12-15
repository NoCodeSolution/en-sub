import { decodeSubtitleBytes } from './decodeSubtitleText'
import { SubtitleParseError } from './errors'
import type {
  SubtitleCue,
  SubtitleFormat,
  SubtitleLanguage,
  SubtitleTrack,
} from './types'

export { SubtitleParseError } from './errors'

interface CueTiming {
  startMs: number
  endMs: number
}

const HTML_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
  '#34': '"',
  '#160': ' ',
}

const TIMESTAMP_RE = /^(?:(\d+):)?([0-5]?\d):([0-5]?\d)[,.](\d{1,3})$/
const NOTE_RE = /^NOTE(?:[ \t].*)?$/i
const HEADER_RE = /^WEBVTT(?:[ \t].*)?$/i
const IGNORED_BLOCK_RE = /^(?:STYLE|REGION)$/i
const INLINE_TIMESTAMP_RE = /<(?:\d+:)?[0-5]?\d:[0-5]?\d[.,]\d{1,3}>/g
const INLINE_TAG_RE = /<[^>\n]*>/g
const ENTITY_RE = /&(#\d+|amp|lt|gt|quot|apos|nbsp);/gi

export function detectSubtitleFormat(fileName: string): SubtitleFormat | null {
  const extension = /\.([a-z0-9]+)$/i.exec(fileName.trim())?.[1]?.toLowerCase()
  if (extension === 'srt' || extension === 'vtt') {
    return extension
  }
  return null
}

export function parseTimestamp(raw: string): number | null {
  const match = TIMESTAMP_RE.exec(raw.trim())
  if (!match) {
    return null
  }

  const hours = match[1] === undefined ? 0 : Number(match[1])
  const minutes = Number(match[2])
  const seconds = Number(match[3])
  const fraction = match[4]
  if (fraction === undefined) {
    return null
  }
  const milliseconds = Number(fraction.padEnd(3, '0'))

  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + milliseconds
}

function parseTimingLine(line: string): CueTiming | null {
  const arrowIndex = line.indexOf('-->')
  if (arrowIndex === -1) {
    return null
  }

  const startToken = line.slice(0, arrowIndex).trim().split(/[ \t]+/)[0] ?? ''
  const endToken = line.slice(arrowIndex + 3).trim().split(/[ \t]+/)[0] ?? ''
  const startMs = parseTimestamp(startToken)
  const endMs = parseTimestamp(endToken)

  if (startMs === null || endMs === null || endMs < startMs) {
    return null
  }

  return { startMs, endMs }
}

function decodeEntities(text: string): string {
  return text.replace(ENTITY_RE, (entity, name: string) => {
    const decoded = HTML_ENTITIES[name.toLowerCase()]
    return decoded ?? entity
  })
}

function cleanCueText(lines: readonly string[]): string {
  return decodeEntities(
    lines
      .join('\n')
      .replace(INLINE_TIMESTAMP_RE, '')
      .replace(INLINE_TAG_RE, ''),
  ).trim()
}

function isSkippableBlock(lines: readonly string[], isFirstBlock: boolean): boolean {
  const firstLine = lines[0]?.trim() ?? ''
  if (NOTE_RE.test(firstLine) || IGNORED_BLOCK_RE.test(firstLine)) {
    return true
  }
  if (isFirstBlock && HEADER_RE.test(firstLine)) {
    return !lines.slice(1).some((line) => line.includes('-->'))
  }
  return false
}

export function parseSubtitles(
  content: string,
  format: SubtitleFormat,
): SubtitleCue[] {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const blocks = normalized.split(/\n[ \t]*\n/)
  const cues: SubtitleCue[] = []

  blocks.forEach((rawBlock, blockIndex) => {
    const block = rawBlock.trim()
    if (!block) {
      return
    }

    const lines = block.split('\n')
    if (isSkippableBlock(lines, format === 'vtt' && blockIndex === 0)) {
      return
    }

    const timingLineIndex = lines.findIndex((line) => line.includes('-->'))
    if (timingLineIndex === -1) {
      return
    }

    const timingLine = lines[timingLineIndex]
    if (timingLine === undefined) {
      return
    }

    const timing = parseTimingLine(timingLine)
    if (!timing) {
      return
    }

    const text = cleanCueText(lines.slice(timingLineIndex + 1))
    if (!text) {
      return
    }

    cues.push({ ...timing, text })
  })

  return cues.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs)
}

export function parseSubtitleContent(
  content: string,
  fileName: string,
  language: SubtitleLanguage,
  formatOverride?: SubtitleFormat,
): SubtitleTrack {
  const format = formatOverride ?? detectSubtitleFormat(fileName)
  if (!format) {
    throw new SubtitleParseError(
      `Неподдерживаемый формат «${fileName}». Выберите файл .srt или .vtt.`,
    )
  }

  const cues = parseSubtitles(content, format)
  if (cues.length === 0) {
    throw new SubtitleParseError(`В файле «${fileName}» не найдено ни одной реплики.`)
  }

  return { language, fileName, format, cues }
}

export async function parseSubtitleFile(
  file: File,
  language: SubtitleLanguage,
): Promise<SubtitleTrack> {
  const format = detectSubtitleFormat(file.name)
  if (!format) {
    throw new SubtitleParseError(
      `Неподдерживаемый формат «${file.name}». Выберите файл .srt или .vtt.`,
    )
  }

  const content = decodeSubtitleBytes(new Uint8Array(await file.arrayBuffer()))
  return parseSubtitleContent(content, file.name, language, format)
}
