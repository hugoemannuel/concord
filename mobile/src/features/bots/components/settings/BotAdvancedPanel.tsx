import { useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import type { Bot } from '../../api/bots'
import { orToast } from '../../lib/botErrors'
import { serverCountText } from '../../lib/listingView'
import { useMyBotsStore } from '../../store/myBotsStore'
import { CopyBox } from '../CopyBox'
import { DevDocsLink } from '../DevDocsLink'
import { Panel } from '../Panel'
import { BotTokenPanel } from './BotTokenPanel'
import { InteractionsPanel } from './InteractionsPanel'

function DeleteBot({ bot, onDeleted }: { bot: Bot; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false)
  const remove = async (): Promise<void> => {
    if (!(await orToast(() => useMyBotsStore.getState().remove(bot.id)))) return
    showToast('Bot apagado.')
    onDeleted()
  }
  return (
    <Panel title="Apagar bot">
      <Button title={`Apagar ${bot.name}`} variant="danger" onPress={() => setAsking(true)} />
      {asking ? (
        <ConfirmSheet title={`Apagar ${bot.name}`} confirmLabel="Apagar bot" onClose={() => setAsking(false)} onConfirm={remove}>
          {serverCountText(bot.server_count)}. Ele sai de todos, o token para de valer e não dá para desfazer. As mensagens que ele mandou continuam, sem o nome dele.
        </ConfirmSheet>
      ) : null}
    </Panel>
  )
}

/** Token, id, endereço HTTP e apagar: o que só interessa a quem programa, e o fim. */
export function BotAdvancedPanel({ bot, onDeleted }: { bot: Bot; onDeleted: () => void }) {
  return (
    <>
      <BotTokenPanel bot={bot} />
      <Panel title="Id do bot" hint="Usado pela API.">
        <DevDocsLink page="api" title="Ver a documentação" />
        <CopyBox label="Id do bot" value={bot.id} copyLabel="Copiar id" />
      </Panel>
      <InteractionsPanel bot={bot} />
      <DeleteBot bot={bot} onDeleted={onDeleted} />
    </>
  )
}
