import type { Language, Level, Week } from '../lib/types'
import units from './units.json'

// O curso: 20 unidades por idioma (A1 1–8, A2 9–14, B1 15–20), todas com aulas escritas. Gerado a partir de
// scripts/course/*.txt. Internamente a unidade se chama "week" (ids en-w01…).

export const TOTAL_WEEKS = 20
export const TOTAL_MONTHS = 3
export const MONTH_TITLES: Record<number, string> = { 1: 'O começo', 2: 'O dia a dia', 3: 'Histórias e opiniões' }

const LEVELS: Level[] = ['A1', 'A2', 'B1']
const stage = (n: number) => (n <= 8 ? 1 : n <= 14 ? 2 : 3)

const build = (language: Language): Week[] =>
  units[language].map((u) => ({ ...u, id: `${language}-w${String(u.number).padStart(2, '0')}`, language, month: stage(u.number), level: LEVELS[stage(u.number) - 1] }))

export const CURRICULUM: Week[] = [...build('en'), ...build('de')]

export function weeksFor(language: Language): Week[] {
  return CURRICULUM.filter((w) => w.language === language)
}

export function weeksForMonth(language: Language, month: number): Week[] {
  return weeksFor(language).filter((w) => w.month === month)
}
