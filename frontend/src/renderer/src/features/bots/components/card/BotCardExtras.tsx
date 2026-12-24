import router from '../../../../app/router'
import Button from '../../../../shared/ui/Button'
import { CheckIcon, PlusIcon } from '../../../../shared/ui/icons'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { useAuthStore } from '../../../auth/store/authStore'
import { listBotCommands, type CardCommand } from '../../api/channelCommands'
import { getBot, type PublicBot } from '../../api/bots'
import { useLoad } from '../../hooks/useLoad'
import { channelIdFromPath } from '../../lib/channelPath'
import { useAddBotStore } from '../../store/addBotStore'

const MAX_COMMANDS = 8

function Commands({ commands }: { commands: CardCommand[] }): React.JSX.Element | null {
  if (commands.length === 0) return null
  const rest = commands.length - MAX_COMMANDS
  return (
    <div>
      <SectionHeader as="p" className="mb-1">
        Comandos
      </SectionHeader>
      <ul className="flex flex-wrap gap-1">
        {commands.slice(0, MAX_COMMANDS).map((c) => (
          <li
            key={c.name}
            title={c.description}
            className="max-w-full truncate rounded bg-fg/10 px-1.5 py-0.5 font-mono text-ds-xs text-normal"
          >
            /{c.name}
          </li>
        ))}
        {rest > 0 && <li className="px-1 py-0.5 text-ds-xs text-muted">e mais {rest}</li>}
      </ul>
    </div>
  )
}

/** Público, qualquer um adiciona; privado, só o dono. */
export const canAdd = (bot: PublicBot, meId: string | undefined): boolean =>
  bot.visibility === 'public' || (Boolean(meId) && bot.owner?.id === meId)

export function BotCardView({
  bot,
  commands,
  addable,
  onAdd
}: {
  bot: PublicBot
  commands: CardCommand[]
  addable: boolean
  onAdd: () => void
}): React.JSX.Element {
  return (
    <div className="mt-3 flex flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-lg bg-input p-3">
        <div>
          <SectionHeader as="p" className="mb-1">
            Criado por
          </SectionHeader>
          <p className="break-words text-ds-xs text-normal">{bot.owner?.display_name ?? 'Conta apagada'}</p>
        </div>
        {bot.verified ? (
          <p className="flex items-center gap-1.5 text-ds-xs text-success">
            <CheckIcon size={16} className="shrink-0" /> Verificado pelo time da Salinha
          </p>
        ) : (
          <p className="text-ds-xs text-muted">O time da Salinha não conferiu este bot.</p>
        )}
        <Commands commands={commands} />
      </div>
      {addable && (
        <Button size="sm" variant="secondary" icon={PlusIcon} className="w-full max-sm:min-h-10" onClick={onAdd}>
          Adicionar ao servidor
        </Button>
      )}
    </div>
  )
}

/** No cartão de perfil de um bot da comunidade: dono, selo, comandos e adicionar. */
export default function BotCardExtras({
  botId,
  close
}: {
  botId: string
  close: () => void
}): React.JSX.Element | null {
  const meId = useAuthStore((s) => s.user?.id)
  // O cartão fecha ao navegar: ler uma vez basta.
  const channelId = channelIdFromPath(router.state.location.pathname)
  const bot = useLoad(botId, () => getBot(botId))
  const commands = useLoad(channelId && `${channelId}:${botId}`, () => listBotCommands(channelId ?? '', botId))
  // Privado e de outro lugar, ou sem rede: o cartão fica com o que já tem.
  if (!bot.data) return null
  const add = (): void => {
    close()
    useAddBotStore.getState().open(botId)
  }
  return <BotCardView bot={bot.data} commands={commands.data ?? []} addable={canAdd(bot.data, meId)} onAdd={add} />
}
