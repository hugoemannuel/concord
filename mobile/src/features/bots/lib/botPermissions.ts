// Cópia do desktop (frontend/src/renderer/src/features/bots/lib/botPermissions.ts): mantenha os dois iguais.
import { PERMISSION_GROUPS } from '../../servers/lib/permissionCatalog'
import { Perm, type PermName } from '../../servers/lib/permissions'

// O que um bot pode fazer num servidor, em frases para quem instala.

export interface PermissionLine {
  name: PermName
  bit: number
  label: string
  description: string
  /** Mexe em pessoas, canais ou no servidor: ganha um aviso. */
  strong: boolean
}

const STRONG = new Set<PermName>([
  'ADMINISTRATOR',
  'MANAGE_SERVER',
  'MANAGE_ROLES',
  'MANAGE_CHANNELS',
  'KICK_MEMBERS',
  'BAN_MEMBERS',
  'MANAGE_MESSAGES',
  'MENTION_EVERYONE'
])

/** Onde o texto do editor de cargos fala de pessoas, aqui fala do bot. */
const BOT_TEXT: Partial<Record<PermName, string>> = {
  ADMINISTRATOR: 'O bot pode tudo neste servidor, em todos os canais: apagar, banir, mudar cargos e configurações.',
  VIEW_CHANNEL: 'Enxergar os canais abertos a todos. Em canal privado, só se alguém der acesso.',
  SEND_MESSAGES: 'Escrever nos canais que ele enxerga.',
  MANAGE_ROLES: 'Criar cargos e dar ou tirar os que ficam abaixo do dele.',
  READ_MESSAGE_HISTORY: 'Voltar às mensagens antigas para responder ou reagir a elas.',
  USE_EXTERNAL_EMOJIS: 'Usar emojis e figurinhas que não são deste servidor.',
  CHANGE_NICKNAME: 'Mudar o próprio apelido neste servidor.'
}

const LINES: PermissionLine[] = PERMISSION_GROUPS.flatMap((g) => g.permissions).map((p) => ({
  name: p.name,
  bit: Perm[p.name],
  label: p.label,
  description: BOT_TEXT[p.name] ?? p.description,
  strong: STRONG.has(p.name)
}))

const isAdmin = (perms: number): boolean => (perms & Perm.ADMINISTRATOR) !== 0

/** As permissões em frases. Administrador já inclui as outras: vai sozinho. */
export function permissionLines(perms: number): PermissionLine[] {
  const wanted = isAdmin(perms) ? Perm.ADMINISTRATOR : perms
  return LINES.filter((l) => (wanted & l.bit) !== 0)
}

/** Do que o bot pede, o que a pessoa pode dar (o servidor recusa o resto). */
export function grantable(mine: number, wanted: number): number {
  return (isAdmin(mine) ? wanted : wanted & mine & ~Perm.ADMINISTRATOR) >>> 0
}

/** O que o bot pede e a pessoa não tem para dar. */
export function missingFrom(mine: number, wanted: number): PermissionLine[] {
  const can = grantable(mine, wanted)
  return permissionLines(wanted).filter((l) => (can & l.bit) === 0)
}

export const togglePermission = (perms: number, bit: number): number => (perms ^ bit) >>> 0

/** O que um bot novo pede (igual a botapp.DefaultPermissions). */
export const DEFAULT_BOT_PERMISSIONS =
  (Perm.VIEW_CHANNEL |
    Perm.SEND_MESSAGES |
    Perm.ATTACH_FILES |
    Perm.ADD_REACTIONS |
    Perm.READ_MESSAGE_HISTORY |
    Perm.USE_EXTERNAL_EMOJIS) >>>
  0

export interface BotPreset {
  id: 'conversar' | 'cargos' | 'moderar'
  label: string
  description: string
  permissions: number
}

export const BOT_PRESETS: BotPreset[] = [
  {
    id: 'conversar',
    label: 'Conversar',
    description: 'Escrever, reagir e mandar imagens. Serve para a maioria.',
    permissions: DEFAULT_BOT_PERMISSIONS
  },
  {
    id: 'cargos',
    label: 'Dar cargos',
    description: 'Conversar e também dar e tirar cargos.',
    permissions: (DEFAULT_BOT_PERMISSIONS | Perm.MANAGE_ROLES) >>> 0
  },
  {
    id: 'moderar',
    label: 'Ajudar na moderação',
    description: 'Conversar, apagar mensagens e expulsar.',
    permissions: (DEFAULT_BOT_PERMISSIONS | Perm.MANAGE_MESSAGES | Perm.KICK_MEMBERS) >>> 0
  }
]

export function presetOf(perms: number): BotPreset | null {
  return BOT_PRESETS.find((p) => p.permissions === perms >>> 0) ?? null
}

const SUMMARY_COUNT = 3

/** Uma linha só, para as listas. */
export function permissionSummary(perms: number): string {
  if (isAdmin(perms)) return 'Administrador (pode tudo)'
  const labels = permissionLines(perms).map((l) => l.label)
  if (labels.length === 0) return 'Nenhuma permissão'
  const rest = labels.length - SUMMARY_COUNT
  return labels.slice(0, SUMMARY_COUNT).join(', ') + (rest > 0 ? ` e mais ${rest}` : '')
}
