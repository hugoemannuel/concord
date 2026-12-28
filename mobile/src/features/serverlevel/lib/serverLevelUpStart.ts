// Adaptado do desktop (frontend/src/renderer/src/features/serverlevel/lib/serverLevelUpStart.ts): "janela à vista"
// aqui é o app na frente, e a animação não tem som (os sons de nível do desktop não existem no app). Mudou lá, mude aqui.
import { AppState } from 'react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { REPLAY_COOLDOWN_MS } from '../../levels/lib/replayLevelUp'
import { useSelectedServerStore } from '../../servers/store/selectedServerStore'
import { celebratedLevelPref } from '../store/celebratedLevelPref'
import { useServerLevelStore } from '../store/serverLevelStore'
import { useServerLevelUpStore } from '../store/serverLevelUpStore'
import { decideServerCelebration } from './serverLevelCelebration'

/** O estado inicial pode vir indefinido no Android antes do primeiro evento. */
const appInFront = (): boolean => AppState.currentState !== 'background' && AppState.currentState !== 'inactive'
const currentServerId = (): string | null => useSelectedServerStore.getState().serverId

/** Você está neste servidor, com o app na frente. */
export const isViewingServer = (serverId: string): boolean => currentServerId() === serverId && appInFront()

let lastReplayAt = -Infinity

/** O nível de um servidor do rank global (pode não ser seu): nome e ícone vêm do rank. */
export interface RankedServerLevel {
  serverId: string
  level: number
  name?: string
  iconUrl?: string | null
}

/** Toque no selo do rank global: toca a animação do nível daquele servidor, com intervalo mínimo entre toques. Devolve se tocou. */
export function playServerLevelOf(up: RankedServerLevel, now = Date.now()): boolean {
  if (now - lastReplayAt < REPLAY_COOLDOWN_MS && now >= lastReplayAt) return false
  lastReplayAt = now
  useServerLevelUpStore.getState().show({ ...up, previous: Math.max(1, up.level - 1) })
  return true
}

/** Toque no selo de nível do servidor: toca de novo o nível atual. Não mexe no "já visto" da subida de verdade. */
export function replayServerLevelUp(serverId: string, now = Date.now()): boolean {
  const progress = useServerLevelStore.getState().byServer[serverId]
  if (!progress || !Number.isFinite(progress.level)) return false
  return playServerLevelOf({ serverId, level: progress.level }, now)
}

/** Oferece a subida do servidor para a animação: toca se você está nele e ainda não viu esse nível. Devolve se tocou. */
export function offerServerLevelUp(serverId: string, level: number, previous?: number): boolean {
  const userId = useAuthStore.getState().user?.id
  if (!userId) return false
  const seen = celebratedLevelPref.get(userId, serverId) || undefined
  const decision = decideServerCelebration({ level, previous, seen, viewing: isViewingServer(serverId) })
  if (decision.remember !== undefined) celebratedLevelPref.set(userId, serverId, decision.remember)
  if (decision.play) useServerLevelUpStore.getState().show({ serverId, level, previous: decision.from })
  return decision.play
}

/**
 * Quem estava fora vê ao abrir o servidor: a cada servidor aberto (e quando o app volta para a frente), assim que o
 * nível dele está carregado, oferece esse nível uma vez. Os updates seguintes da mesma visita não contam (a subida ao
 * vivo vem pelo server:level:up). Devolve o "desligar".
 */
export function watchServerLevelUps(): () => void {
  let visit: string | null = null
  const tryVisit = (): void => {
    const progress = visit ? useServerLevelStore.getState().byServer[visit] : undefined
    if (!visit || !progress) return
    const id = visit
    visit = null
    offerServerLevelUp(id, progress.level)
  }
  const startVisit = (): void => {
    visit = appInFront() ? currentServerId() : null
    tryVisit()
  }
  const offServers = useSelectedServerStore.subscribe((state, prev) => {
    if (state.serverId !== prev.serverId) startVisit()
  })
  const offLevels = useServerLevelStore.subscribe(tryVisit)
  const app = AppState.addEventListener('change', startVisit)
  startVisit()
  return () => {
    offServers()
    offLevels()
    app.remove()
  }
}
