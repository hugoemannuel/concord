import { useEffect, useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { ChevronRightIcon, PlusIcon } from '../../../../shared/ui/icons'
import type { Bot } from '../../api/bots'
import { serverCountText } from '../../lib/listingView'
import { useBotsPageStore } from '../../store/botsPageStore'
import { useMyBotsStore } from '../../store/myBotsStore'
import { BotStatusChip } from '../BotBadges'
import BotHeading from '../BotHeading'
import LoadGate from '../LoadGate'
import CreateBotForm from './CreateBotForm'

function BotRow({ bot }: { bot: Bot }): React.JSX.Element {
  return (
    <li>
      <button
        type="button"
        onClick={() => useBotsPageStore.getState().openBot(bot.id)}
        className="focus-ring block w-full cursor-pointer rounded-lg border border-subtle bg-surface p-3 text-left transition-colors hover:bg-fg/5"
      >
        <BotHeading bot={bot} line={bot.description || serverCountText(bot.server_count)}>
          <BotStatusChip bot={bot} />
          <ChevronRightIcon size={16} className="shrink-0 text-faint" />
        </BotHeading>
      </button>
    </li>
  )
}

function BotList({ bots }: { bots: Bot[] }): React.JSX.Element {
  const [creating, setCreating] = useState(false)
  if (creating || bots.length === 0) {
    return <CreateBotForm first={bots.length === 0} onCancel={bots.length ? () => setCreating(false) : undefined} />
  }
  return (
    <div className="flex flex-col gap-4">
      <Button icon={PlusIcon} className="self-start" onClick={() => setCreating(true)}>
        Criar bot
      </Button>
      <ul className="flex flex-col gap-2">
        {bots.map((b) => (
          <BotRow key={b.id} bot={b} />
        ))}
      </ul>
    </div>
  )
}

/** Meus bots: a lista e o criar. Sem nenhum, já abre o criar. */
export default function MyBotsTab(): React.JSX.Element {
  const bots = useMyBotsStore((s) => s.bots)
  const failed = useMyBotsStore((s) => s.failed)
  const load = useMyBotsStore((s) => s.load)
  useEffect(() => void load(), [load])
  return (
    <LoadGate
      state={{ data: bots, failed, reload: () => void load() }}
      failedText="Não foi possível carregar os seus bots."
    >
      {(list) => <BotList bots={list} />}
    </LoadGate>
  )
}
