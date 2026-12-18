import { describe, expect, it } from 'vitest'
import { tokenizeSubtitleText } from './tokenize'

describe('tokenizeSubtitleText', () => {
  it('splits words into word tokens and punctuation/whitespace into sep tokens', () => {
    expect(tokenizeSubtitleText('Hello, world!')).toEqual([
      { type: 'word', text: 'Hello' },
      { type: 'sep', text: ', ' },
      { type: 'word', text: 'world' },
      { type: 'sep', text: '!' },
    ])
  })

  it('keeps straight and curly apostrophes inside contractions and possessives as one word', () => {
    const source = "don't y'all we're it's it’s I'm they'll we've O'Connor dogs'"
    const tokens = tokenizeSubtitleText(source)

    expect(tokens.filter((t) => t.type === 'word').map((t) => t.text)).toEqual([
      "don't",
      "y'all",
      "we're",
      "it's",
      'it’s',
      "I'm",
      "they'll",
      "we've",
      "O'Connor",
      'dogs',
    ])
    expect(tokens[tokens.length - 1]).toEqual({ type: 'sep', text: "'" })
    expect(tokens.map((t) => t.text).join('')).toBe(source)
  })

  it('keeps hyphenated compounds as one word without splitting surrounding quotes or dashes', () => {
    const tokens = tokenizeSubtitleText('well-known mother-in-law state-of-the-art — "well"')

    expect(tokens.filter((t) => t.type === 'word').map((t) => t.text)).toEqual([
      'well-known',
      'mother-in-law',
      'state-of-the-art',
      'well',
    ])
    expect(tokens.map((t) => t.text).join('')).toBe('well-known mother-in-law state-of-the-art — "well"')
    expect(tokens.filter((t) => t.text.includes('—'))).toEqual([{ type: 'sep', text: ' — "' }])
  })

  it('groups digits and alphanumeric words into clickable word tokens', () => {
    const tokens = tokenizeSubtitleText('In 2024, 42 MP3 players cost $100.')

    expect(tokens).toEqual([
      { type: 'word', text: 'In' },
      { type: 'sep', text: ' ' },
      { type: 'word', text: '2024' },
      { type: 'sep', text: ', ' },
      { type: 'word', text: '42' },
      { type: 'sep', text: ' ' },
      { type: 'word', text: 'MP3' },
      { type: 'sep', text: ' ' },
      { type: 'word', text: 'players' },
      { type: 'sep', text: ' ' },
      { type: 'word', text: 'cost' },
      { type: 'sep', text: ' $' },
      { type: 'word', text: '100' },
      { type: 'sep', text: '.' },
    ])
  })

  it('preserves newlines, tabs and multi-space runs verbatim inside sep tokens', () => {
    const source = 'Line one:\t"quoted"\n\n  Second — 100% sure…'
    const tokens = tokenizeSubtitleText(source)

    expect(tokens.map((t) => t.text).join('')).toBe(source)
    expect(tokens.every((t) => t.text.length > 0)).toBe(true)
    expect(tokens).toContainEqual({ type: 'sep', text: ':\t"' })
    expect(tokens).toContainEqual({ type: 'sep', text: '"\n\n  ' })
  })

  it('treats em-dash and en-dash without surrounding spaces as separators, not hyphens', () => {
    expect(tokenizeSubtitleText('one—two–three')).toEqual([
      { type: 'word', text: 'one' },
      { type: 'sep', text: '—' },
      { type: 'word', text: 'two' },
      { type: 'sep', text: '–' },
      { type: 'word', text: 'three' },
    ])
  })

  it('emits exact plain-text decoded entities without HTML markup', () => {
    const tokens = tokenizeSubtitleText('Tom & Jerry don\'t — it’s 5 < 6')
    expect(tokens.map((t) => t.text).join('')).toBe('Tom & Jerry don\'t — it’s 5 < 6')
    expect(tokens.every((t) => t.type !== 'word' || !/[&<>"—]/.test(t.text))).toBe(true)
  })

  it('alternates word and sep tokens and never emits empty tokens', () => {
    for (const source of [
      'Simple test.',
      "don't, won't, can't — well-known y'all!",
      '123 456,789',
      '«Привет», said Sam.',
    ]) {
      const tokens = tokenizeSubtitleText(source)
      expect(tokens.map((t) => t.text).join('')).toBe(source)
      for (let i = 0; i < tokens.length; i += 1) {
        expect(tokens[i]?.text.length).toBeGreaterThan(0)
        if (i > 0) {
          expect(tokens[i]?.type).not.toBe(tokens[i - 1]?.type)
        }
      }
    }
  })

  it('handles empty, whitespace-only and punctuation-only input', () => {
    expect(tokenizeSubtitleText('')).toEqual([])
    expect(tokenizeSubtitleText('   ')).toEqual([{ type: 'sep', text: '   ' }])
    expect(tokenizeSubtitleText('— !?.')).toEqual([{ type: 'sep', text: '— !?.' }])
  })
})
