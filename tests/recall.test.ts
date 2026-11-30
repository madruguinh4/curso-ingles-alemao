import { describe, it, expect } from 'vitest'
import { askFor, cardAnswers, cloze } from '../src/lib/recall'
import { LESSONS } from '../src/lib/content'

const v = { id: 'x', term: 'Tisch', translation: 'mesa', example: 'Der Tisch ist groß.', exampleTranslation: 'A mesa é grande.', noun: true, article: 'der', plural: 'die Tische' }

describe('review questions', () => {
  it('recognizes first, then produces and completes', () => {
    expect([0, 1, 2, 3].map((r) => askFor(v, r))).toEqual(['recognize', 'produce', 'cloze', 'produce'])
    expect(cloze(v)).toBe('Der ___ ist groß.')
    expect(cardAnswers(v)).toEqual(['der Tisch', 'Tisch'])
  })
  it('does not cut words in half nor ask to type entries with alternatives', () => {
    expect(cloze({ ...v, term: 'is' })).toBeNull()
    expect(askFor({ ...v, term: "I am / I'm" }, 3)).toBe('recognize')
  })
  it('every cloze in the course has exactly one gap', () => {
    for (const w of LESSONS.flatMap((l) => l.vocabulary)) { const c = cloze(w); if (c) expect(c.split('___').length, w.id).toBe(2) }
  })
})
