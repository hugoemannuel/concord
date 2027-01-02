import type { User } from '../../auth/store/authStore'
import type { MutualServer } from '../../friends/api/friends'
import type { PresenceStatus } from '../../friends/lib/presenceStatus'
import type { PublicUser } from '../../auth/store/authStore'
import { levelTier, type LevelTier } from '../../levels/lib/levels'
import { voiceChannelOf } from '../../call/lib/voiceMove'
import type { Channel } from '../../servers/api/channels'
import type { Server, ServerMember } from '../../servers/api/servers'
import { memberColor } from '../../servers/lib/memberGroups'
import { roleColorCss, rolesOfMember, type Role } from '../../servers/lib/permissions'
import { serverIdFromPath } from '../../servers/lib/serverNames'
import { overlayProfile, type MemberProfile } from '../../memberProfiles/lib/memberProfile'
import type { PublicProfile } from '../api/users'
import type { CardProfile } from '../components/ProfileCardBody'
import type { ProfileCardTarget } from '../store/profileCardStore'
import { formatMemberSince } from './profileCard'
import { isStranger, type ProfileRelationship } from './profileRelationship'

// O que o cartão de perfil mostra, derivado dos stores (sem React).

export const OWNER_STYLE = {
  label: 'Dono do servidor',
  color: '#f59e0b',
  avatar: 'bg-amber-600'
} as const
/** Cor de quem não tem cargo colorido. */
const NO_ROLE_COLOR = '#6366f1'

type CardSource = User | PublicProfile | null | undefined

interface Mutual {
  mutual_friends: PublicUser[]
  mutual_servers: MutualServer[]
}

export type ProfileViewTarget = Pick<
  ProfileCardTarget,
  'userId' | 'name' | 'username' | 'relationship'
>

export interface CardViewInput {
  target: ProfileViewTarget
  me: User | null
  profile?: PublicProfile
  member?: ServerMember
  server: Server | null
  roles: Role[]
  channels: Channel[]
  serverCalls: Parameters<typeof voiceChannelOf>[0]
  pathname: string
  /** Pode trocar o apelido da pessoa no servidor aberto. */
  canChangeNickname: boolean
  /** O perfil da pessoa neste servidor (sem ele, o global). */
  memberProfile?: MemberProfile
  /** Quem olha pediu para ver o perfil global: sem apelido nem perfil do servidor. */
  globalView?: boolean
  /** O apelido que dei a este amigo. */
  friendNickname?: string
  /** O nome dele na lista de amigos: `target.name` pode já ser o apelido. */
  friendName?: string
  /** O @ conhecido de um pedido de amizade pendente (o perfil devolve vazio se não houver servidor em comum). */
  pendingUsername?: string
  level?: number
  online: boolean
  knownStatus?: PresenceStatus
  mutual: Mutual | null
  profileSettled: string | null
  mutualSettled: string | null
}

/** O servidor aberto: apelido, cargos e a cor do cartão. */
export interface MemberContext {
  inServer: boolean
  nickname: string | null
  canNickname: boolean
  isServerOwner: boolean
  memberRoles: Role[]
  /** O banner e o avatar sem foto usam a cor do cargo mais alto que tem cor. */
  role: { color: string; avatar: string }
}

export interface CardInfo {
  tier: LevelTier | null
  level?: number
  salinhaSince: string | null
  serverSince: string | null
  voiceChannel?: Channel
  mutualFriends: PublicUser[]
  mutualServers: MutualServer[]
  /** Amigos e servidores em comum ainda carregando (vêm de outra chamada). */
  mutualLoading: boolean
  hasInfo: boolean
}

export interface ProfileCardView extends MemberContext {
  isMe: boolean
  isBot: boolean
  /** Vínculo comigo: o do perfil carregado ou, antes dele, o de onde o cartão abriu. */
  link?: ProfileRelationship
  /** Dá para ter apelido e nota sobre a pessoa: não sou eu nem um bot. */
  annotatable: boolean
  /** Sem vínculo (aberto pelo ranking): sem o @ e sem atalhos de DM e amizade. */
  stranger: boolean
  card: CardProfile
  /** O apelido que dei, o do servidor ou o nome de exibição. */
  shownName: string
  /**
   * O nome nos menus e avisos que saem do cartão: com um servidor na tela, o de
   * lá (moderação, castigo), sem o apelido que dei.
   */
  actionName: string
  status: PresenceStatus
  fallbackBanner: string
  /** Primeira carga do perfil: o cartão abre na hora com o que já se sabe. */
  profileLoading: boolean
  info: CardInfo
}

function roleLookOf(isOwner: boolean, roles: Role[], roleIds?: string[]): MemberContext['role'] {
  if (isOwner) return { color: OWNER_STYLE.color, avatar: OWNER_STYLE.avatar }
  return {
    color: roleColorCss(memberColor(roles, roleIds)) ?? NO_ROLE_COLOR,
    avatar: 'bg-indigo-600'
  }
}

export function memberContextOf(input: CardViewInput): MemberContext {
  const { target, server, member, roles } = input
  const inServer = Boolean(server && member)
  // O apelido só vale com o servidor aberto na tela (em DM não existe).
  const nicknameContext = inServer && serverIdFromPath(input.pathname) === server?.id
  const isServerOwner = server?.owner_id === target.userId
  return {
    inServer,
    nickname: nicknameContext && !input.globalView ? (member?.nickname ?? null) : null,
    canNickname: nicknameContext && input.canChangeNickname,
    isServerOwner,
    memberRoles: inServer ? rolesOfMember(roles, member?.role_ids) : [],
    role: roleLookOf(isServerOwner, roles, member?.role_ids)
  }
}

/** O nome de exibição de verdade, mesmo antes de o perfil chegar. */
function realNameOf(input: CardViewInput, source: CardSource): string {
  return (
    source?.display_name || input.member?.display_name || input.friendName || input.target.name
  )
}

function resolvedUsername(
  input: CardViewInput,
  source: CardSource,
  stranger: boolean
): string | undefined {
  if (stranger) return undefined
  return source?.username || input.member?.username || input.target.username || input.pendingUsername
}

export function cardProfileOf(
  input: CardViewInput,
  source: CardSource,
  nickname: string | null,
  isBot: boolean,
  stranger: boolean
): CardProfile {
  const { target } = input
  return {
    id: target.userId,
    display_name: realNameOf(input, source),
    name_style: source?.name_style ?? input.member?.name_style,
    nickname,
    friend_nickname: input.friendNickname,
    username: resolvedUsername(input, source, stranger),
    avatar_url: source ? source.avatar_url : input.member?.avatar_url,
    banner_url: source?.banner_url,
    banner_color: source?.banner_color,
    pronouns: source?.pronouns,
    bio: source?.bio,
    status_text: source?.status_text,
    note_music: source?.note_music,
    links: source?.links?.map((l) => l.url) ?? [],
    is_bot: isBot,
    profile_theme: source?.profile_theme
  }
}

export function cardStatusOf(input: CardViewInput, isMe: boolean): PresenceStatus {
  // Os bots não têm websocket, mas o servidor já os manda online (presença e perfil).
  if (isMe) return input.me?.status ?? 'online'
  return input.knownStatus ?? input.profile?.status ?? (input.online ? 'online' : 'offline')
}

type InfoParts = Omit<CardInfo, 'hasInfo'>

export function hasCardInfo(info: InfoParts, inServer: boolean): boolean {
  return Boolean(
    inServer ||
    info.tier ||
    info.salinhaSince ||
    info.voiceChannel ||
    info.mutualFriends.length > 0 ||
    info.mutualServers.length > 0 ||
    info.mutualLoading
  )
}

export function cardInfoOf(
  input: CardViewInput,
  source: CardSource,
  isMe: boolean,
  inServer: boolean
): CardInfo {
  const { target, mutual } = input
  const voiceChannelId = voiceChannelOf(input.serverCalls, target.userId)
  const info: InfoParts = {
    tier: input.level !== undefined ? levelTier(input.level) : null,
    level: input.level,
    salinhaSince: formatMemberSince(source?.created_at),
    serverSince: inServer ? formatMemberSince(input.member?.joined_at) : null,
    voiceChannel: voiceChannelId ? input.channels.find((c) => c.id === voiceChannelId) : undefined,
    mutualFriends: mutual?.mutual_friends ?? [],
    mutualServers: mutual?.mutual_servers ?? [],
    mutualLoading: !isMe && !mutual && input.mutualSettled !== target.userId
  }
  return { ...info, hasInfo: hasCardInfo(info, inServer) }
}

function isViewStranger(
  isMe: boolean,
  link: ProfileRelationship | undefined,
  pendingUsername?: string
): boolean {
  return !isMe && isStranger(link) && !pendingUsername
}

function viewSourceOf(
  input: CardViewInput,
  isMe: boolean
): CardSource {
  const global = isMe ? input.me : input.profile
  return global && !input.globalView ? overlayProfile(global, input.memberProfile) : global
}

function isProfileLoading(
  isMe: boolean,
  profile: PublicProfile | undefined,
  profileSettled: string | null,
  userId: string
): boolean {
  return !isMe && !profile && profileSettled !== userId
}

/** Tudo o que o cartão de perfil mostra de uma pessoa. */
export function profileCardView(input: CardViewInput): ProfileCardView {
  const { target, me, profile } = input
  const isMe = target.userId === me?.id
  const isBot = Boolean(profile?.is_bot || input.member?.is_bot)
  const link = profile?.relationship ?? input.target.relationship
  const stranger = isViewStranger(isMe, link, input.pendingUsername)
  const context = memberContextOf(input)
  const source = viewSourceOf(input, isMe)
  const card = cardProfileOf(input, source, context.nickname, isBot, stranger)
  const realName = context.nickname || card.display_name
  const shownName = input.friendNickname || realName
  // Bot não ganha XP: sem nível no cartão.
  const info = cardInfoOf(isBot ? { ...input, level: undefined } : input, source, isMe, context.inServer)
  return {
    ...context,
    isMe,
    isBot,
    annotatable: !isMe && !isBot,
    link,
    stranger,
    card,
    shownName,
    actionName: serverIdFromPath(input.pathname) ? realName : shownName,
    status: cardStatusOf(input, isMe),
    fallbackBanner: `linear-gradient(135deg, ${context.role.color}, ${info.tier?.color ?? context.role.color})`,
    profileLoading: isProfileLoading(isMe, profile, input.profileSettled, target.userId),
    info
  }
}
