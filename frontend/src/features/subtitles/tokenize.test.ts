import { describe, expect, it } from 'vitest'
import { tokenizeSubtitleText } from './tokenize'

describe('tokenizeSubtitleText', () => {
  it('splits words and preserves punctuation and whitespace as separators', () => {
    const tokens = tokenizeSubtitleText('Hello, world!')
    expect(tokens).toEqual([
      { type: 'word', text: 'Hello' },
      { type: 'separator', text: ', ' },
      { type: 'word', text: 'world' },
      { type: 'separator', text: '!' },
    ])
  })

  it('keeps contractions and hyphenated words as single clickable tokens', () => {
    const tokens = tokenizeSubtitleText("Don't give up, my well-known friend — it’s OK.")
    const words = tokens.filter((token) => token.type === 'word').map((token) => token.text)
    expect(words).toEqual(["Don't", 'give', 'up', 'my', 'well-known', 'friend', 'it’s', 'OK'])
  })

  it('reconstructs the exact source text including newlines', () => {
    const source = 'Line one: "quoted" (text)!\nLine two — 100% sure...'
    const tokens = tokenizeSubtitleText(source)
    expect(tokens.map((token) => token.text).join('')).toBe(source)
    expect(tokens.every((token) => token.text.length > 0)).toBe(true)
  })

  it('returns an empty array for empty input', () => {
    expect(tokenizeSubtitleText('')).toEqual([])
  })
})
