import { useMemo, useState } from 'react'
import type { Exercise, Language } from '../../lib/types'
import type { SubmitInfo } from './ExerciseRunner'
import { Card } from '../ui'
import { speak } from '../../lib/tts'

type Ex = Extract<Exercise, { type: 'match' }>

/** Ligar palavra e tradução. Par errado fecha a palavra: o aviso explica e a correção vem no fim da lição. */
export function MatchEx({ ex, lang, disabled, onSubmit }: { ex: Ex; lang: Language; disabled: boolean; onSubmit: (i: SubmitInfo) => void }) {
  // Coluna da direita em outra ordem, sempre a mesma para a mesma aula.
  const right = useMemo(() => {
    const k = 1 + (ex.id.length % Math.max(1, ex.pairs.length - 1))
    return [...ex.pairs.slice(k), ...ex.pairs.slice(0, k)].reverse().map((p) => p.translation)
  }, [ex])
  const [term, setTerm] = useState<number | null>(null)
  const [done, setDone] = useState<number[]>([])
  const [used, setUsed] = useState<number[]>([])
  const [missed, setMissed] = useState<{ term: string; translation: string; picked: string }[]>([])

  function pick(j: number) {
    if (term === null) return
    const p = ex.pairs[term]
    const ok = p.translation === right[j]
    const wrong = ok ? missed : [...missed, { ...p, picked: right[j] }]
    const all = [...done, term]
    // Errou: a palavra fecha junto com a tradução certa dela, para não virar tentativa e erro.
    const slot = ok ? j : right.findIndex((t, k) => t === p.translation && !used.includes(k))
    setMissed(wrong)
    setDone(all)
    setUsed([...used, slot])
    setTerm(null)
    if (all.length === ex.pairs.length) {
      const show = (wrong.length ? wrong : ex.pairs).map((x) => `${x.term} = ${x.translation}`).join(' · ')
      onSubmit({ given: wrong.length ? wrong.map((x) => `${x.term} = ${x.picked}`).join(' · ') : 'todos os pares', correct: !wrong.length, expected: show, missed: wrong })
    }
  }

  return (
    <Card>
      <p className="mb-5 ask">{ex.prompt}</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="grid gap-2">
          {ex.pairs.map((p, i) => (
            <button key={p.term} type="button" className={`choice ${missed.some((m) => m.term === p.term) ? 'choice-err' : done.includes(i) ? 'choice-ok' : term === i ? 'is-on' : ''}`} lang={lang} aria-pressed={term === i} disabled={disabled || done.includes(i)}
              onClick={() => { setTerm(i); speak(p.term, lang, 1) }}>{p.term}</button>
          ))}
        </div>
        <div className="grid gap-2">
          {right.map((t, j) => (
            <button key={`${t}-${j}`} type="button" className={`choice ${used.includes(j) ? (missed.some((m) => m.translation === t) ? 'choice-err' : 'choice-ok') : ''}`} disabled={disabled || used.includes(j)} onClick={() => pick(j)}>{t}</button>
          ))}
        </div>
      </div>
      <p className="text-sm muted mt-2" role="status">{missed.length && term === null && !disabled ? `“${missed[missed.length - 1].term}” quer dizer “${missed[missed.length - 1].translation}”.` : term === null && !disabled ? 'Toque em uma palavra.' : ''}</p>
    </Card>
  )
}
