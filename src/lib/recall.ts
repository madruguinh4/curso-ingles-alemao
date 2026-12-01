import type { VocabItem } from './types'

// Como o cartão pergunta: primeiro reconhecer, depois produzir (português → idioma)
// e completar a frase. Alterna pelo número de revisões do cartão.

export type CardAsk = 'recognize' | 'produce' | 'cloze'

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Frase de exemplo com a palavra trocada por lacuna; null se a palavra não aparece igual nela. */
export function cloze(v: VocabItem): string | null {
  const re = new RegExp(`(?<![\\p{L}'])${escape(v.term)}(?![\\p{L}'])`, 'iu')
  return re.test(v.example) ? v.example.replace(re, '___') : null
}

/** Palavra única dá para digitar; entradas como "I am / I'm" ou "woher kommen (…)" só se reconhecem. */
const typable = (v: VocabItem) => !/[/(…]/.test(v.term)

export function askFor(v: VocabItem, reps: number): CardAsk {
  if (reps === 0 || !typable(v)) return 'recognize'
  return reps % 2 === 0 && cloze(v) ? 'cloze' : 'produce'
}

/** Respostas aceitas: em alemão, o substantivo vale com ou sem artigo. */
export const cardAnswers = (v: VocabItem): string[] => (v.article ? [`${v.article} ${v.term}`, v.term] : /^(der|die|das) \S+$/.test(v.term) ? [v.term, v.term.slice(4)] : [v.term])
