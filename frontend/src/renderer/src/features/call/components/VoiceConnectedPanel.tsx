import { useCallStore } from '../store/callStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useActivity } from '../../activity/store/presenceActivityStore'
import GameIcon from '../../activity/components/GameIcon'
import GameBroadcastButton from '../../activity/components/GameBroadcastButton'
import { canBroadcastGame } from '../../activity/lib/gameBroadcast'
import { useSoundboardHotkeys } from '../hooks/useSoundboardHotkeys'
import { showVoicePanel } from '../lib/voicePanel'
import VoiceXPBar from '../../levels/components/VoiceXPBar'
import { useMyXpPauseReason } from '../../levels/hooks/useMyXpPause'
import VoicePanelActions from './VoicePanelActions'
import { ConnectionHeading, ConnectionNotice } from './VoicePanelConnection'
import VoicePanelPlace from './VoicePanelPlace'
import VoicePanelTools from './VoicePanelTools'

/** O jogo aberto agora, com o botão de transmitir (no desktop). */
function PanelGame(): React.JSX.Element | null {
  const meId = useAuthStore((s) => s.user?.id)
  const myGame = useActivity(meId)
  if (!myGame) return null
  return (
    <p className="mb-1.5 flex items-center gap-2 border-b border-subtle pb-1.5 text-ds-md font-semibold text-strong">
      <GameIcon
        name={myGame.name}
        appId={myGame.app_id}
        iconHash={myGame.icon_hash}
        className="h-4 w-4 shrink-0"
      />
      <span className="truncate">{myGame.name}</span>
      {canBroadcastGame(window) && (
        <div className="ml-auto">
          <GameBroadcastButton game={myGame.name} />
        </div>
      )}
    </p>
  )
}

/**
 * Painel "Voz conectada" (como no Discord), acima da barra do usuário em todas
 * as telas enquanto houver chamada — canal de voz ou DM. Clicar no nome do
 * canal leva até a tela da chamada, de onde você estiver.
 */
function VoiceConnectedPanel(): React.JSX.Element | null {
  const visible = useCallStore((s) => showVoicePanel(s.status))
  const xpPauseReason = useMyXpPauseReason()

  useSoundboardHotkeys()

  if (!visible) return null

  return (
    <div className="shrink-0 border-t border-subtle bg-primary px-2 pb-2 pt-1.5">
      <PanelGame />
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <ConnectionHeading />
          <VoicePanelPlace />
        </div>
        <VoicePanelTools />
      </div>
      <ConnectionNotice />
      <VoicePanelActions />
      <VoiceXPBar pauseReason={xpPauseReason} />
    </div>
  )
}

export default VoiceConnectedPanel
