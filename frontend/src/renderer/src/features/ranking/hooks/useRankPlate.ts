import { useAuthStore } from '../../auth/store/authStore'
import type { PresenceStatus } from '../../friends/lib/presenceStatus'
import { useProfileStore, useUserLook } from '../../profile/store/profileStore'
import type { RankingEntry } from '../api/ranking'
import {
  plateOf,
  podiumProfileOf,
  podiumStatusOf,
  rankArtOf,
  type PodiumProfileData,
  type RankArt
} from '../lib/ranking'

/**
 * A faixa da linha, a mais nova conhecida (como o avatar e o nome): quem troca
 * de faixa vê a nova sem reabrir o rank. A Pessoa oculta não mostra nada.
 */
export function useRankPlate(entry: RankingEntry): string | null {
  const known = useUserLook(entry.hidden ? undefined : entry.user_id, {
    name: '',
    nameplateUrl: plateOf(entry)
  })
  return known.nameplateUrl
}

function useFreshSource(entry: RankingEntry) {
  const userId = entry.hidden ? undefined : entry.user_id
  const profile = useProfileStore((s) => (userId ? s.profiles[userId] : undefined))
  const me = useAuthStore((s) => (userId && s.user?.id === userId ? s.user : undefined))
  return profile ?? me
}

/** Arte de fundo da linha/degrau no ranking (banner, faixa ou cor atualizados ao vivo). */
export function useRankArt(entry: RankingEntry): RankArt | null {
  const fresh = useFreshSource(entry)
  const data = podiumProfileOf(entry, fresh)
  return rankArtOf({
    hidden: entry.hidden,
    banner_url: data.bannerUrl,
    nameplate_url: data.nameplateUrl,
    banner_color: data.bannerColor
  })
}

/** Dados vivos do mini-perfil no pódio (banner, tema, nota, bio e status conhecido). */
export function usePodiumProfile(
  entry: RankingEntry,
  isMe: boolean
): PodiumProfileData & { status: PresenceStatus | null; art: RankArt | null } {
  const fresh = useFreshSource(entry)
  const userId = entry.hidden ? '' : entry.user_id
  const meStatus = useAuthStore((s) => (userId && s.user?.id === userId ? s.user.status : undefined))
  const data = podiumProfileOf(entry, fresh)
  const status = podiumStatusOf({
    hidden: entry.hidden,
    isMe,
    meStatus,
    knownStatus: fresh?.status
  })
  const art = rankArtOf({
    hidden: entry.hidden,
    banner_url: data.bannerUrl,
    nameplate_url: data.nameplateUrl,
    banner_color: data.bannerColor
  })
  return { ...data, status, art }
}
