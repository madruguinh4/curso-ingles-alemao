import { describe, it, expect } from 'vitest'
import { existsSync, statSync } from 'node:fs'
import { countHit, isMilestone, praise, resetStreak } from '../src/lib/streak'
import { clipId, hasClip } from '../src/lib/clips'
import index from '../src/content/audio.json'
import { LESSONS } from '../src/lib/content'

describe('celebrating', () => {
  it('counts hits in a row and starts over on a mistake', () => {
    resetStreak()
    expect([true, true, false, true].map(countHit)).toEqual([1, 2, 0, 1])
  })
  it('never says the same thing twice in a row, and milestones say the number', () => {
    const said = Array.from({ length: 30 }, (_, i) => praise(i + 1))
    said.forEach((s, i) => { if (i) expect(s).not.toBe(said[i - 1]) })
    expect(said.filter((_, i) => isMilestone(i + 1)).every((s, i) => s.includes(String([3, 5, 10, 15, 20, 25, 30][i])))).toBe(true)
  })
})

describe('recorded voice', () => {
  it('every indexed clip exists and is not empty', () => {
    const bad = (['en', 'de'] as const).flatMap((l) => index[l].filter((id) => { const f = `public/audio/${l}/${id}.mp3`; return !existsSync(f) || statSync(f).size < 800 }))
    expect(bad).toEqual([])
  })
  it('ids are stable', () => {
    expect(clipId('Hallo!')).toBe(clipId(' Hallo! '))
    expect(clipId('schon')).not.toBe(clipId('schön'))
  })
  it('if a language has recordings, every new word and sentence has one', () => {
    for (const lang of ['en', 'de'] as const) {
      if (!index[lang].length) continue
      const missing = LESSONS.filter((l) => l.language === lang).flatMap((l) => l.steps.flatMap((s) => (s.type === 'words' ? s.items.map((w) => w.term) : s.type === 'learn' ? [s.text] : []))).filter((t) => !hasClip(t, lang))
      expect(missing).toEqual([])
    }
  })
})
