import Button from '../../../../shared/ui/Button'
import { CheckIcon, PlusIcon } from '../../../../shared/ui/icons'
import type { Bot, InstallTarget } from '../../api/bots'
import type { Loaded } from '../../hooks/useLoad'
import { addBotLink } from '../../lib/addBotLink'
import { appWebOrigin } from '../../lib/devLinks'
import { useAddBotStore } from '../../store/addBotStore'
import CopyField from '../CopyField'
import LoadGate from '../LoadGate'

/** O servidor do começo rápido: o escolhido ou o primeiro em que o bot já está. */
export function chosenTarget(targets: InstallTarget[] | null, picked: string | null): InstallTarget | null {
  if (!targets) return null
  return targets.find((t) => t.id === picked) ?? targets.find((t) => t.installed) ?? targets[0] ?? null
}

function NoServer({ bot }: { bot: Bot }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-ds-sm text-muted">
        Você ainda não gerencia nenhum servidor. Crie um no botão + da barra de servidores
        {bot.visibility === 'public' ? ' ou mande este link a quem gerencia:' : '.'}
      </p>
      {bot.visibility === 'public' && (
        <CopyField label="Link para adicionar" value={addBotLink(bot.id, appWebOrigin())} copyLabel="Copiar link" />
      )}
    </div>
  )
}

/** Onde o bot vai ficar: escolhe o servidor e já o coloca lá. */
export default function ServerChooser({
  bot,
  targets,
  target,
  onPick
}: {
  bot: Bot
  targets: Loaded<InstallTarget[]>
  target: InstallTarget | null
  onPick: (serverId: string) => void
}): React.JSX.Element {
  return (
    <LoadGate state={targets} failedText="Não foi possível carregar os seus servidores.">
      {(list) =>
        target ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              aria-label="Servidor"
              value={target.id}
              onChange={(e) => onPick(e.target.value)}
              className="glass-input min-w-0 flex-1"
            >
              {list.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            {target.installed ? (
              <p role="status" className="flex min-h-10 items-center gap-1.5 text-ds-sm font-medium text-success">
                <CheckIcon size={16} /> Já está aqui
              </p>
            ) : (
              <Button
                icon={PlusIcon}
                className="shrink-0"
                onClick={() => useAddBotStore.getState().open(bot.id, target.id)}
              >
                Adicionar aqui
              </Button>
            )}
          </div>
        ) : (
          <NoServer bot={bot} />
        )
      }
    </LoadGate>
  )
}
