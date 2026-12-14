import type { SubtitleToken } from './types'

const WORD_SPLIT_RE = /([\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*)/u

export function tokenizeSubtitleText(text: string): SubtitleToken[] {
  const parts = text.split(WORD_SPLIT_RE)
  const tokens: SubtitleToken[] = []

  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index]
    if (!part) {
      continue
    }
    tokens.push({
      type: index % 2 === 1 ? 'word' : 'separator',
      text: part,
    })
  }

  return tokens
}
