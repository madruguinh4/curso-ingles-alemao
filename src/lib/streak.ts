// Acertos seguidos na lição aberta. Some ao sair: é ânimo do momento, não placar.

let run = 0

export const resetStreak = () => { run = 0 }
export const countHit = (correct: boolean): number => (run = correct ? run + 1 : 0)

const PRAISE = ['Isso!', 'Muito bem!', 'Na mosca!', 'Mandou bem!', 'Perfeito!', 'É isso aí!']

/** O que dizer no acerto: varia sempre, e os marcos da sequência têm frase própria. */
export function praise(streak: number): string {
  if (streak >= 10 && streak % 5 === 0) return `${streak} seguidas! Que sequência!`
  if (streak === 5) return '5 seguidas! Está voando!'
  if (streak === 3) return '3 seguidas! Pegou o jeito!'
  return PRAISE[(streak - 1) % PRAISE.length]
}

export const isMilestone = (streak: number): boolean => streak === 3 || streak === 5 || (streak >= 10 && streak % 5 === 0)
