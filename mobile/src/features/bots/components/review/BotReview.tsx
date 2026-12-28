import { useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import { AskSheet } from '../../../team/components/kit/AskSheet'
import { ListPane } from '../../../team/components/kit/ListPane'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { TabStrip } from '../../../team/components/kit/TabStrip'
import { useLoad } from '../../../team/hooks/useLoad'
import { listPendingBots, reviewListing } from '../../api/botReview'
import { listDirectory, type Bot, type PublicBot } from '../../api/bots'
import { botErrorText } from '../../lib/botErrors'
import { BotReviewCard, type BotDecision } from './BotReviewCard'

type Tab = 'fila' | 'vitrine'
type AnyBot = Bot | PublicBot

const TABS: { id: Tab; label: string; empty: string }[] = [
  { id: 'fila', label: 'Esperando', empty: 'Nenhum bot esperando.' },
  { id: 'vitrine', label: 'Na vitrine', empty: 'Nenhum bot na vitrine.' }
]
const load = (tab: string): Promise<AnyBot[]> => (tab === 'fila' ? listPendingBots() : listDirectory(''))

const REASON = { label: 'Motivo', placeholder: 'O que o dono precisa mudar. Ele lê este texto.', max: 500 }

interface DecisionSheetProps {
  bot: AnyBot
  decision: BotDecision
  waiting: boolean
  onDone: () => void
  onClose: () => void
}

/** Aprovar pergunta; recusar (ou tirar) pede um motivo, que o dono lê. */
function DecisionSheet({ bot, decision, waiting, onDone, onClose }: DecisionSheetProps) {
  const approve = decision === 'approved'
  const rejectLabel = waiting ? 'Recusar' : 'Tirar da vitrine'
  const label = approve ? 'Aprovar' : rejectLabel
  const send = async (note: string): Promise<void> => {
    await reviewListing(bot.id, decision, note)
    showToast(approve ? 'Bot aprovado.' : 'O dono vai ver o motivo.')
    onDone()
  }
  return (
    <AskSheet
      title={label}
      subject={`${bot.name} (@${bot.username})`}
      submit={label}
      tone={approve ? 'primary' : 'danger'}
      note={approve ? undefined : REASON}
      onSubmit={send}
      errorText={botErrorText}
      onClose={onClose}
    />
  )
}

/** Área do time → Bots: aprovar ou recusar quem pediu a vitrine, e tirar de lá. */
export function BotReview() {
  const [tab, setTab] = useState(TABS[0])
  const [asking, setAsking] = useState<{ bot: AnyBot; decision: BotDecision } | null>(null)
  const { state, busy, reload } = useLoad(load, tab.id)
  const waiting = tab.id === 'fila'
  return (
    <>
      <TabStrip label="Quais bots" tabs={TABS} active={tab.id} onSelect={(id) => setTab(TABS.find((t) => t.id === id) ?? TABS[0])} />
      <ListPane
        items={state.status === 'ready' ? state.data : []}
        keyOf={(b) => b.id}
        renderItem={(bot) => <BotReviewCard bot={bot} waiting={waiting} onDecide={(decision) => setAsking({ bot, decision })} />}
        empty={
          <LoadPane state={state} onRetry={reload} failedText="Não foi possível carregar os bots.">
            {() => <Notice>{tab.empty}</Notice>}
          </LoadPane>
        }
        busy={busy}
        onReload={reload}
      />
      {asking ? <DecisionSheet {...asking} waiting={waiting} onDone={reload} onClose={() => setAsking(null)} /> : null}
    </>
  )
}
