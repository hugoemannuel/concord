// Permissões de servidor no estilo Discord: cópia adaptada do cálculo de
// frontend/src/renderer/src/features/servers/lib/permissions.ts (espelho de backend/internal/permission; os três
// rodam backend/internal/permission/testdata/vectors.json). O app só mostra ou esconde controles: quem decide é o
// servidor. Bits 0..52 (inteiro seguro do JS): operações passam por BigInt internamente (ADR 0142).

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
  USE_EXTERNAL_EMOJIS: 2 ** 31,
  LOCK_VOICE_CHANNEL: 2 ** 32,
  START_CASTIGO: 2 ** 33
} as const

/** Soma de todas as permissões conhecidas (dono e ADMINISTRATOR). */
export type PermName = keyof typeof Perm

/** Converte um número de permissão para BigInt (aceita negativo legado de 32 bits). */
export function toBits(value: number): bigint {
  if (!Number.isFinite(value)) return 0n
  return value < 0 ? BigInt(value >>> 0) : BigInt(Math.trunc(value))
}

/** Soma (OU) de bits de permissão, devolvendo número inteiro seguro. */
export const combine = (...bits: number[]): number =>
  Number(bits.reduce<bigint>((sum, bit) => sum | toBits(bit), 0n))

/** Liga os bits de `bit` em `perms`. */
export const add = (perms: number, bit: number): number => Number(toBits(perms) | toBits(bit))

/** Desliga os bits de `bit` em `perms`. */
export const remove = (perms: number, bit: number): number => Number(toBits(perms) & ~toBits(bit))

/** Diferença simétrica (XOR) entre `a` e `b`. */
export const diff = (a: number, b: number): number => Number(toBits(a) ^ toBits(b))

/** Interseção (E) entre `a` e `b`. */
export const intersect = (a: number, b: number): number => Number(toBits(a) & toBits(b))

export const ALL_PERMISSIONS: number = combine(...Object.values(Perm))
const ALL_BITS = toBits(ALL_PERMISSIONS)

/**
 * O que todo membro faz num servidor novo (igual ao backend; cópia do desktop).
 */
export const DEFAULT_EVERYONE: number = combine(
  Perm.VIEW_CHANNEL,
  Perm.SEND_MESSAGES,
  Perm.ATTACH_FILES,
  Perm.ADD_REACTIONS,
  Perm.READ_MESSAGE_HISTORY,
  Perm.CREATE_INVITE,
  Perm.CONNECT,
  Perm.SPEAK,
  Perm.STREAM,
  Perm.USE_SOUNDBOARD,
  Perm.CHANGE_NICKNAME,
  Perm.ADD_SOUNDS,
  Perm.ADD_STICKERS,
  Perm.SEND_TTS_MESSAGES,
  Perm.ADD_EMOJIS,
  Perm.USE_EXTERNAL_EMOJIS
)

/** O mínimo de um cargo que o cálculo usa (o cargo da API tem mais campos). */
export interface Role {
  id: string
  position: number
  permissions: number
  is_default: boolean
  /** O GET /servers/:id/roles manda também o que a menção de cargo usa. */
  name?: string
  color?: number | null
  /** 'solid', 'gradient' ou 'holographic' (ADR 0112); `color` é a primeira cor. */
  color_style?: string
  /** A segunda cor do degradê. */
  color_secondary?: number | null
  /** Ícone ao lado do nome: imagem (/api/role-icons/…) ou emoji, nunca os dois. */
  icon_url?: string | null
  icon_emoji?: string | null
  /** Qualquer pessoa pode mencionar (senão, só quem tem Mencionar todos). */
  mentionable?: boolean
  /** Novos membros recebem este cargo ao entrar (issue #975). */
  auto_assign?: boolean
  is_system?: boolean
  /** Cargo próprio de um bot: só ele o tem, e sai junto com ele. */
  bot_id?: string | null
  server_id?: string
  /** "Exibir membros separadamente" na lista. */
  hoist?: boolean
}

export type OverwriteTarget = 'role' | 'member'

/** Libera (allow) ou nega (deny) bits num canal para um cargo ou membro. */
export interface ChannelOverwrite {
  channel_id?: string
  target_type: OverwriteTarget
  target_id: string
  allow: number
  deny: number
}

export type ChannelKind = 'text' | 'voice' | 'forum'

/** Tem todos os bits de `want` (usa BigInt para suportar bits >= 31). */
export const has = (perms: number, want: number): boolean =>
  (toBits(perms) & toBits(want)) === toBits(want)

/** Tem pelo menos um dos bits de `mask`. */
export const hasAny = (perms: number, mask: number): boolean =>
  (toBits(perms) & toBits(mask)) !== 0n

/** Descarta bits desconhecidos e devolve inteiro seguro, como o servidor. */
export const normalize = (perms: number): number => Number(toBits(perms) & ALL_BITS)

export const everyoneRole = <R extends Role>(roles: R[]): R | undefined => roles.find((r) => r.is_default)

/** Cargos (sem o @everyone) que o membro tem, do mais alto para o mais baixo. */
export function rolesOfMember<R extends Role>(roles: R[], roleIds: string[] | undefined): R[] {
  const own = new Set(roleIds ?? [])
  return roles.filter((r) => !r.is_default && own.has(r.id)).sort((a, b) => b.position - a.position)
}

/** Permissões no servidor: dono e ADMINISTRATOR têm tudo; os demais somam o @everyone com os seus cargos. */
export function computeBase(ownerId: string | undefined, userId: string | undefined, everyone: number, memberRoles: Role[]): number {
  if (userId && userId === ownerId) return ALL_PERMISSIONS
  let perms = toBits(everyone)
  for (const r of memberRoles) perms |= toBits(r.permissions)
  if ((perms & toBits(Perm.ADMINISTRATOR)) !== 0n) return ALL_PERMISSIONS
  return Number(perms & ALL_BITS)
}

/** Aplica um par allow/deny: deny tira e allow põe. */
const apply = (perms: bigint, allow: bigint, deny: bigint): bigint => (perms & ~deny) | allow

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
  if (has(base, Perm.ADMINISTRATOR)) return ALL_PERMISSIONS
  const own = new Set(roleIds)
  const isEveryone = (o: ChannelOverwrite): boolean => o.target_type === 'role' && o.target_id === everyoneRoleId
  const isMyRole = (o: ChannelOverwrite): boolean => o.target_type === 'role' && o.target_id !== everyoneRoleId && own.has(o.target_id)
  const isMe = (o: ChannelOverwrite): boolean => o.target_type === 'member' && o.target_id === userId

  let perms = toBits(base)
  for (const o of overwrites.filter(isEveryone)) perms = apply(perms, toBits(o.allow), toBits(o.deny))
  const roles = overwrites.filter(isMyRole)
  perms = apply(
    perms,
    roles.reduce((sum, o) => sum | toBits(o.allow), 0n),
    roles.reduce((sum, o) => sum | toBits(o.deny), 0n)
  )
  for (const o of overwrites.filter(isMe)) perms = apply(perms, toBits(o.allow), toBits(o.deny))
  return implicitChannel(Number(perms & ALL_BITS), channelType)
}

const TEXT_NEEDS_SEND = toBits(
  combine(Perm.ATTACH_FILES, Perm.MENTION_EVERYONE, Perm.SEND_TTS_MESSAGES)
)
const VOICE_NEEDS_CONNECT = toBits(
  combine(
    Perm.SPEAK,
    Perm.STREAM,
    Perm.MUTE_MEMBERS,
    Perm.DEAFEN_MEMBERS,
    Perm.MOVE_MEMBERS,
    Perm.DISCONNECT_MEMBERS,
    Perm.USE_SOUNDBOARD,
    Perm.LOCK_VOICE_CHANNEL
  )
)

/** Sem ver nada vale; sem enviar não anexa, menciona todos nem manda TTS; em voz, sem conectar não fala, modera nem tranca. */
function implicitChannel(perms: number, channelType: ChannelKind): number {
  let bits = toBits(perms)
  if ((bits & toBits(Perm.VIEW_CHANNEL)) === 0n) return 0
  if ((bits & toBits(Perm.SEND_MESSAGES)) === 0n) bits &= ~TEXT_NEEDS_SEND
  if (channelType === 'voice' && (bits & toBits(Perm.CONNECT)) === 0n) bits &= ~VOICE_NEEDS_CONNECT
  return Number(bits)
}

/** Cor do cargo (número guardado no servidor) em "#rrggbb"; sem cor, undefined. */
export function roleColorCss(color: number | null | undefined): string | undefined {
  if (color == null || color < 0) return undefined
  return `#${color.toString(16).padStart(6, '0')}`
}

// Hierarquia e mensagens de erro: cópia de frontend/.../servers/lib/permissions.ts.

/** Só se liga ou desliga o que o ator mesmo tem (ADMINISTRATOR pode tudo). */
export function canGrant(actorPerms: number, changed: number): boolean {
  if (has(actorPerms, Perm.ADMINISTRATOR)) return true
  return (toBits(normalize(changed)) & ~toBits(actorPerms)) === 0n
}

/** Posição do cargo mais alto da lista (0 = só @everyone). */
export function highestPosition(roles: Role[]): number {
  return roles.reduce((highest, r) => Math.max(highest, r.position), 0)
}

/** O dono mexe em qualquer cargo; os demais só nos que estão abaixo do seu mais alto. */
export function canManageRole(
  isOwner: boolean,
  actorHighest: number,
  rolePosition: number
): boolean {
  return isOwner || actorHighest > rolePosition
}

/**
 * O ator pode dar ou tirar cargos do alvo? Os cargos do dono só ele mesmo mexe
 * (em si, qualquer cargo); nos demais, o próprio ator incluso, vale só a
 * hierarquia de cada cargo (canManageRole).
 */
export function canEditRolesOf(
  ownerId: string | undefined,
  actorId: string | undefined,
  targetId: string
): boolean {
  return targetId !== ownerId || actorId === ownerId
}

/**
 * O ator pode expulsar, banir ou aplicar/abrir castigo no alvo? O dono nunca é
 * alvo; ninguém age sobre si mesmo; fora o dono, só quem tem cargo mais alto
 * que o do alvo.
 */
export function canActOn(
  ownerId: string | undefined,
  actorId: string | undefined,
  targetId: string,
  actorHighest: number,
  targetHighest: number
): boolean {
  if (!actorId || targetId === ownerId || actorId === targetId) return false
  if (actorId === ownerId) return true
  return actorHighest > targetHighest
}

/**
 * Pode alterar o apelido de outro membro: mesmo cargo ou superior.
 * Alvo não pode ser o dono (exceto se o próprio ator for o dono).
 */
export function canManageNicknameOf(
  ownerId: string | undefined,
  actorId: string | undefined,
  targetId: string,
  actorHighest: number,
  targetHighest: number
): boolean {
  if (!actorId) return false
  if (targetId === ownerId) return actorId === ownerId
  if (actorId === ownerId) return true
  return actorHighest >= targetHighest
}

/**
 * Pode silenciar, ensurdecer, desconectar ou mover o alvo em chamadas de voz?
 * O dono como ator sempre pode; nos demais casos compara sempre o cargo mais
 * alto de cada um (`actorHighest >= targetHighest`), sem imunidade especial
 * do dono como alvo e permitindo alternar em si mesmo.
 */
export function canModerateVoice(
  ownerId: string | undefined,
  actorId: string | undefined,
  actorHighest: number,
  targetHighest: number
): boolean {
  if (!actorId) return false
  if (actorId === ownerId) return true
  return actorHighest >= targetHighest
}

const PERMISSION_ERROR_MESSAGES: Record<string, string> = {
  missing_permission: 'Você não tem permissão para isso.',
  not_member: 'Você não faz parte deste servidor.',
  role_hierarchy: 'Você só pode fazer isso com cargos e pessoas abaixo do seu cargo mais alto.',
  owner_roles: 'Só o dono do servidor mexe nos cargos dele.',
  cannot_grant: 'Você não pode dar ou tirar uma permissão que você mesmo não tem.',
  banned: 'Você foi banido deste servidor.',
  everyone_role: 'O cargo @everyone não pode ser renomeado, movido nem apagado.',
  bot_role: 'O cargo Bots é fixo do servidor e não pode ser apagado, movido nem atribuído a outros usuários.',
  managed_role: 'Este cargo é de um bot: ninguém mais o recebe, e ele sai junto com o bot.',
  auto_assign_admin_only: 'Apenas administradores podem configurar a atribuição automática de cargos.',
  auto_assign_admin_role:
    'Cargos com permissão de Administrador não podem ser atribuídos automaticamente.',
  too_many_roles: 'O servidor atingiu o limite de cargos.',
  role_not_found: 'Esse cargo não existe mais.',
  member_not_found: 'Essa pessoa não está mais no servidor.',
  ban_not_found: 'Essa pessoa não está banida.',
  owner_cannot_leave: 'O dono não pode sair do servidor. Apague o servidor ou passe o cargo antes.',
  self: 'Você não pode fazer isso consigo mesmo.',
  channel_not_found: 'Esse canal não existe ou você não tem acesso a ele.',
  invalid_target: 'Cargo ou membro não encontrado neste servidor.',
  invalid_nickname: 'Apelido inválido: até 32 caracteres, sem caracteres invisíveis ou de controle.',
  invalid_emoji: 'Escolha um emoji só.',
  system_channel: 'Esse canal é fixo do servidor: não pode ser alterado nem ter mensagens excluídas.'
}
/** Mensagem em português para os códigos de erro de permissão do servidor. */
export function permissionError(code: string | undefined, fallback = 'Algo deu errado'): string {
  if (!code) return fallback
  return PERMISSION_ERROR_MESSAGES[code] ?? fallback
}

/** "#rrggbb" do seletor de cor para o número do cargo (inválido = null). */
export function parseColorCss(css: string): number | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(css.trim())
  return match ? parseInt(match[1], 16) : null
}
