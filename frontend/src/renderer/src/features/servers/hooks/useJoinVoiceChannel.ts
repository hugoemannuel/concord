import { useNavigate } from 'react-router-dom'
import type { Channel } from '../api/channels'
import { useCallStore } from '../../call/store/callStore'
import { showToast } from '../../../shared/store/toastStore'
import { Perm } from '../lib/permissions'
import { rulesPendingIn, useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import type { ServerAccess } from '../lib/serverAccess'
import { useAgeGateStore } from '../../agegate/store/ageGateStore'
import { errorText } from '../lib/channelSidebar'
import { FULL_CHANNEL, isFullForMe } from '../lib/voiceChannelRow'

/** Sem poder entrar: quem só não aceitou as regras vai direto a elas. */
function refuseVoice(serverId: string | undefined): void {
  if (serverId && rulesPendingIn(serverId)) {
    useBoasVindasStore.getState().openEntry(serverId)
    return
  }
  showToast.error('Você não tem permissão para entrar neste canal de voz.')
}

/**
 * Clique no canal de voz, estilo Discord: conecta ao canal e mostra a tela de
 * voz na área principal (sem permissão de entrar, avisa).
 */
export function useJoinVoiceChannel(
  access: ServerAccess,
  serverId: string | undefined
): (ch: Channel) => void {
  const navigate = useNavigate()
  const joinVoiceChannel = useCallStore((s) => s.joinVoiceChannel)
  // Canal 18+ sem a idade confirmada: só abre a tela dele, que mostra o aviso.
  const enter = async (ch: Channel): Promise<void> => {
    if (ch.age_restricted && !(await useAgeGateStore.getState().isAdult())) return
    await joinVoiceChannel(ch.id)
  }
  return (ch) => {
    if (!access.canInChannel(ch.id, Perm.CONNECT)) {
      refuseVoice(serverId)
      return
    }
    // Antes de sair da call atual: trocar por um canal cheio deixaria a pessoa sem nenhuma.
    if (isFullForMe(ch, useCallStore.getState(), access)) {
      showToast.error(`${FULL_CHANNEL}.`)
      return
    }
    enter(ch)
      .then(() => {
        if (serverId) navigate(`/servers/${serverId}/channels/${ch.id}`)
      })
      .catch((err) => showToast.error(errorText(err, 'Falha ao conectar ao canal de voz.')))
  }
}
