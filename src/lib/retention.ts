import type { ReviewLog } from './db'

// A pergunta que importa: a pessoa lembra da palavra 7 e 30 dias depois?

export interface Retention { days: number; total: number; kept: number }

/** Revisões feitas perto de 7 e de 30 dias depois da anterior; "Errei" (1) é esquecimento. */
export function retention(logs: ReviewLog[]): Retention[] {
  return ([[7, 5, 10], [30, 24, 40]] as const).map(([days, from, to]) => {
    const near = logs.filter((l) => l.elapsedDays !== null && l.elapsedDays >= from && l.elapsedDays <= to)
    return { days, total: near.length, kept: near.filter((l) => l.rating > 1).length }
  })
}

/** Com poucos dados o percentual engana; abaixo disso a tela não mostra número. */
export const MIN_SAMPLE = 20
