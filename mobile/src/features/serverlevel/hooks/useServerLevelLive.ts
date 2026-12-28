import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { useServersStore } from '../../servers/store/serversStore'
import { levelUpMessage } from '../lib/serverLevel'
import { handleServerLevelEvent, type ServerLevelEventDeps } from '../lib/serverLevelEvents'
import { isViewingServer, offerServerLevelUp, watchServerLevelUps } from '../lib/serverLevelUpStart'
import { useServerLevelStore } from '../store/serverLevelStore'

const deps: ServerLevelEventDeps = {
  apply: (progress) => useServerLevelStore.getState().apply(progress),
  levelUp: (serverId, level, previous) => {
    // Quem está no servidor ganha a animação; quem está fora, o aviso (e a animação depois, ao abrir o servidor).
    offerServerLevelUp(serverId, level, previous)
    if (!isViewingServer(serverId)) showToast(levelUpMessage(useServersStore.getState().servers.find((s) => s.id === serverId)?.name, level))
    // A semana do detalhamento muda junto; relê se já estava na tela.
    if (useServerLevelStore.getState().week[serverId]) void useServerLevelStore.getState().load(serverId)
  }
}

/** Liga o nível do servidor ao WebSocket: a barra anda e a subida vira a animação (ou um aviso, para quem está fora do servidor). */
export function useServerLevelLive(): void {
  useEffect(() => onWsEvent((event) => handleServerLevelEvent({ type: event.type, payload: event.payload }, deps)), [])
  useEffect(watchServerLevelUps, [])
}
