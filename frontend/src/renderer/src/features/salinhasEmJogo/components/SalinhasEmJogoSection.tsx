import { useId } from 'react'
import Switch from '../../../shared/ui/Switch'
import { CheckIcon } from '../../../shared/ui/icons'
import { useServerStore } from '../../servers/store/serverStore'
import { useSalinhasSettings } from '../hooks/useSalinhasSettings'

const SWITCH_LABEL = 'Participar de partidas entre servidores'

/** O canal em que os convites de outros servidores aparecem. */
export interface InviteChannelField {
  /** "" = o padrão (o primeiro canal de texto). */
  value: string
  channels: { id: string; name: string }[]
  onChange: (id: string) => void
}

function InviteChannel({
  field,
  disabled
}: {
  field: InviteChannelField
  disabled: boolean
}): React.JSX.Element {
  const id = useId()
  return (
    <label htmlFor={id} className="flex flex-col gap-1.5">
      <span className="text-ds-xs font-bold uppercase tracking-wide text-secondary">
        Canal dos convites
      </span>
      <select
        id={id}
        className="glass-input"
        value={field.value}
        disabled={disabled}
        onChange={(e) => field.onChange(e.target.value)}
      >
        <option value="">Primeiro canal de texto (padrão)</option>
        {field.channels.map((c) => (
          <option key={c.id} value={c.id}>
            # {c.name}
          </option>
        ))}
      </select>
      <span className="text-ds-xs text-muted">
        Onde o Salinha Bot avisa quando outro servidor abre vagas ou lança um desafio.
      </span>
    </label>
  )
}

/** A opção (sem dados: recebe tudo por props). enabled null = carregando. */
export function SalinhasEmJogoView({
  enabled,
  saving,
  onChange,
  inviteChannel
}: {
  enabled: boolean | null
  saving: boolean
  onChange: (on: boolean) => void
  inviteChannel?: InviteChannelField
}): React.JSX.Element {
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <div className="flex items-start justify-between gap-4 rounded-lg border border-subtle bg-surface p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-ds-md font-semibold text-strong">{SWITCH_LABEL}</h3>
          <p className="text-ds-sm text-secondary">
            Os membros podem publicar vagas e desafios para outros servidores, e ver partidas da
            rede. Vagas só deste servidor continuam disponíveis mesmo com esta opção desligada.
          </p>
        </div>
        <Switch
          checked={enabled ?? true}
          label={SWITCH_LABEL}
          disabled={enabled === null || saving}
          onChange={onChange}
        />
      </div>
      {inviteChannel && enabled !== false && (
        <InviteChannel field={inviteChannel} disabled={enabled === null || saving} />
      )}
      {enabled === false ? (
        <div
          role="status"
          className="flex flex-col gap-1 rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-3 text-ds-sm text-normal"
        >
          <strong className="text-warning">Fora de Salinhas em Jogo.</strong>
          <span>
            As partidas da rede são canceladas e os avisos param. Vagas publicadas só neste servidor
            continuam disponíveis para os membros.
          </span>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5 text-ds-sm text-secondary">
          <li className="flex items-start gap-2.5">
            <CheckIcon size={16} className="mt-0.5 shrink-0 text-success" />
            Quem aceita uma vaga ou um duelo daqui entra como convidado só na call da partida, sem
            virar membro.
          </li>
          <li className="flex items-start gap-2.5">
            <CheckIcon size={16} className="mt-0.5 shrink-0 text-success" />O acesso do convidado
            acaba sozinho no fim da partida.
          </li>
          <li className="flex items-start gap-2.5">
            <CheckIcon size={16} className="mt-0.5 shrink-0 text-success" />
            Vagas de alcance “Só este servidor” aparecem apenas para os membros daqui e não marcam
            @all.
          </li>
        </ul>
      )}
      <p className="text-ds-xs text-muted">
        Só quem tem a permissão Gerenciar servidor muda essa opção. Ela já vem ligada em todos os
        servidores.
      </p>
    </div>
  )
}

/** Seção "Salinhas em Jogo" das configurações do servidor (Gerenciar servidor). */
function SalinhasEmJogoSection(): React.JSX.Element {
  const serverId = useServerStore((s) => s.currentServer?.id)
  const channels = useServerStore((s) => s.channels)
  const { settings, saving, save } = useSalinhasSettings(serverId)
  if (!serverId) return <p className="text-ds-sm text-muted">Abra um servidor primeiro.</p>
  const text = channels.filter((c) => c.type === 'text' && !c.is_system)
  return (
    <SalinhasEmJogoView
      enabled={settings?.enabled ?? null}
      saving={saving}
      onChange={(on) => save({ enabled: on })}
      inviteChannel={{
        value: settings?.post_channel_id ?? '',
        channels: text,
        onChange: (id) => save({ post_channel_id: id })
      }}
    />
  )
}

export default SalinhasEmJogoSection
