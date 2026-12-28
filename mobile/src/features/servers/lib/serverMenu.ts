// Adaptado do desktop (frontend/src/renderer/src/features/servers/lib/serverMenu.ts): aqui o menu só abre com o servidor
// na mão, e as configurações levam à tela delas (sem submenu). Mudou lá, mude aqui.

export type ServerMenuItem =
  | 'markRead'
  | 'invite'
  | 'publishMatch'
  | 'mute'
  | 'notifications'
  | 'hideMuted'
  | 'settings'
  | 'level'
  | 'profile'
  | 'nickname'
  | 'memberProfile'
  | 'createChannel'
  | 'createCategory'
  | 'events'
  | 'boasVindas'
  | 'moveTo'
  | 'report'
  | 'leave'
  | 'delete'

export interface ServerMenuContext {
  canInvite: boolean
  canChangeOwnNickname: boolean
  canOpenSettings: boolean
  /** Gerenciar canais: criar canal e categoria. */
  canManageChannels: boolean
  isOwner: boolean
  /** O servidor tem regras ou perguntas para rever (ADR 0119). */
  canReviewWelcome: boolean
}

/** Quando cada item aparece; o que não está aqui aparece sempre. */
const RULES: Partial<Record<ServerMenuItem, (c: ServerMenuContext) => boolean>> = {
  // Quem tem CREATE_INVITE convida (por padrão, todo membro).
  invite: (c) => c.canInvite,
  settings: (c) => c.canOpenSettings,
  // O próprio apelido neste servidor ("Alterar apelido", todo mundo por padrão).
  nickname: (c) => c.canChangeOwnNickname,
  createChannel: (c) => c.canManageChannels,
  createCategory: (c) => c.canManageChannels,
  boasVindas: (c) => c.canReviewWelcome,
  // Ninguém denuncia o próprio servidor.
  report: (c) => !c.isOwner,
  // O dono não sai: apaga o servidor.
  leave: (c) => !c.isOwner,
  delete: (c) => c.isOwner
}

/** O menu de dentro (tocar no nome do servidor): uma lista só, nesta ordem. */
const INSIDE_ITEMS: ServerMenuItem[] = ['invite', 'publishMatch', 'createChannel', 'createCategory', 'hideMuted', 'profile', 'nickname', 'memberProfile', 'events', 'boasVindas', 'notifications', 'settings', 'report', 'leave', 'delete']

/** O menu do ícone (segurar o servidor no trilho): grupos separados, como no Discord. */
const RAIL_GROUPS: ServerMenuItem[][] = [
  ['markRead'],
  ['invite', 'publishMatch'],
  ['mute', 'notifications', 'hideMuted'],
  ['settings', 'level', 'profile', 'nickname', 'memberProfile', 'boasVindas'],
  ['createChannel', 'createCategory', 'events'],
  ['moveTo'],
  ['report', 'leave', 'delete']
]

const shown = (items: ServerMenuItem[], context: ServerMenuContext): ServerMenuItem[] => items.filter((item) => RULES[item]?.(context) ?? true)

/** Os grupos do menu de dentro (um só). */
export function insideMenuGroups(context: ServerMenuContext): ServerMenuItem[][] {
  return [shown(INSIDE_ITEMS, context)]
}

/** Os grupos do menu do ícone; grupo sem itens some. */
export function railMenuGroups(context: ServerMenuContext): ServerMenuItem[][] {
  return RAIL_GROUPS.map((group) => shown(group, context)).filter((group) => group.length > 0)
}
