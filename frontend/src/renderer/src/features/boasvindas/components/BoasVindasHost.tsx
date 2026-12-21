import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import Modal from '../../../shared/ui/Modal'
import { useServerStore } from '../../servers/store/serverStore'
import type { WelcomeView } from '../api/boasVindas'
import { useWelcomeFlow } from '../hooks/useWelcomeFlow'
import { pickChannels } from '../lib/channels'
import type { WelcomeMode } from '../lib/steps'
import { useBoasVindasStore } from '../store/boasVindasStore'
import WelcomeCard from './WelcomeCard'

function WelcomeModal({
  server,
  view,
  mode
}: {
  server: { id: string; name: string }
  view: WelcomeView
  mode: WelcomeMode
}): React.JSX.Element | null {
  const navigate = useNavigate()
  const close = useBoasVindasStore((s) => s.close)
  const channels = useServerStore((s) => s.channels)
  const flow = useWelcomeFlow(server.id, view, mode, close)
  if (!flow.step) return null
  return (
    <Modal open title={mode === 'review' ? 'Regras e respostas' : `Boas-vindas a ${server.name}`} onClose={flow.busy ? undefined : close}>
      <WelcomeCard
        step={flow.step}
        index={flow.index}
        total={flow.total}
        message={view.message}
        rules={view.rules}
        channels={pickChannels(channels, view.channel_ids)}
        answers={flow.answers}
        onAnswer={flow.answer}
        agreed={mode === 'review' ? null : flow.agreed}
        onAgree={flow.setAgreed}
        onChannel={(id) => {
          close()
          navigate(`/servers/${server.id}/channels/${id}`)
        }}
        button={flow.button}
        busy={flow.busy}
        onNext={() => void flow.next()}
        onBack={flow.back}
      />
    </Modal>
  )
}

/** As boas-vindas do servidor aberto: lê ao entrar nele (e quando a conexão volta) e abre a tela se falta algo. */
export default function BoasVindasHost({ server }: { server: { id: string; name: string } }): React.JSX.Element | null {
  const load = useBoasVindasStore((s) => s.load)
  const open = useBoasVindasStore((s) => s.open)
  const view = useBoasVindasStore((s) => s.byServer[server.id])
  // Sem conexão os avisos se perdem: quando ela volta, relê.
  const lost = useConnectionStore((s) => s.ws.phase === 'lost')
  useEffect(() => {
    if (lost) return
    // Sem resposta, o servidor continua usável: quem barra quem não aceitou é ele.
    void load(server.id).catch(() => {})
  }, [load, server.id, lost])
  if (!view || open?.serverId !== server.id) return null
  return <WelcomeModal key={`${server.id}:${open.mode}`} server={server} view={view} mode={open.mode} />
}
