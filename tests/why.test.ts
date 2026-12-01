import { describe, it, expect } from 'vitest'
import { closest, explainError, understood } from '../src/lib/why'
import { LESSONS, exercisesOf, glossOf } from '../src/lib/content'

describe('explaining a mistake', () => {
  const g = (f: string) => ({ sister: 'irmã', brother: 'irmão' })[f]
  it('says what each swapped word means', () => expect(explainError('My sister is tall', 'My brother is tall.', g)).toEqual(['Você usou “sister” (irmã). Aqui é “brother” (irmão).']))
  it('says what is missing and where', () => expect(explainError("I'm teacher", "I'm a teacher.")).toEqual(["Faltou “a”, depois de “i'm”."]))
  it('says what is extra', () => expect(explainError('I like of music', 'I like music.')).toEqual(['Sobrou “of”.']))
  it('points at the first word out of order', () => expect(explainError('ich müde bin', 'ich bin müde')[0]).toContain('depois de “ich” vem “bin”'))
  it('notices a missing umlaut', () => expect(explainError('schon', 'schön')[0]).toContain('sinal'))
  it('compares with the closest accepted answer', () => expect(closest("I'm old", ['I am twenty years old', "I'm twenty years old"])).toBe("I'm twenty years old"))
  it('never explains a right answer, and is never silent about a wrong one', () => {
    expect(explainError("i'm a teacher", "I'm a teacher.")).toEqual([])
    expect(explainError('xyz', "I'm a teacher.").length).toBeGreaterThan(0)
    expect(explainError('', 'Hallo')).toEqual(['Faltou responder.'])
  })
})

describe('how much was understood', () => {
  it('counts the words heard in order', () => {
    expect(understood("I'm teacher", "I'm a teacher.")).toBe(2)
    expect(understood('nada a ver', 'Hallo!')).toBe(0)
    expect(understood('Hallo', 'Hallo!')).toBe(1)
  })
})

describe('every exercise can explain itself', () => {
  it('has an example sentence, and each wrong option has a reason', () => {
    const bad: string[] = []
    for (const l of LESSONS) for (const e of exercisesOf(l)) {
      if (e.type !== 'free' && e.type !== 'match' && !e.example) bad.push(e.id)
      if (e.type === 'choice') e.options.forEach((o, i) => {
        if (i !== e.answer && !(e.why ? e.why[i] : explainError(o, e.options[e.answer])[0])) bad.push(`${e.id} opção ${i}`)
      })
    }
    expect(bad).toEqual([])
  })
  it('knows what taught words mean', () => {
    expect(glossOf('en', 'sister')).toBe('irmã')
    expect(glossOf('de', 'bruder')).toBe('irmão')
  })
})
