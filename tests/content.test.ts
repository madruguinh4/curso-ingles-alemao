import { describe, it, expect } from 'vitest'
import { CURRICULUM } from '../src/content/curriculum'
import { LESSONS, lessonsForWeek, contentStats, getWeek, getLesson, exercisesOf } from '../src/lib/content'

describe('content', () => {
  it('every lesson validates and points to an existing week', () => {
    expect(LESSONS.length).toBeGreaterThanOrEqual(6)
    for (const l of LESSONS) expect(getWeek(l.weekId), l.id).toBeDefined()
  })
  it('every unit alternates word lessons and practice lessons', () => {
    for (const { id } of CURRICULUM) {
      const ls = lessonsForWeek(id)
      expect(ls.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6].map((n) => `${id}-a${n}`))
      for (const l of ls) {
        expect(exercisesOf(l).length, l.id).toBeGreaterThanOrEqual(5)
        expect(l.production.type).toBe('free')
        const words = Number(l.id.slice(-1)) % 2 === 1
        expect(l.vocabulary.length >= 6, l.id).toBe(words)
        expect(l.steps.length, `${l.id} curta`).toBeLessThanOrEqual(19)
        if (words) { expect(l.steps.some((s) => s.type === 'words'), l.id).toBe(true); continue }
        expect(l.steps.filter((s) => s.type === 'learn' && s.rule).length, `${l.id} regras`).toBeGreaterThanOrEqual(3)
        expect(l.steps.filter((s) => s.type === 'dialogue' || s.type === 'reading').length, `${l.id} diálogo`).toBe(1)
      }
    }
  })
  it('lessons start with a learn card and use no grammar jargon markers', () => {
    for (const l of LESSONS) {
      expect(l.steps.find((s) => !('id' in s) || !/-r\d$/.test(s.id))?.type, l.id).toBe(Number(l.id.slice(-1)) % 2 ? 'words' : 'learn')
      expect(JSON.stringify(l), l.id).not.toContain('[[')
    }
  })
  it('each lesson has a dictation and at least 3 exercise types and 2 skills', () => {
    for (const l of LESSONS) {
      expect(exercisesOf(l).some((e) => e.type === 'dictation'), `${l.id} dictation`).toBe(true)
      expect(new Set(exercisesOf(l).map((e) => e.type)).size, `${l.id} types`).toBeGreaterThanOrEqual(3)
      expect(new Set(exercisesOf(l).map((e) => e.skill)).size, `${l.id} skills`).toBeGreaterThanOrEqual(2)
    }
  })
  it('German nouns always carry article and plural', () => {
    for (const l of LESSONS.filter((l) => l.language === 'de'))
      for (const v of l.vocabulary.filter((v) => v.noun)) expect(v.article && v.plural, v.id).toBeTruthy()
  })
  it('exercise and vocabulary ids are globally unique', () => {
    const ex = LESSONS.flatMap((l) => [...exercisesOf(l), l.production].map((e) => e.id))
    expect(new Set(ex).size).toBe(ex.length)
    const vs = LESSONS.flatMap((l) => l.vocabulary.map((v) => v.id))
    expect(new Set(vs).size).toBe(vs.length)
  })
  it('recognition comes before production in every lesson', () => {
    for (const l of LESSONS.filter((l) => Number(l.id.slice(-1)) % 2 === 0)) {
      const kinds = exercisesOf(l).filter((e) => !/-[rqm]\d*$/.test(e.id)).map((e) => e.type)
      expect(kinds.slice(0, 5).every((k) => k === 'choice' || k === 'order'), l.id).toBe(true)
      expect(kinds.slice(5), l.id).toEqual(['gap', 'gap', 'gap', 'transform', 'dictation'])
    }
  })
  it('from unit 2 on, every lesson opens recalling an earlier sentence', () => {
    for (const l of LESSONS.filter((l) => !l.weekId.endsWith('01'))) expect(l.steps.slice(0, 1).map((s) => 'id' in s && s.id), l.id).toEqual([`${l.id}-r1`])
  })
  it('A2 and B1 units end with a text and a question about it', () => {
    for (const w of CURRICULUM.filter((w) => w.level !== 'A1')) {
      const l = getLesson(`${w.id}-a6`)!
      expect(l.steps.some((s) => s.type === 'reading'), l.id).toBe(true)
      expect(exercisesOf(l).some((e) => e.id === `${l.id}-q`), l.id).toBe(true)
    }
  })
  it('gaps rebuild a sentence the student saw, and choices have no repeated option', () => {
    for (const l of LESSONS.filter((l) => !l.weekId.endsWith('01'))) {
      const seen = l.steps.flatMap((s) => (s.type === 'learn' ? [s.text] : []))
      for (const e of exercisesOf(l)) {
        if (e.type === 'gap') expect(seen, e.id).toContain(e.prompt.replace(/ \([^()]*\)$/, '').replace('___', e.answers[0]))
        if (e.type === 'choice') expect(new Set(e.options).size, e.id).toBe(e.options.length)
      }
    }
  })
  it('stats report real counts', () => {
    expect(contentStats('en')).toEqual({ lessons: 120, weeksWithLessons: 20 })
    expect(contentStats('de')).toEqual({ lessons: 120, weeksWithLessons: 20 })
    expect(getLesson('en-w01-a1')?.language).toBe('en')
    expect(getLesson('nope')).toBeUndefined()
  })
})
