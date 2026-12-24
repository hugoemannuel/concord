import { useEffect, type ComponentType } from 'react'
import Button from '../../../../shared/ui/Button'
import { ArrowLeftIcon } from '../../../../shared/ui/icons'
import { TabBar } from '../../../../shared/ui/TabBar'
import type { Bot } from '../../api/bots'
import { useBotsPageStore, type BotTab } from '../../store/botsPageStore'
import { useMyBotsStore } from '../../store/myBotsStore'
import { BotStatusChip } from '../BotBadges'
import BotHeading from '../BotHeading'
import LoadGate from '../LoadGate'
import QuickStart from '../quickstart/QuickStart'
import AccessTab from './AccessTab'
import AdvancedTab from './AdvancedTab'
import BotProfileTab from './BotProfileTab'

const TABS: { id: BotTab; label: string; View: ComponentType<{ bot: Bot }> }[] = [
  { id: 'comecar', label: 'Começar', View: QuickStart },
  { id: 'perfil', label: 'Perfil', View: BotProfileTab },
  { id: 'acesso', label: 'Acesso', View: AccessTab },
  { id: 'avancado', label: 'Avançado', View: AdvancedTab }
]
const PANEL_ID = 'bot-ficha'
const tabId = (id: string): string => `bot-aba-${id}`

function BotTabs({ bot }: { bot: Bot }): React.JSX.Element {
  const tab = useBotsPageStore((s) => s.tab)
  const setTab = useBotsPageStore((s) => s.setTab)
  const { View } = TABS.find((t) => t.id === tab) ?? TABS[0]
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <BotHeading bot={bot} size={56}>
        <BotStatusChip bot={bot} />
      </BotHeading>
      {bot.suspended && (
        <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-ds-sm text-danger">
          O time da Salinha parou este bot. Ele não se conecta nem aparece para os outros.
        </p>
      )}
      <div className="min-w-0">
        <TabBar
          tabs={TABS}
          active={tab}
          onSelect={(id) => setTab(id as BotTab)}
          panelId={PANEL_ID}
          tabId={tabId}
          label={`Bot ${bot.name}`}
        />
        <div id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(tab)} className="pt-5">
          <View bot={bot} />
        </div>
      </div>
    </div>
  )
}

/** A ficha de um bot meu: começo rápido, perfil, acesso e avançado. */
export default function BotDetail({ botId }: { botId: string }): React.JSX.Element {
  const bot = useMyBotsStore((s) => s.bots?.find((b) => b.id === botId) ?? null)
  const failed = useMyBotsStore((s) => s.failed)
  const load = useMyBotsStore((s) => s.load)
  const close = useBotsPageStore((s) => s.close)
  const missing = useMyBotsStore((s) => s.bots !== null && !s.bots.some((b) => b.id === botId))

  useEffect(() => {
    if (!useMyBotsStore.getState().bots) void load()
    // Fechou as Configurações com a ficha aberta: o token não fica guardado.
    return () => useMyBotsStore.getState().forgetToken(botId)
  }, [botId, load])
  // Apagado (aqui ou em outro aparelho): volta para a lista.
  useEffect(() => {
    if (missing) close()
  }, [missing, close])

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Button variant="ghost" size="sm" icon={ArrowLeftIcon} className="self-start max-sm:min-h-10" onClick={close}>
        Meus bots
      </Button>
      <LoadGate state={{ data: bot, failed, reload: () => void load() }} failedText="Não foi possível abrir este bot.">
        {(b) => <BotTabs bot={b} />}
      </LoadGate>
    </div>
  )
}
