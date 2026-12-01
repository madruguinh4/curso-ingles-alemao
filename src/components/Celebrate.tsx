import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { isMilestone, praise } from '../lib/streak'
import { playFinale, playHit } from '../lib/sfx'
import { Mascot, MASCOT_ORDER } from './mascots/Mascots'
import { Button } from './ui'

const COLORS = ['#f59e0b', '#22c55e', '#38bdf8', '#f43f5e', '#a78bfa', '#facc15']

/** Papel picado, uma vez só. Some sozinho; parado para quem desativou animações. */
function Confetti({ pieces }: { pieces: number }) {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: pieces }, (_, i) => (
        <i key={i} style={{
          '--x': `${(i * 61) % 100}%`, '--d': `${((i * 37) % 90) / 100}s`, '--t': `${2 + ((i * 53) % 120) / 100}s`,
          '--sway': `${((i * 29) % 120) - 60}px`, '--r': `${(i * 97) % 720}deg`, '--c': COLORS[i % COLORS.length],
        } as CSSProperties} />
      ))}
    </div>
  )
}

/** Acertou: painel que sobe no rodapé, com o Zeca e o botão de seguir ao alcance do polegar. */
export function HitSheet({ streak, children, actions }: { streak: number; children?: ReactNode; actions: ReactNode }) {
  const big = isMilestone(streak)
  useEffect(() => { playHit(streak) }, [streak])
  return (
    <>
      {/* Espaço para o painel não tapar o exercício. */}
      <div className="h-56" aria-hidden="true" />
      <div className={`hit-sheet ${big ? 'hit-big' : ''}`} role="status">
        {big && <Confetti pieces={28} />}
        <div className="mx-auto max-w-md grid gap-3">
          <div className="flex items-center gap-3">
            <Mascot id="zeca" mood="cheer" size={big ? 92 : 72} decorative className="shrink-0" />
            <div className="grow min-w-0">
              <p className={`font-extrabold leading-tight flex items-center gap-2 ${big ? 'text-2xl' : 'text-xl'}`}>
                <span className="hit-check"><Check size={18} strokeWidth={3.5} aria-hidden="true" /></span>{praise(streak)}
              </p>
              {children && <div className="text-sm mt-1">{children}</div>}
            </div>
          </div>
          {actions}
        </div>
      </div>
    </>
  )
}

export interface FinaleFacts { total: number; wrong: number; words: number; days: number }

/** Fim da lição: a tela inteira, com a turma toda. Fecha com um toque, Esc ou um dos botões. */
export function Finale({ title, facts, nextTo, onClose }: { title: string; facts: FinaleFacts; nextTo?: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const perfect = facts.total > 0 && facts.wrong === 0
  useEffect(() => {
    playFinale()
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    box.current?.focus()
    return () => { document.body.style.overflow = before }
  }, [])

  function keys(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { onClose(); return }
    if (e.key !== 'Tab') return
    // O foco não escapa para a tela de trás.
    const items = [...(box.current?.querySelectorAll<HTMLElement>('a, button') ?? [])]
    const edge = e.shiftKey ? items[0] : items[items.length - 1]
    if (document.activeElement === edge || document.activeElement === box.current) { e.preventDefault(); (e.shiftKey ? items[items.length - 1] : items[0])?.focus() }
  }

  return (
    <div ref={box} className="finale" role="dialog" aria-modal="true" aria-labelledby="finale-title" tabIndex={-1} onKeyDown={keys}>
      <Confetti pieces={perfect ? 110 : 70} />
      <div className="finale-in">
        <div className="finale-crew" aria-hidden="true">
          {MASCOT_ORDER.map((id, i) => (
            <span key={id} style={{ '--i': i } as CSSProperties}><Mascot id={id} mood="cheer" size={id === 'zeca' ? 104 : 76} decorative /></span>
          ))}
        </div>
        <h1 id="finale-title" className="finale-title">{perfect ? 'Lição perfeita!' : 'Lição concluída!'}</h1>
        <p className="text-lg font-semibold">{title}</p>
        <ul className="finale-facts">
          {facts.total > 0 && <li>{perfect ? `Você acertou as ${facts.total} de primeira.` : `Você acertou ${facts.total - facts.wrong} de ${facts.total} de primeira e corrigiu o resto.`}</li>}
          {facts.words > 0 && <li>{facts.words} palavras foram para a sua revisão.</li>}
          <li>{facts.days > 1 ? `${facts.days} dias seguidos de estudo.` : 'Hoje já conta no seu calendário.'}</li>
        </ul>
        <div className="grid gap-2 w-full">
          {nextTo && <Button to={nextTo} block icon={<ArrowRight size={18} />}>Próxima lição</Button>}
          <Button variant="secondary" block onClick={onClose}>{nextTo ? 'Ver o resumo' : 'Continuar'}</Button>
        </div>
      </div>
    </div>
  )
}
