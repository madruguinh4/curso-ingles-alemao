import { useState } from 'react'
import type { Exercise, Language } from '../../lib/types'
import type { SubmitInfo } from './ExerciseRunner'
import { Coach } from '../mascots/Coach'
import { Say } from '../Say'
import { Card } from '../ui'

type Ex = Extract<Exercise, { type: 'chat' }>

/** Conversa com escolha: mais de uma resposta serve, e a réplica muda conforme o que a pessoa diz. */
export function ChatEx({ ex, lang, disabled, onSubmit }: { ex: Ex; lang: Language; disabled: boolean; onSubmit: (i: SubmitInfo) => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  const chosen = picked === null ? null : ex.options[picked]
  const bubble = (who: string, line: { text: string; translation: string }, right = false) => (
    <div className={`bubble ${right ? 'bubble-r' : 'bubble-l'}`}>
      <p className="text-xs muted mb-0.5">{who}</p>
      <p className="text-lg leading-snug" lang={lang}>{line.text} <Say text={line.text} lang={lang} /></p>
      <p className="text-sm muted">{line.translation}</p>
    </div>
  )
  return (
    <Card>
      <div className="mb-3"><Coach who="rafa" size={84}>O que você responde?</Coach></div>
      <div className="grid gap-2 mb-3">
        {bubble(ex.speaker, ex.line)}
        {chosen && bubble('Você', chosen, true)}
        {chosen && bubble(ex.speaker, chosen.reply)}
      </div>
      {!chosen && (
        <div className="grid gap-2">
          {ex.options.map((o, i) => (
            <button key={o.text} type="button" lang={lang} className="choice" disabled={disabled}
              onClick={() => { setPicked(i); onSubmit({ given: o.text, correct: o.ok, expected: ex.options.filter((x) => x.ok).map((x) => x.text).join(' ou ') }) }}>{o.text}</button>
          ))}
        </div>
      )}
    </Card>
  )
}
