import { useState } from 'react'
import { Cloud, CloudUpload } from 'lucide-react'
import { choose, cloudConfigured, cloudEmail, enterCode, leave, sendCode, sync, type SyncResult } from '../lib/cloud'
import { Button, Card, Notice } from './ui'

const SAID: Record<Exclude<SyncResult, 'conflict'>, string> = { sent: 'Cópia enviada.', same: 'Já está tudo na nuvem.', restored: 'Progresso da nuvem restaurado neste aparelho.' }

/** Cópia na nuvem (Configurações): opcional, com código por e-mail. */
export function CloudCard() {
  const [email, setEmail] = useState(cloudEmail())
  const [typed, setTyped] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string>()
  const [error, setError] = useState<string>()
  const [conflict, setConflict] = useState(false)
  if (!cloudConfigured()) return null

  async function run(job: () => Promise<void>) {
    setBusy(true); setError(undefined); setMsg(undefined)
    try { await job() } catch (e) { setError((e as Error).message) }
    setBusy(false)
    setEmail(cloudEmail())
  }
  const settle = (r: SyncResult) => { setConflict(r === 'conflict'); if (r !== 'conflict') setMsg(SAID[r]) }

  return (
    <Card>
      <h2 className="font-semibold mb-1 flex items-center gap-2"><Cloud size={18} aria-hidden="true" /> Cópia na nuvem</h2>
      <p className="text-sm muted mb-3">Guarda seu progresso fora do aparelho. Você entra com um código enviado por e-mail, sem senha.</p>
      {!email ? (
        <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); void run(step === 'email' ? async () => { await sendCode(typed.trim()); setStep('code') } : async () => { await enterCode(typed.trim(), code); setCode(''); setStep('email'); settle(await sync()) }) }}>
          {step === 'email'
            ? <input className="input" type="email" autoComplete="email" required placeholder="Seu e-mail" aria-label="Seu e-mail" value={typed} onChange={(e) => setTyped(e.target.value)} />
            : <><p className="text-sm">Enviei um código para <b>{typed}</b>.</p><input className="input" inputMode="numeric" autoComplete="one-time-code" required placeholder="Código" aria-label="Código do e-mail" value={code} onChange={(e) => setCode(e.target.value)} autoFocus /></>}
          <Button type="submit" block disabled={busy}>{step === 'email' ? 'Enviar código' : 'Entrar'}</Button>
          {step === 'code' && <Button variant="ghost" block onClick={() => setStep('email')}>Trocar e-mail</Button>}
        </form>
      ) : (
        <div className="grid gap-2">
          <p className="text-sm">Conectado como <b>{email}</b>. A cópia sobe sozinha depois de estudar.</p>
          {!conflict && <Button block disabled={busy} icon={<CloudUpload size={18} />} onClick={() => run(async () => settle(await sync()))}>Sincronizar agora</Button>}
          <Button variant="ghost" block disabled={busy} onClick={() => run(async () => { await leave(); setConflict(false) })}>Sair</Button>
        </div>
      )}
      {conflict && email && (
        <div className="mt-3 grid gap-2">
          <Notice kind="warn">Este aparelho e a nuvem têm progressos diferentes. Qual vale? O outro será substituído. Na dúvida, baixe antes uma cópia deste aparelho.</Notice>
          <Button variant="secondary" block disabled={busy} onClick={() => run(async () => settle(await choose('device')))}>Vale o deste aparelho</Button>
          <Button variant="secondary" block disabled={busy} onClick={() => run(async () => settle(await choose('cloud')))}>Vale o da nuvem</Button>
        </div>
      )}
      <div role="status" className="mt-2">{msg && <Notice kind="ok">{msg}</Notice>}{error && <Notice kind="warn">{error}</Notice>}</div>
    </Card>
  )
}
