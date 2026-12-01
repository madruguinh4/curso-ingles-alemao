import { useEffect, useState } from 'react'
import { Volume2, Turtle } from '../icons'
import type { Exercise, Language } from '../../lib/types'
import type { SubmitInfo } from './ExerciseRunner'
import { speak } from '../../lib/tts'
import { useVoice } from '../Say'
import { Coach } from '../mascots/Coach'
import { Button, Card } from '../ui'

type Ex = Extract<Exercise, { type: 'listen' }>

/** Só áudio: ouvir antes de ler. O texto aparece depois da resposta (ou se o aparelho não tem voz). */
export function ListenEx({ ex, lang, disabled, onSubmit }: { ex: Ex; lang: Language; disabled: boolean; onSubmit: (i: SubmitInfo) => void }) {
  const has = useVoice(lang)
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => { if (has) void speak(ex.text, lang, ex.rate) }, [has, ex, lang])
  return (
    <Card>
      <div className="mb-3"><Coach who="lu" size={84}>{has === false ? 'Seu aparelho não tem voz neste idioma. Leia e responda.' : 'O que você ouviu?'}</Coach></div>
      {has && (
        <div className="flex gap-2 mb-3">
          <Button size="sm" variant="secondary" icon={<Volume2 size={16} />} onClick={() => speak(ex.text, lang, ex.rate)}>Ouvir</Button>
          <Button size="sm" variant="secondary" icon={<Turtle size={16} />} onClick={() => speak(ex.text, lang, 0.65)}>Devagar</Button>
        </div>
      )}
      {(has === false || disabled) && <p className="text-lg font-semibold mb-3" lang={lang}>{ex.text}</p>}
      <div className="grid gap-2">
        {ex.options.map((o, i) => (
          <button key={o} type="button" className={`choice ${picked === null ? '' : i === ex.answer ? 'choice-ok' : i === picked ? 'choice-err' : ''}`} disabled={disabled} aria-pressed={picked === i}
            onClick={() => { setPicked(i); onSubmit({ given: o, correct: i === ex.answer, expected: ex.options[ex.answer] }) }}>{o}</button>
        ))}
      </div>
    </Card>
  )
}
