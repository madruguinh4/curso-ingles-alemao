import { describe, it, expect } from 'vitest'
import { LESSONS } from '../src/lib/content'

// A regra do curso: ninguém precisa usar uma palavra que ainda não aprendeu.
// Verifica o conteúdo gerado, tela a tela, sem confiar no gerador.
const forms = (s: string) => (s.replace(/’/g, "'").match(/\p{L}+(?:'\p{L}+)*(?:-\p{L}+)*/gu) ?? []).map((w) => w.toLowerCase())
const NAMES = new Set('mary anas tom ana julia leo lukas weber mark amy sam lucy emma paul reed reiter sara lena maria lima brown braun london paris rome rio bristol lisbon brazil spain canada japan china dutch são paulo bonn berlin münchen wien hamburg wolfsburg lissabon olinda minas brasilien deutschland'.split(' ')).add("ana's")

describe('words are taught before they are used', () => {
  for (const lang of ['en', 'de'] as const) {
    it(`${lang}: every screen only uses words already taught`, () => {
      const known = new Set<string>()
      let local = new Set<string>()
      const bad: string[] = []
      for (const l of LESSONS.filter((x) => x.language === lang)) {
        // Expressões valem na aula de palavras e na de uso que vem logo depois.
        if (Number(l.id.match(/a(\d+)$/)![1]) % 2 === 1) local = new Set<string>()
        const need = (where: string, text: string) => { for (const f of forms(text)) if (!known.has(f) && !local.has(f) && !NAMES.has(f)) bad.push(`${l.id} ${where}: ${f}`) }
        l.steps.forEach((s, i) => {
          if (s.type === 'words') for (const w of s.items) {
            const fs = forms(w.term)
            const noun = lang === 'de' && /^(der|die|das) \S+(, die \S+)?$/.test(w.term)
            fs.forEach((f) => local.add(f))
            if (noun) fs.filter((f) => !['der', 'die', 'das'].includes(f)).forEach((f) => known.add(f))
            else if (fs.length === 1) known.add(fs[0])
          }
          else if (s.type === 'learn') { need(`s${i}`, s.text); if (s.avoid) need(`s${i}`, s.avoid.right) }
          else if (s.type === 'dialogue') s.lines.forEach((x) => need(`s${i}`, x.text))
          else if (s.type === 'reading') { need(`s${i}`, s.title); s.sentences.forEach((x) => need(`s${i}`, x.text)) }
          else if (s.type === 'order' && !/-r\d$/.test(s.id)) need(`s${i}`, s.answer)
          else if (s.type === 'listen') need(`s${i}`, s.text)
          else if (s.type === 'chat') { need(`s${i}`, s.line.text); s.options.forEach((o) => { if (o.ok) need(`s${i}`, o.text); need(`s${i}`, o.reply.text) }) }
          else if (s.type === 'gap') need(`s${i}`, s.prompt.replace(/ \([^()]*\)$/, '').replace('___', s.answers[0]))
          else if (s.type === 'dictation') need(`s${i}`, s.text)
          else if (s.type === 'transform') need(`s${i}`, s.answers[0])
          else if (s.type === 'match') s.pairs.forEach((p) => need(`s${i}`, lang === 'de' ? p.term.replace(/^(der|die|das) /, '') : p.term))
        })
        need('production', l.production.type === 'free' ? l.production.model : '')
      }
      expect(bad).toEqual([])
    })
  }
  it('new words come in small groups, each followed by practice', () => {
    for (const l of LESSONS) l.steps.forEach((s, i) => {
      if (s.type !== 'words') return
      expect(s.items.length, l.id).toBeLessThanOrEqual(5)
      const n = l.steps[i + 1]
      expect(n.type, l.id).toBe('match')
    })
  })
})
