import { useEffect, useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import { Banner } from '../../../../shared/ui/Banner'
import { TabStrip } from '../../../team/components/kit/TabStrip'
import type { Bot } from '../../api/bots'
import { UNSAVED_TEXT, useBackGuard } from '../../hooks/useBackGuard'
import { useMyBot } from '../../hooks/useMyBot'
import { useMyBotsStore } from '../../store/myBotsStore'
import { BotHeading, BotStatusChip } from '../BotHeading'
import { BotScreenFrame } from '../BotScreenFrame'
import { LoadGate } from '../LoadGate'
import { QuickStart, type QuickStartProps } from '../quickstart/QuickStart'
import { BotAccessPanel } from './BotAccessPanel'
import { BotAdvancedPanel } from './BotAdvancedPanel'
import { BotProfilePanel } from './BotProfilePanel'

const TABS = [
  { id: 'comecar', label: 'Começar' },
  { id: 'perfil', label: 'Perfil' },
  { id: 'acesso', label: 'Acesso' },
  { id: 'avancado', label: 'Avançado' }
] as const
type BotTab = (typeof TABS)[number]['id']

interface MyBotScreenProps extends Pick<QuickStartProps, 'onRules'> {
  botId: string
  onBack: () => void
  /** Adicionar a um servidor meu; null = escolhe na tela de adicionar. */
  onAdd: (serverId: string | null) => void
}

function BotTabs({ bot, onBack, onAdd, onRules, onDirty, onTab }: Omit<MyBotScreenProps, 'botId'> & { bot: Bot; onDirty: (dirty: boolean) => void; onTab: (go: () => void) => void }) {
  const [tab, setTab] = useState<BotTab>('comecar')
  return (
    <>
      <TabStrip bleed label={`Bot ${bot.name}`} tabs={TABS} active={tab} onSelect={(id) => onTab(() => setTab(id))} />
      {tab === 'comecar' ? <QuickStart bot={bot} onAdd={onAdd} onRules={onRules} /> : null}
      {tab === 'perfil' ? <BotProfilePanel bot={bot} onDirty={onDirty} /> : null}
      {tab === 'acesso' ? <BotAccessPanel bot={bot} onAdd={() => onAdd(null)} /> : null}
      {tab === 'avancado' ? <BotAdvancedPanel bot={bot} onDeleted={onBack} /> : null}
    </>
  )
}

/** A ficha de um bot meu: começo rápido, perfil, acesso e avançado. */
export function MyBotScreen({ botId, onBack, onAdd, onRules }: MyBotScreenProps) {
  const state = useMyBot(botId)
  const [dirty, setDirty] = useState(false)
  const back = useBackGuard(dirty, onBack, dirty)
  // Saiu da ficha: o token recém-criado não fica na memória.
  useEffect(() => () => useMyBotsStore.getState().forgetToken(botId), [botId])
  const leaveTab = (go: () => void): void => (dirty ? showToast(UNSAVED_TEXT, 'error') : go())
  return (
    <BotScreenFrame title={state.data?.name ?? 'Bot'} onBack={back}>
      <LoadGate state={state} failedText="Não foi possível abrir este bot.">
        {(bot) => (
          <>
            <BotHeading bot={bot} size={56}>
              <BotStatusChip bot={bot} />
            </BotHeading>
            {bot.suspended ? <Banner message="O time da Salinha parou este bot. Ele não se conecta nem aparece para os outros." /> : null}
            <BotTabs bot={bot} onBack={onBack} onAdd={onAdd} onRules={onRules} onDirty={setDirty} onTab={leaveTab} />
          </>
        )}
      </LoadGate>
    </BotScreenFrame>
  )
}
