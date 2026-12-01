import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ChevronRight } from '../components/icons'
import { LANGUAGE_NAMES, type Language } from '../lib/types'
import { Notice, Spinner } from '../components/ui'
import { startLanguage, useEnrollments } from '../state/useEnrollments'
import { BackupRestore } from '../components/Backup'
import { Scene } from '../components/Scene'

// Sem cadastro: a primeira tela é a escolha do idioma, e um toque abre a
// primeira aula. Nome, voz e lembretes ficam opcionais em Configurações.

export function Welcome() {
  const enrollments = useEnrollments()
  const nav = useNavigate()
  const [error, setError] = useState<string>()
  if (!enrollments) return <Spinner />
  if (enrollments.length) return <Navigate to="/" replace />

  async function pick(lang: Language) {
    try {
      await startLanguage(lang)
      nav('/', { replace: true })
    } catch (err) {
      setError(`Não consegui salvar neste navegador (${(err as Error).message}). Em modo privado ou com armazenamento bloqueado, o app não funciona.`)
    }
  }

  return (
    <main className="mx-auto max-w-md min-h-screen flex flex-col">
      <Scene unit={2} crew mood="cheer" height={430} className="grow">
        <h1 className="text-4xl leading-none">O que você quer aprender?</h1>
        <p className="mt-3 text-lg leading-snug">Aulas curtas, do zero, no seu ritmo — com uma turma que ajuda em cada passo.</p>
      </Scene>
      <div className="px-5 pt-5 pb-8">
      {error && <div className="mb-3"><Notice kind="warn">{error}</Notice></div>}
      <div className="grid gap-3">
        {(['en', 'de'] as Language[]).map((l) => (
          <button key={l} type="button" className="lang-pick" data-lang={l} onClick={() => pick(l)}>
            <span className="lang-code">{l.toUpperCase()}</span>
            <span className="grow text-xl font-bold">{LANGUAGE_NAMES[l]}</span>
            <ChevronRight size={24} />
          </button>
        ))}
      </div>
      <p className="text-xs muted text-center mt-3">Sem cadastro. Seu progresso fica salvo neste aparelho.</p>
      <div className="mt-2 text-center"><BackupRestore label="Já estudava em outro aparelho? Restaurar cópia" onDone={() => nav('/', { replace: true })} /></div>
      </div>
    </main>
  )
}
