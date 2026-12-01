import { normalize } from './answers'

// Explica o erro que a pessoa cometeu, comparando o que ela respondeu com o certo.
// Sem jargão: diz o que faltou, sobrou, trocou ou saiu da ordem, e o que cada palavra quer dizer.

type Gloss = (form: string) => string | undefined

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '')
const meaning = (w: string, gloss: Gloss) => { const g = gloss(w); return g ? ` (${g.replace(/[()]/g, "")})` : '' }

/** Alinha as duas frases; devolve as trocas na ordem em que aparecem. */
function align(a: string[], b: string[]): { from?: string; to?: string; after?: string }[] {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i && j ? 0 : i + j)))
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  const out: { from?: string; to?: string; after?: string }[] = []
  for (let i = a.length, j = b.length; i || j;) {
    if (i && j && a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) { i--; j-- }
    else if (i && j && d[i][j] === d[i - 1][j - 1] + 1) { out.push({ from: a[i - 1], to: b[j - 1] }); i--; j-- }
    else if (j && d[i][j] === d[i][j - 1] + 1) { out.push({ to: b[j - 1], after: b[j - 2] }); j-- }
    else { out.push({ from: a[i - 1] }); i-- }
  }
  return out.reverse()
}

/** Entre as respostas aceitas, a mais parecida com o que a pessoa escreveu. */
export function closest(given: string, answers: string[]): string {
  const g = normalize(given).split(' ')
  return [...answers].sort((x, y) => align(g, normalize(x).split(' ')).length - align(g, normalize(y).split(' ')).length)[0]
}

/** Motivos do erro, do mais específico ao mais geral; no máximo 2, para caber num aviso. */
export function explainError(given: string, expected: string, gloss: Gloss = () => undefined): string[] {
  const a = normalize(given).split(' ').filter(Boolean)
  const b = normalize(expected).split(' ').filter(Boolean)
  if (!a.length) return ['Faltou responder.']
  if (a.join(' ') === b.join(' ')) return []
  if (a.length > 1 && [...a].sort().join(' ') === [...b].sort().join(' ')) {
    const i = b.findIndex((w, k) => w !== a[k])
    return [i === 0 ? `As palavras estão certas, mas a ordem não: a frase começa com “${b[0]}”.` : `As palavras estão certas, mas a ordem não: depois de “${b[i - 1]}” vem “${b[i]}”.`]
  }
  return align(a, b).slice(0, 2).map(({ from, to, after }) => {
    if (from && to) {
      if (plain(from) === plain(to)) return `Faltou atenção ao sinal na letra: é “${to}”, e não “${from}”.`
      return `Você usou “${from}”${meaning(from, gloss)}. Aqui é “${to}”${meaning(to, gloss)}.`
    }
    if (to) return `Faltou “${to}”${meaning(to, gloss)}${after ? `, depois de “${after}”` : ', no começo'}.`
    return `Sobrou “${from}”${meaning(from!, gloss)}.`
  })
}

/** Quantas palavras do certo apareceram, na ordem: mede se deu para entender, não o sotaque. */
export function understood(heard: string, expected: string): number {
  const a = normalize(heard).split(' ').filter(Boolean)
  const b = normalize(expected).split(' ').filter(Boolean)
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) t[i][j] = a[i - 1] === b[j - 1] ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1])
  return t[a.length][b.length]
}
