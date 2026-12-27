import type { PresenceStatus } from '../../friends/lib/presenceStatus'
import { levelTier } from '../../levels/lib/levels'
import type { ProfileRelationship } from '../../profile/lib/profileRelationship'
import type { ProfileTheme } from '../../profile/lib/profileTheme'
import type { MyRank, RankingEntry } from '../api/ranking'

const PODIUM_SIZE = 3

/** Os 3 primeiros (pódio) e o resto da lista. */
export function splitRanking(entries: RankingEntry[]): {
  podium: RankingEntry[]
  rest: RankingEntry[]
} {
  return { podium: entries.slice(0, PODIUM_SIZE), rest: entries.slice(PODIUM_SIZE) }
}

export interface PodiumSlot {
  entry: RankingEntry
  /** Altura relativa do degrau, do 1º (maior) ao 3º. */
  place: 1 | 2 | 3
}

/** Ordem de tela do pódio: 2º, 1º, 3º (o campeão no meio). */
export function podiumSlots(podium: RankingEntry[]): PodiumSlot[] {
  const slot = (i: number): PodiumSlot[] =>
    podium[i] ? [{ entry: podium[i], place: (i + 1) as 1 | 2 | 3 }] : []
  return [...slot(1), ...slot(0), ...slot(2)]
}

/** A faixa que a pessoa usa nas listas (#907); a Pessoa oculta não mostra nada dela. */
export const plateOf = (entry: RankingEntry): string | null =>
  entry.hidden ? null : (entry.nameplate_url ?? null)

export type RankArt =
  | { kind: 'image'; url: string }
  | { kind: 'color'; color: string }

/** Arte de fundo no ranking: banner do perfil, faixa ou cor escolhida; oculta = nada. */
export function rankArtOf(
  entry: Pick<RankingEntry, 'hidden' | 'banner_url' | 'nameplate_url' | 'banner_color'>
): RankArt | null {
  if (entry.hidden) return null
  const url = entry.banner_url || entry.nameplate_url
  if (url) return { kind: 'image', url }
  return entry.banner_color ? { kind: 'color', color: entry.banner_color } : null
}

/** Banner reserva do mini-perfil no pódio: degradê da faixa do nível. */
export function podiumFallbackBanner(level: number): string {
  const tier = levelTier(level)
  return `linear-gradient(135deg, ${tier.color}, ${tier.accent})`
}

/** Grade responsiva do pódio conforme quantas pessoas há no top 3. */
export function podiumGridClass(count: number): string {
  if (count <= 1) return 'mx-auto grid w-full max-w-sm grid-cols-1 items-end gap-3'
  if (count === 2) return 'mx-auto grid w-full max-w-2xl grid-cols-1 items-end gap-3 sm:gap-4 md:grid-cols-2'
  return 'grid w-full grid-cols-1 items-end gap-3 sm:gap-4 md:grid-cols-3'
}

export interface FreshProfileSource {
  display_name?: string
  avatar_url?: string | null
  banner_url?: string | null
  banner_color?: string | null
  nameplate_url?: string | null
  bio?: string
  status_text?: string
  status?: PresenceStatus
  profile_theme?: Partial<ProfileTheme> | null
}

export interface PodiumProfileData {
  displayName: string
  username: string | undefined
  avatarUrl: string | null
  bannerUrl: string | null
  bannerColor: string | null
  nameplateUrl: string | null
  bio: string
  note: string
  profileTheme: Partial<ProfileTheme> | null
}

const EMPTY_PODIUM_PROFILE: PodiumProfileData = {
  displayName: '',
  username: undefined,
  avatarUrl: null,
  bannerUrl: null,
  bannerColor: null,
  nameplateUrl: null,
  bio: '',
  note: '',
  profileTheme: null
}

function pickNullable(
  hasFresh: boolean,
  freshValue: string | null | undefined,
  fallbackValue: string | null | undefined
): string | null {
  const chosen = hasFresh ? freshValue : fallbackValue
  return chosen ?? null
}

function pickTrimmed(primary: string | undefined, fallback: string | undefined): string {
  return (primary ?? fallback ?? '').trim()
}

/** Junta a linha do ranking com o perfil mais novo conhecido; Pessoa oculta sai vazia. */
export function podiumProfileOf(
  entry: RankingEntry,
  fresh?: FreshProfileSource
): PodiumProfileData {
  if (entry.hidden) return EMPTY_PODIUM_PROFILE
  const hasFresh = fresh !== undefined
  const themeSource = fresh ?? entry
  return {
    displayName: (fresh?.display_name || entry.display_name || entry.username).trim(),
    username: cardContact(entry).username,
    avatarUrl: pickNullable(hasFresh, fresh?.avatar_url, entry.avatar_url),
    bannerUrl: pickNullable(hasFresh, fresh?.banner_url, entry.banner_url),
    bannerColor: pickNullable(hasFresh, fresh?.banner_color, entry.banner_color),
    nameplateUrl: pickNullable(hasFresh, fresh?.nameplate_url, entry.nameplate_url),
    bio: pickTrimmed(fresh?.bio, entry.bio),
    note: pickTrimmed(fresh?.status_text, entry.status_text),
    profileTheme: themeSource.profile_theme ?? null
  }
}

/** Status de presença no avatar do mini-perfil do pódio; sem dado ou oculta, não mostra bolinha falsa. */
export function podiumStatusOf(input: {
  hidden?: boolean
  isMe: boolean
  meStatus?: PresenceStatus
  knownStatus?: PresenceStatus
}): PresenceStatus | null {
  if (input.hidden) return null
  if (input.isMe) return input.meStatus ?? 'online'
  return input.knownStatus ?? null
}

/** O destaque da minha linha. O contorno fica por fora: a faixa ou o banner cobre o fundo. */
export const mineRowClass = (mine: boolean): string => (mine ? 'bg-brand/10 ring-1 ring-brand' : '')

export const positionLabel = (position: number): string => `#${position}`

export const formatXp = (xp: number): string => `${xp.toLocaleString('pt-BR')} XP`

export function myPositionText(me: MyRank | null): string {
  return me ? `Sua posição: ${positionLabel(me.position)}` : 'Fique em call para entrar no ranking'
}

/** A pessoa tem posição, mas a linha dela não está na lista mostrada. */
export function isOutsideList(me: MyRank | null, entries: RankingEntry[]): boolean {
  return me !== null && !entries.some((e) => e.position === me.position)
}

/**
 * O que a linha leva para o cartão de perfil. Sem vínculo (nem amizade nem
 * servidor em comum), o cartão abre sem o @ e sem os atalhos de DM e amizade.
 */
export function cardContact(entry: RankingEntry): {
  username: string | undefined
  relationship: ProfileRelationship
} {
  const linked = entry.relationship !== 'none'
  return {
    username: linked && entry.username ? entry.username : undefined,
    relationship: entry.relationship
  }
}
