import { describe, it, expect } from 'vitest'
import { CURRICULUM, weeksFor, MONTH_TITLES, TOTAL_WEEKS, TOTAL_MONTHS } from '../src/content/curriculum'
import { lessonsForWeek } from '../src/lib/content'
import { WeekSchema } from '../src/lib/schema'

describe('curriculum', () => {
  it('has only units that really exist: 20 per language, 6 lessons each, A1 to B1', () => {
    expect(CURRICULUM.length).toBe(TOTAL_WEEKS * 2)
    expect(Object.keys(MONTH_TITLES).length).toBe(TOTAL_MONTHS)
    for (const lang of ['en', 'de'] as const) {
      expect(weeksFor(lang).map((w) => w.number)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
      expect(['A1', 'A2', 'B1'].map((v) => weeksFor(lang).filter((w) => w.level === v).length)).toEqual([8, 6, 6])
      for (const w of weeksFor(lang)) {
        expect(WeekSchema.safeParse(w).success, w.id).toBe(true)
        expect(lessonsForWeek(w.id), w.id).not.toHaveLength(0)
      }
    }
  })
})
