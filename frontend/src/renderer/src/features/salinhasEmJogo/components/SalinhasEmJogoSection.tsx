import { useEffect, useState } from 'react'
import Switch from '../../../shared/ui/Switch'
import { CheckIcon } from '../../../shared/ui/icons'
import { showToast } from '../../../shared/store/toastStore'
import { useServerStore } from '../../servers/store/serverStore'
import { fetchOptIn, saveOptIn } from '../api/salinhas'
import { errorText } from '../lib/errorText'

const SWITCH_LABEL = 'Participar de Salinhas em Jogo'

/** A opção (sem dados: recebe tudo por props). enabled null = carregando. */
export function SalinhasEmJogoView({
  enabled,
  saving,
  onChange
}: {
  enabled: boolean | null
  saving: boolean
  onChange: (on: boolean) => void
}): React.JSX.Element {
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <div className="flex items-start justify-between gap-4 rounded-lg border border-subtle bg-surface p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-ds-md font-semibold text-strong">{SWITCH_LABEL}</h3>
          <p className="text-ds-sm text-secondary">
            Os membros podem publicar vagas e desafios para outros servidores, e as partidas dos outros aparecem para eles.
          </p>
        </div>
        <Switch checked={enabled ?? true} label={SWITCH_LABEL} disabled={enabled === null || saving} onChange={onChange} />
      </div>
      {enabled === false ? (
        <div role="status" className="flex flex-col gap-1 rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-3 text-ds-sm text-normal">
          <strong className="text-warning">Fora de Salinhas em Jogo.</strong>
          <span>As partidas já publicadas por aqui saem do painel e quem confirmou presença recebe um aviso do Salinha Bot.</span>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5 text-ds-sm text-secondary">
          <li className="flex items-start gap-2.5">
            <CheckIcon size={16} className="mt-0.5 shrink-0 text-success" />
            Quem aceita uma vaga ou um duelo daqui entra como convidado só na call da partida, sem virar membro.
          </li>
          <li className="flex items-start gap-2.5">
            <CheckIcon size={16} className="mt-0.5 shrink-0 text-success" />
            O acesso do convidado acaba sozinho no fim da partida.
          </li>
        </ul>
      )}
      <p className="text-ds-xs text-muted">Só quem tem a permissão Gerenciar servidor muda essa opção. Ela já vem ligada em todos os servidores.</p>
    </div>
  )
}

/** Seção "Salinhas em Jogo" das configurações do servidor (Gerenciar servidor). */
function SalinhasEmJogoSection(): React.JSX.Element {
  const serverId = useServerStore((s) => s.currentServer?.id)
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!serverId) return
    let alive = true
    fetchOptIn(serverId)
      .then((v) => alive && setEnabled(v.enabled))
      .catch((err) => console.error('[salinhas] opção:', err))
    return () => {
      alive = false
    }
  }, [serverId])

  if (!serverId) return <p className="text-ds-sm text-muted">Abra um servidor primeiro.</p>

  const change = (next: boolean): void => {
    const before = enabled
    setEnabled(next)
    setSaving(true)
    saveOptIn(serverId, next)
      .catch((err: unknown) => {
        setEnabled(before)
        showToast.error(errorText(err, 'Não deu para salvar.'))
      })
      .finally(() => setSaving(false))
  }

  return <SalinhasEmJogoView enabled={enabled} saving={saving} onChange={change} />
}

export default SalinhasEmJogoSection
