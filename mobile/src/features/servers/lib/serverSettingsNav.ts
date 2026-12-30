// Cópia do desktop (frontend/src/renderer/src/features/servers/lib/serverSettingsNav.ts): mantenha os dois iguais.
import { Perm, combine, hasAny } from './permissions'

// Seções das configurações do servidor (tela cheia, como as de usuário). Cada
// uma aparece para quem tem ao menos uma das permissões que ela usa.

export type ServerSettingsSectionId =
  | 'overview'
  | 'tag'
  | 'look'
  | 'emojis'
  | 'stickers'
  | 'sounds'
  | 'roles'
  | 'members'
  | 'bans'
  | 'invites'
  | 'welcome'
  | 'join-requests'
  | 'reports'
  | 'audit'
  | 'stats'
  | 'events'
  | 'bots'
  | 'webhooks'
  | 'plugins'
  | 'ranking'
  | 'salinhas-em-jogo'
  | 'level'

export interface ServerSettingsSection {
  id: ServerSettingsSectionId
  label: string
  /** Aparece para quem tem qualquer uma dessas permissões. */
  anyOf: number
  /**
   * A configuração dos eventos: só o dono e os cargos a que ele deu "Configurar eventos"
   * (nem o Administrador, só por ser Administrador).
   */
  eventsConfig?: boolean
}

const MEMBER_PERMS = combine(
  Perm.MANAGE_ROLES,
  Perm.KICK_MEMBERS,
  Perm.BAN_MEMBERS,
  Perm.MANAGE_NICKNAMES
)

export const SERVER_SETTINGS_SECTIONS: ServerSettingsSection[] = [
  { id: 'overview', label: 'Perfil do servidor', anyOf: Perm.MANAGE_SERVER },
  { id: 'tag', label: 'Tag do servidor', anyOf: Perm.MANAGE_SERVER },
  { id: 'look', label: 'Fundo', anyOf: Perm.MANAGE_SERVER },
  // Emojis, figurinhas e sons juntos, como no Discord: quem envia vê a lista
  // (edita e apaga os seus); com Gerenciar expressões, os de todos.
  { id: 'emojis', label: 'Emojis', anyOf: combine(Perm.ADD_EMOJIS, Perm.MANAGE_EXPRESSIONS) },
  {
    id: 'stickers',
    label: 'Figurinhas',
    anyOf: combine(Perm.ADD_STICKERS, Perm.MANAGE_EXPRESSIONS)
  },
  { id: 'sounds', label: 'Sons', anyOf: combine(Perm.ADD_SOUNDS, Perm.MANAGE_EXPRESSIONS) },
  { id: 'roles', label: 'Cargos', anyOf: Perm.MANAGE_ROLES },
  { id: 'members', label: 'Membros', anyOf: MEMBER_PERMS },
  { id: 'bans', label: 'Banimentos', anyOf: Perm.BAN_MEMBERS },
  // Link próprio e convites com validade (ADR 0114).
  { id: 'invites', label: 'Convites', anyOf: Perm.MANAGE_SERVER },
  // A apresentação de quem entra: mensagem, regras e perguntas (ADR 0119).
  { id: 'welcome', label: 'Boas-vindas', anyOf: Perm.MANAGE_SERVER },
  // Quem viu o servidor no rank global e pediu para entrar (#783; só administradores, #999).
  { id: 'join-requests', label: 'Pedidos de entrada', anyOf: Perm.ADMINISTRATOR },
  // Denúncias enviadas aos administradores do servidor (#792).
  { id: 'reports', label: 'Denúncias', anyOf: Perm.ADMINISTRATOR },
  { id: 'audit', label: 'Registro de auditoria', anyOf: Perm.VIEW_AUDIT_LOG },
  // Totais do servidor por período, nunca de quem (ADR 0120).
  { id: 'stats', label: 'Estatísticas', anyOf: Perm.MANAGE_SERVER },
  // O dono escolhe quais cargos criam, editam e excluem eventos (vale para todos os eventos).
  { id: 'events', label: 'Eventos', anyOf: 0, eventsConfig: true },
  // Bots da comunidade: pôr, tirar e o que cada um pode.
  { id: 'bots', label: 'Bots', anyOf: Perm.MANAGE_SERVER },
  // Endereços que mandam mensagem num canal, sem login.
  { id: 'webhooks', label: 'Webhooks', anyOf: Perm.MANAGE_SERVER },
  // Instalar e desinstalar plugins; cada membro liga os seus pela barra do canal.
  { id: 'plugins', label: 'Plugins', anyOf: Perm.MANAGE_SERVER },
  // Mostrar ou ocultar nome e ícone no rank global de servidores.
  { id: 'ranking', label: 'Rank global', anyOf: Perm.MANAGE_SERVER },
  // Participar ou não das vagas e duelos entre servidores (#829).
  { id: 'salinhas-em-jogo', label: 'Salinhas em Jogo', anyOf: Perm.MANAGE_SERVER },
  // Só leitura, por último (não vira a seção padrão): aparece para quem abre
  // qualquer outra; os membros veem o mesmo detalhamento pelo menu do servidor.
  { id: 'level', label: 'Nível', anyOf: combine(Perm.MANAGE_SERVER, MEMBER_PERMS) }
]

/**
 * As seções que essas permissões deixam abrir. A de Eventos é do dono e de quem
 * recebeu "Configurar eventos" (canConfigureEvents).
 */
export function visibleServerSections(
  perms: number,
  isOwner = false,
  canConfigureEvents = false
): ServerSettingsSection[] {
  return SERVER_SETTINGS_SECTIONS.filter((s) => {
    return s.eventsConfig ? isOwner || canConfigureEvents : hasAny(perms, s.anyOf)
  })
}

/** A seção pedida se ela é visível; senão a primeira que for (ou null). */
export function resolveServerSection(
  perms: number,
  wanted: ServerSettingsSectionId,
  isOwner = false,
  canConfigureEvents = false
): ServerSettingsSectionId | null {
  const visible = visibleServerSections(perms, isOwner, canConfigureEvents)
  if (visible.some((s) => s.id === wanted)) return wanted
  return visible[0]?.id ?? null
}

/** Alguma configuração do servidor está ao alcance (mostra o item no menu). */
export function canOpenServerSettings(perms: number, isOwner = false, canConfigureEvents = false): boolean {
  return visibleServerSections(perms, isOwner, canConfigureEvents).length > 0
}

/** O nome da seção aberta (título da tela); vazio se não há nenhuma. */
export function serverSectionLabel(
  sections: ServerSettingsSection[],
  id: ServerSettingsSectionId | null
): string {
  return sections.find((s) => s.id === id)?.label ?? ''
}
