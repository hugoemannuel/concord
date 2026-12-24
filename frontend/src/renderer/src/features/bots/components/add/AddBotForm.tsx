import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../../../shared/ui/Button'
import { AlertCircleIcon, CheckIcon, EyeIcon } from '../../../../shared/ui/icons'
import Switch from '../../../../shared/ui/Switch'
import { useServerSettingsStore } from '../../../servers/store/serverSettingsStore'
import { useSettingsStore } from '../../../settings/store/settingsStore'
import { installBot, type InstallTarget, type PublicBot } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { firstTarget, installPlan, type InstallPlan } from '../../lib/installPlan'
import { useAddBotStore } from '../../store/addBotStore'
import BotHeading from '../BotHeading'
import PermissionLines from '../PermissionLines'
import TargetList from './TargetList'

function UnverifiedNotice(): React.JSX.Element {
  return (
    <p className="flex gap-2 rounded-lg bg-warning/10 px-3 py-2 text-ds-sm text-warning">
      <AlertCircleIcon size={16} className="mt-0.5 shrink-0" />
      <span>O time da Salinha não conferiu este bot. Só adicione se você confia em quem criou.</span>
    </p>
  )
}

/** O aviso e o aceite de "lê as mensagens". */
function ReadsNotice({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }): React.JSX.Element {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 p-3">
      <EyeIcon size={20} className="mt-0.5 shrink-0 text-warning" />
      <div className="min-w-0 flex-1">
        <p className="text-ds-sm font-semibold text-strong">Lê as mensagens</p>
        <p className="text-ds-xs text-secondary">
          Tudo que for escrito nos canais que ele enxerga vai para quem fez o bot. Desligue para ele receber só os
          comandos e as mensagens que o mencionam; algumas funções podem parar.
        </p>
      </div>
      <Switch checked={checked} label="Deixar ler as mensagens" onChange={onChange} />
    </div>
  )
}

function Permissions({
  plan,
  off,
  onChange
}: {
  plan: InstallPlan
  off: number
  onChange: (off: number) => void
}): React.JSX.Element {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="bot-permissoes">
      <h3 id="bot-permissoes" className="text-ds-sm font-semibold text-strong">
        O que ele vai poder fazer
      </h3>
      {plan.offered.some((l) => l.name === 'ADMINISTRATOR') && (
        <p role="alert" className="flex gap-2 rounded-lg bg-danger/10 px-3 py-2 text-ds-sm text-danger">
          <AlertCircleIcon size={16} className="mt-0.5 shrink-0" />
          <span>
            Este bot pede Administrador: ele vai poder fazer tudo no servidor, até apagar canais e banir pessoas. Quase
            nenhum bot precisa disso.
          </span>
        </p>
      )}
      <PermissionLines lines={plan.offered} off={off} onChange={onChange} />
      {plan.missing.length > 0 && (
        <p className="text-ds-xs text-muted">
          Ele também pede {plan.missing.map((l) => l.label).join(', ')}, mas você não tem para dar.
        </p>
      )}
    </section>
  )
}

function Done({ bot, target }: { bot: PublicBot; target: InstallTarget }): React.JSX.Element {
  const navigate = useNavigate()
  const close = useAddBotStore((s) => s.close)
  const goToServer = (): void => {
    close()
    useSettingsStore.getState().close()
    useServerSettingsStore.getState().close()
    void navigate(`/servers/${target.id}`)
  }
  return (
    <div className="flex flex-col items-center gap-4 py-4 text-center" role="status">
      <span className="flex size-12 items-center justify-center rounded-full bg-success/15 text-success">
        <CheckIcon size={24} />
      </span>
      <p className="max-w-full break-words text-ds-md text-strong">
        <b>{bot.name}</b> já está em <b>{target.name}</b>.
      </p>
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        <Button autoFocus onClick={goToServer}>
          Ir para o servidor
        </Button>
        <Button variant="ghost" onClick={close}>
          Fechar
        </Button>
      </div>
    </div>
  )
}

/** Escolhe o servidor, mostra o que o bot vai poder fazer e adiciona. */
export default function AddBotForm({ bot, targets }: { bot: PublicBot; targets: InstallTarget[] }): React.JSX.Element {
  const wanted = useAddBotStore((s) => s.serverId)
  const [serverId, setServerId] = useState(() => firstTarget(targets, wanted))
  const [off, setOff] = useState(0)
  const [reads, setReads] = useState(true)
  const [done, setDone] = useState<InstallTarget | null>(null)
  const { busy, run } = useBusy()
  const target = targets.find((t) => t.id === serverId) ?? null
  const plan = installPlan(bot, target, off, reads)

  if (done) return <Done bot={bot} target={done} />
  const install = (): void => {
    if (!target) return
    void run(async () => {
      await installBot(target.id, bot.id, plan.input)
      setDone(target)
      useAddBotStore.getState().installed()
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <BotHeading bot={bot} size={56} />
      {bot.description && <p className="break-words text-ds-sm text-normal">{bot.description}</p>}
      {!bot.verified && <UnverifiedNotice />}
      {targets.length === 0 ? (
        <p className="rounded-lg border border-subtle px-4 py-6 text-center text-ds-sm text-muted">
          Você não gerencia nenhum servidor. Crie um ou mande o link deste bot a quem gerencia.
        </p>
      ) : (
        <TargetList targets={targets} value={serverId} onChange={setServerId} />
      )}
      {target && (
        <>
          {bot.reads_messages && <ReadsNotice checked={reads} onChange={setReads} />}
          <Permissions plan={plan} off={off} onChange={setOff} />
        </>
      )}
      <div className="flex flex-col gap-2 border-t border-subtle pt-4 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={() => useAddBotStore.getState().close()}>
          Cancelar
        </Button>
        <Button loading={busy} disabled={!target} onClick={install}>
          {target ? `Adicionar a ${target.name}` : 'Escolha um servidor'}
        </Button>
      </div>
    </div>
  )
}
