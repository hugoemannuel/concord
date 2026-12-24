import { useEffect, useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import { Banner } from '../../../../shared/ui/Banner'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import type { Bot } from '../../api/bots'
import { orToast } from '../../lib/botErrors'
import { serverCountText } from '../../lib/listingView'
import { useMyBotsStore } from '../../store/myBotsStore'
import { BotHeading, BotStatusChip } from '../BotHeading'
import { BotScreenFrame } from '../BotScreenFrame'
import { ComputerNote } from '../ComputerNote'
import { LoadGate } from '../LoadGate'
import { BotAccessPanel } from './BotAccessPanel'
import { BotProfilePanel } from './BotProfilePanel'
import { BotTokenPanel } from './BotTokenPanel'

function DeleteBot({ bot, onDeleted }: { bot: Bot; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false)
  const remove = async (): Promise<void> => {
    if (!(await orToast(() => useMyBotsStore.getState().remove(bot.id)))) return
    showToast('Bot apagado.')
    onDeleted()
  }
  return (
    <>
      <Button title="Apagar bot" variant="danger" onPress={() => setAsking(true)} />
      {asking ? (
        <ConfirmSheet title={`Apagar ${bot.name}`} confirmLabel="Apagar bot" onClose={() => setAsking(false)} onConfirm={remove}>
          {serverCountText(bot.server_count)}. Ele sai de todos, o token para de valer e não dá para desfazer. As mensagens que ele mandou continuam, sem o nome dele.
        </ConfirmSheet>
      ) : null}
    </>
  )
}

interface MyBotScreenProps {
  botId: string
  onBack: () => void
  /** "Adicionar a um servidor meu". */
  onAdd: () => void
}

/** A ficha de um bot meu: perfil, link, o que ele pede, token e apagar. */
export function MyBotScreen({ botId, onBack, onAdd }: MyBotScreenProps) {
  const { bots, failed, load } = useMyBotsStore()
  const bot = bots?.find((b) => b.id === botId) ?? null
  // Acabou de criar: o token, que só aparece agora, vem no topo. Depois, ele fica junto do botão que gera outro.
  const [justCreated] = useState(() => Boolean(useMyBotsStore.getState().tokens[botId]))
  useEffect(() => {
    if (!useMyBotsStore.getState().bots) void load()
    // Saiu da ficha: o token recém-criado não fica na memória.
    return () => useMyBotsStore.getState().forgetToken(botId)
  }, [load, botId])
  // A lista chegou e ele não está nela: apagado em outro aparelho, ou não é meu.
  const missing = bots !== null && !bot
  return (
    <BotScreenFrame title={bot?.name ?? 'Bot'} onBack={onBack}>
      <LoadGate state={{ data: bot, failed: failed || missing, reload: () => void load() }} failedText="Não foi possível abrir este bot.">
        {(b) => (
          <>
            <BotHeading bot={b} size={56}>
              <BotStatusChip bot={b} />
            </BotHeading>
            {b.suspended ? <Banner message="O time da Salinha parou este bot. Ele não se conecta nem aparece para os outros." /> : null}
            {justCreated ? <BotTokenPanel bot={b} /> : null}
            <ComputerNote>Para dizer o que ele faz (regras, IA ou código), mudar o banner ou pedir a vitrine, abra este bot no computador ou na web, em Configurações, Bots e API:</ComputerNote>
            <BotProfilePanel bot={b} />
            <BotAccessPanel bot={b} onAdd={onAdd} />
            {justCreated ? null : <BotTokenPanel bot={b} />}
            <DeleteBot bot={b} onDeleted={onBack} />
          </>
        )}
      </LoadGate>
    </BotScreenFrame>
  )
}
