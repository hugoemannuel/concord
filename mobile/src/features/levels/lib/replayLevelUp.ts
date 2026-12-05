import { useAuthStore } from '../../auth/store/authStore'
import { useLevelBannerStore } from '../store/levelBannerStore'
import { useLevelSceneStore } from '../store/levelSceneStore'
import { useLevelStore } from '../store/levelStore'

/** Entre um toque e outro no selo (o mesmo do desktop: levelAttention.ts). */
export const REPLAY_COOLDOWN_MS = 3000

let lastReplayAt: number | null = null

/**
 * Tocar no selo de nível do cartão (como clicar no desktop): toca a subida até o nível atual. No meu
 * selo, "Você subiu de nível!"; no de outra pessoa, com o nome dela. Nos marcos a cena vem junto.
 */
export function replayLevelUp(userId: string, name: string, now: number = Date.now()): void {
  const level = useLevelStore.getState().levels[userId]
  if (level === undefined || !Number.isFinite(level)) return
  if (lastReplayAt !== null && now - lastReplayAt < REPLAY_COOLDOWN_MS && now >= lastReplayAt) return
  lastReplayAt = now
  const own = useAuthStore.getState().user?.id === userId
  useLevelBannerStore.getState().show(level, level - 1, own ? undefined : name)
  useLevelSceneStore.getState().show(level, level - 1)
}

/** Para os testes. */
export function resetReplay(): void {
  lastReplayAt = null
}
