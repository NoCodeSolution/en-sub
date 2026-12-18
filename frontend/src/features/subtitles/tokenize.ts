import type { SubtitleToken } from './types'

const WORD_SPLIT_RE = /([\p{L}\p{M}\p{N}]+(?:['’ʼ‐‑-][\p{L}\p{M}\p{N}]+)*)/gu

export function tokenizeSubtitleText(text: string): SubtitleToken[] {
  if (!text) {
    return []
  }

  const tokens: SubtitleToken[] = []
  let lastIndex = 0

  for (const match of text.matchAll(WORD_SPLIT_RE)) {
    const matchIndex = match.index ?? 0
    const matchText = match[0]
    if (matchIndex > lastIndex) {
      tokens.push({ type: 'sep', text: text.slice(lastIndex, matchIndex) })
    }
    tokens.push({ type: 'word', text: matchText })
    lastIndex = matchIndex + matchText.length
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'sep', text: text.slice(lastIndex) })
  }

  return tokens
}
