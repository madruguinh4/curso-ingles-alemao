import { describe, it, expect } from 'vitest'
import { LESSONS, getLesson } from '../src/lib/content'
import { agenda, promise, readyExample, shortTitle, warmup, wordsOf } from '../src/lib/intro'

const done = (id: string) => ({ lessonId: id, completedAt: '2026-01-01', skipped: false })

describe('how a lesson opens', () => {
  it('every lesson has a title, a reason and a plan that ends with the learner speaking or writing', () => {
    for (const l of LESSONS) {
      expect(shortTitle(l), l.id).not.toMatch(/^Palavras:/)
      expect(promise(l).length, l.id).toBeGreaterThan(5)
      expect(agenda(l).at(-1)!.title, l.id).toBe('Sua vez')
    }
  })
  it('warms up only with words of finished lessons, and never with the ones about to be taught', () => {
    const l = getLesson('en-w01-a3')!
    expect(warmup(l, [])).toEqual([])
    const got = warmup(l, [done('en-w01-a1')])
    expect(got).toHaveLength(3)
    expect(got.every((v) => v.id.startsWith('en-w01-a1'))).toBe(true)
    expect(warmup(l, [{ ...done('en-w01-a1'), skipped: true }])).toEqual([])
    expect(warmup(getLesson('en-w01-a1')!, [done('en-w02-a1')])).toEqual([])
  })
  it('shows an example only when all its words were already taught', () => {
    const l = getLesson('en-w01-a1')!
    expect(readyExample(l, 'hi')).toBeUndefined()
    // “I have two sisters.”: sisters ainda não foi ensinada.
    expect(readyExample(getLesson('en-w03-a1')!, 'have')).toBeUndefined()
    const shown = LESSONS.flatMap((x) => wordsOf(x).map((w) => readyExample(x, w.term))).filter(Boolean).length
    expect(shown).toBeGreaterThan(1000)
  })
})
