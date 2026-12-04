// Permissões de servidor no estilo Discord: cópia adaptada do cálculo de
// frontend/src/renderer/src/features/servers/lib/permissions.ts (espelho de backend/internal/permission; os três
// rodam backend/internal/permission/testdata/vectors.json). O app só mostra ou esconde controles: quem decide é o
// servidor. 32 bits: o resultado passa por `>>> 0` e `has` compara sem sinal (o bit 31 daria negativo).

export const Perm = {
  VIEW_CHANNEL: 1 << 0,
  MANAGE_CHANNELS: 1 << 1,
  MANAGE_ROLES: 1 << 2,
  MANAGE_SERVER: 1 << 3,
  CREATE_INVITE: 1 << 4,
  KICK_MEMBERS: 1 << 5,
  BAN_MEMBERS: 1 << 6,
  ADMINISTRATOR: 1 << 7,
  SEND_MESSAGES: 1 << 8,
  ATTACH_FILES: 1 << 9,
  ADD_REACTIONS: 1 << 10,
  MENTION_EVERYONE: 1 << 11,
  MANAGE_MESSAGES: 1 << 12,
  READ_MESSAGE_HISTORY: 1 << 13,
  VIEW_AUDIT_LOG: 1 << 14,
  ADD_EMOJIS: 1 << 15,
  CONNECT: 1 << 16,
  SPEAK: 1 << 17,
  STREAM: 1 << 18,
  MUTE_MEMBERS: 1 << 19,
  DEAFEN_MEMBERS: 1 << 20,
  MOVE_MEMBERS: 1 << 21,
  USE_SOUNDBOARD: 1 << 22,
  MANAGE_EXPRESSIONS: 1 << 23,
  DISCONNECT_MEMBERS: 1 << 24,
  INVITE_GUESTS: 1 << 25,
  CHANGE_NICKNAME: 1 << 26,
  MANAGE_NICKNAMES: 1 << 27,
  ADD_SOUNDS: 1 << 28,
  ADD_STICKERS: 1 << 29,
  SEND_TTS_MESSAGES: 1 << 30,
  USE_EXTERNAL_EMOJIS: 2 ** 31
} as const

/** Soma de todas as permissões conhecidas (dono e ADMINISTRATOR). */
export const ALL_PERMISSIONS: number = Object.values(Perm).reduce<number>((sum, bit) => sum | bit, 0) >>> 0

/** O mínimo de um cargo que o cálculo usa (o cargo da API tem mais campos). */
export interface Role {
  id: string
  position: number
  permissions: number
  is_default: boolean
  /** O GET /servers/:id/roles manda também o que a menção de cargo usa. */
  name?: string
  color?: number | null
  /** Qualquer pessoa pode mencionar (senão, só quem tem Mencionar todos). */
  mentionable?: boolean
  is_system?: boolean
}

/** Libera (allow) ou nega (deny) bits num canal para um cargo ou membro. */
export interface ChannelOverwrite {
  target_type: 'role' | 'member'
  target_id: string
  allow: number
  deny: number
}

export type ChannelKind = 'text' | 'voice'

/** Tem todos os bits de `want` (compara sem sinal). */
export const has = (perms: number, want: number): boolean => (perms & want) >>> 0 === want >>> 0

/** Descarta bits desconhecidos e devolve sem sinal, como o servidor. */
export const normalize = (perms: number): number => (perms & ALL_PERMISSIONS) >>> 0

export const everyoneRole = <R extends Role>(roles: R[]): R | undefined => roles.find((r) => r.is_default)

/** Cargos (sem o @everyone) que o membro tem, do mais alto para o mais baixo. */
export function rolesOfMember<R extends Role>(roles: R[], roleIds: string[] | undefined): R[] {
  const own = new Set(roleIds ?? [])
  return roles.filter((r) => !r.is_default && own.has(r.id)).sort((a, b) => b.position - a.position)
}

/** Permissões no servidor: dono e ADMINISTRATOR têm tudo; os demais somam o @everyone com os seus cargos. */
export function computeBase(ownerId: string | undefined, userId: string | undefined, everyone: number, memberRoles: Role[]): number {
  if (userId && userId === ownerId) return ALL_PERMISSIONS
  let perms = everyone
  for (const r of memberRoles) perms |= r.permissions
  if (perms & Perm.ADMINISTRATOR) return ALL_PERMISSIONS
  return normalize(perms)
}

/** Aplica um par allow/deny: deny tira e allow põe. */
const apply = (perms: number, allow: number, deny: number): number => (perms & ~deny) | allow

/**
 * Sobrescritas do canal por cima da base, na ordem do Discord: @everyone, os cargos do membro (somados) e por
 * último o próprio membro.
 */
export function computeChannel(
  base: number,
  channelType: ChannelKind,
  overwrites: ChannelOverwrite[],
  everyoneRoleId: string | undefined,
  userId: string | undefined,
  roleIds: string[]
): number {
  if (base & Perm.ADMINISTRATOR) return ALL_PERMISSIONS
  const own = new Set(roleIds)
  const isEveryone = (o: ChannelOverwrite): boolean => o.target_type === 'role' && o.target_id === everyoneRoleId
  const isMyRole = (o: ChannelOverwrite): boolean => o.target_type === 'role' && o.target_id !== everyoneRoleId && own.has(o.target_id)
  const isMe = (o: ChannelOverwrite): boolean => o.target_type === 'member' && o.target_id === userId

  let perms = base
  for (const o of overwrites.filter(isEveryone)) perms = apply(perms, o.allow, o.deny)
  const roles = overwrites.filter(isMyRole)
  perms = apply(
    perms,
    roles.reduce((sum, o) => sum | o.allow, 0),
    roles.reduce((sum, o) => sum | o.deny, 0)
  )
  for (const o of overwrites.filter(isMe)) perms = apply(perms, o.allow, o.deny)
  return implicitChannel(normalize(perms), channelType)
}

const VOICE_NEEDS_CONNECT =
  Perm.SPEAK | Perm.STREAM | Perm.MUTE_MEMBERS | Perm.DEAFEN_MEMBERS | Perm.MOVE_MEMBERS | Perm.DISCONNECT_MEMBERS | Perm.USE_SOUNDBOARD

/** Sem ver nada vale; sem enviar não anexa, menciona todos nem manda TTS; em voz, sem conectar não fala nem modera. */
function implicitChannel(perms: number, channelType: ChannelKind): number {
  if (!(perms & Perm.VIEW_CHANNEL)) return 0
  if (!(perms & Perm.SEND_MESSAGES)) perms &= ~(Perm.ATTACH_FILES | Perm.MENTION_EVERYONE | Perm.SEND_TTS_MESSAGES)
  if (channelType === 'voice' && !(perms & Perm.CONNECT)) perms &= ~VOICE_NEEDS_CONNECT
  return perms >>> 0
}

/** Cor do cargo (número guardado no servidor) em "#rrggbb"; sem cor, undefined. */
export function roleColorCss(color: number | null | undefined): string | undefined {
  if (color == null || color < 0) return undefined
  return `#${color.toString(16).padStart(6, '0')}`
}
