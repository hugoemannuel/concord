import Modal from '../../../../shared/ui/Modal'
import { getBot, type PublicBot } from '../../api/bots'
import { useBotLinkClicks } from '../../hooks/useBotLinkClicks'
import { useInstallTargets } from '../../hooks/useInstallTargets'
import { useLoad } from '../../hooks/useLoad'
import { useAddBotStore } from '../../store/addBotStore'
import LoadGate from '../LoadGate'
import AddBotForm from './AddBotForm'

/** A confirmação "Adicionar ao servidor", por cima de onde a pessoa está. */
export default function AddBotHost(): React.JSX.Element | null {
  useBotLinkClicks()
  const botId = useAddBotStore((s) => s.botId)
  // key: outro bot começa do zero (servidor e permissões).
  return botId ? <AddBotModal key={botId} botId={botId} /> : null
}

function AddBotModal({ botId }: { botId: string }): React.JSX.Element {
  const close = useAddBotStore((s) => s.close)
  const bot = useLoad(botId, () => getBot(botId))
  return (
    <Modal open title="Adicionar bot" onClose={close}>
      <LoadGate state={bot} failedText="Este bot não existe mais, é privado ou não deu para carregar agora.">
        {(b) => <AddBotTargets bot={b} />}
      </LoadGate>
    </Modal>
  )
}

function AddBotTargets({ bot }: { bot: PublicBot }): React.JSX.Element {
  const targets = useInstallTargets(bot.id)
  return (
    <LoadGate state={targets} failedText="Só o dono deste bot pode adicioná-lo, ou não deu para carregar agora.">
      {(list) => <AddBotForm bot={bot} targets={list} />}
    </LoadGate>
  )
}
