import { ApiError } from '../../../shared/api/client'
import type { UserDetail, UserRow } from '../api/admin'

// Ações do painel numa conta (ADR 0097). As travas valem no servidor; aqui só
// se escondem os botões que ele recusaria.

export type UserActionKind =
  | 'confirmar-email'
  | 'encerrar-sessoes'
  | 'resetar-senha'
  | 'suspender'
  | 'reativar'
  | 'dar-fundador'
  | 'tirar-fundador'
  | 'dar-moderador'
  | 'tirar-moderador'
  | 'remover-castigo'

/** Limite do motivo da suspensão (fica só na auditoria). */
export const MAX_REASON = 200

export interface ActionCopy {
  /** Texto do botão no detalhe. */
  label: string
  /** Título do modal de confirmação. */
  title: string
  /** O que acontece, em uma frase. */
  effect: string
  /** Botão que confirma. */
  confirm: string
  /** Toast depois que deu certo. */
  done: string
  /** Derruba ou tira algo: botão vermelho. */
  danger: boolean
}

export const ACTION_COPY: Record<UserActionKind, ActionCopy> = {
  'confirmar-email': {
    label: 'Confirmar e-mail',
    title: 'Confirmar o e-mail?',
    effect: 'A conta passa a valer como se a pessoa tivesse aberto o link do e-mail.',
    confirm: 'Confirmar e-mail',
    done: 'E-mail confirmado.',
    danger: false
  },
  'encerrar-sessoes': {
    label: 'Encerrar sessões',
    title: 'Encerrar todas as sessões?',
    effect: 'A pessoa sai da conta em todos os aparelhos e precisa entrar de novo.',
    confirm: 'Encerrar sessões',
    done: 'Sessões encerradas.',
    danger: true
  },
  'resetar-senha': {
    label: 'Resetar senha',
    title: 'Resetar a senha?',
    effect:
      'A senha da conta vira salinha@2026 e a pessoa sai de todos os aparelhos. Passe a senha para ela e peça para trocar em Minha conta, nas Configurações, assim que entrar.',
    confirm: 'Resetar senha',
    done: 'Senha resetada: agora é salinha@2026.',
    danger: true
  },
  suspender: {
    label: 'Suspender',
    title: 'Suspender a conta?',
    effect:
      'A pessoa sai de todos os aparelhos e não consegue entrar até alguém do time reativar a conta.',
    confirm: 'Suspender',
    done: 'Conta suspensa.',
    danger: true
  },
  reativar: {
    label: 'Reativar',
    title: 'Reativar a conta?',
    effect: 'A pessoa volta a conseguir entrar.',
    confirm: 'Reativar',
    done: 'Conta reativada.',
    danger: false
  },
  'dar-fundador': {
    label: 'Dar Fundador',
    title: 'Dar o Fundador?',
    effect: 'A conta ganha o badge Fundador e passa a ver o painel de observabilidade.',
    confirm: 'Dar Fundador',
    done: 'Fundador dado.',
    danger: false
  },
  'tirar-fundador': {
    label: 'Tirar Fundador',
    title: 'Tirar o Fundador?',
    effect: 'A conta perde o badge Fundador e o acesso ao painel de observabilidade.',
    confirm: 'Tirar Fundador',
    done: 'Fundador tirado.',
    danger: true
  },
  'dar-moderador': {
    label: 'Tornar moderador global',
    title: 'Tornar moderador global?',
    effect:
      'A pessoa passa a suspender, banir e reativar contas em toda a Salinha, direto pelo perfil. Ela não age sobre o time, outros moderadores nem punições do time, e tudo fica na auditoria.',
    confirm: 'Tornar moderador',
    done: 'Agora é moderador global.',
    danger: false
  },
  'tirar-moderador': {
    label: 'Tirar moderador global',
    title: 'Tirar o moderador global?',
    effect: 'A pessoa deixa de suspender e banir contas. As punições que ela já aplicou continuam valendo.',
    confirm: 'Tirar moderador',
    done: 'Moderador global tirado.',
    danger: true
  },
  'remover-castigo': {
    label: 'Remover castigo',
    title: 'Remover castigo?',
    effect: 'Remove todos os castigos ativos dessa pessoa em qualquer servidor.',
    confirm: 'Remover castigo',
    done: 'Castigo removido.',
    danger: false
  }
}

/** Bot da comunidade: só suspender e reativar. Os do sistema, nada. */
function botActions(d: UserDetail): UserActionKind[] {
  if (!d.community_bot) return []
  return [d.suspended_at ? 'reativar' : 'suspender']
}

/** O time já pode tudo o que o moderador global pode: para ele, só tirar. */
function moderatorActions(d: UserDetail): UserActionKind[] {
  if (d.moderator) return ['tirar-moderador']
  return d.team ? [] : ['dar-moderador']
}

/** As ações que aparecem no detalhe, na ordem dos botões (myId nulo = ainda não sei quem sou). */
export function visibleActions(d: UserDetail, myId: string | null): UserActionKind[] {
  if (d.removed) return []
  if (d.is_bot) return botActions(d)
  // Sem saber quem sou ainda, pode ser a própria conta: nada destrutivo.
  const self = myId === null || d.id === myId
  const actions: UserActionKind[] = []
  if (!d.email_verified_at) actions.push('confirmar-email')
  if (!self) actions.push('encerrar-sessoes')
  // A senha provisória é conhecida do time: numa conta do time ela abriria o painel.
  if (!self && !d.team) actions.push('resetar-senha')
  if (d.suspended_at) actions.push('reativar')
  else if (!self) actions.push('suspender')
  if (!d.founder) actions.push('dar-fundador')
  else if (!self) actions.push('tirar-fundador')
  if (!self) actions.push(...moderatorActions(d), 'remover-castigo')
  return actions
}

export interface ActionRequest {
  method: 'POST' | 'PUT' | 'DELETE'
  /** Sob /admin. */
  path: string
  body?: { motivo?: string }
}

const ROUTES: Record<UserActionKind, { method: ActionRequest['method']; suffix: string }> = {
  'confirmar-email': { method: 'POST', suffix: 'confirmar-email' },
  'encerrar-sessoes': { method: 'POST', suffix: 'encerrar-sessoes' },
  'resetar-senha': { method: 'POST', suffix: 'resetar-senha' },
  suspender: { method: 'POST', suffix: 'suspender' },
  reativar: { method: 'POST', suffix: 'reativar' },
  'dar-fundador': { method: 'PUT', suffix: 'fundador' },
  'tirar-fundador': { method: 'DELETE', suffix: 'fundador' },
  'dar-moderador': { method: 'PUT', suffix: 'moderador' },
  'tirar-moderador': { method: 'DELETE', suffix: 'moderador' },
  'remover-castigo': { method: 'POST', suffix: 'remover-castigo' }
}

/** O pedido HTTP de cada ação; só a suspensão leva corpo (o motivo, se houver). */
export function actionRequest(kind: UserActionKind, id: string, reason = ''): ActionRequest {
  const { method, suffix } = ROUTES[kind]
  const req: ActionRequest = { method, path: `/usuarios/${encodeURIComponent(id)}/${suffix}` }
  if (kind !== 'suspender') return req
  const motivo = reason.trim().slice(0, MAX_REASON)
  return { ...req, body: motivo ? { motivo } : {} }
}

/** Toast depois da ação: o efeito, ou que já estava assim. */
export function actionDoneMessage(kind: UserActionKind, changed: boolean): string {
  return changed ? ACTION_COPY[kind].done : 'Nada mudou: a conta já estava assim.'
}

const ACTION_FAILED = 'Não foi possível concluir. Tente de novo.'

/** O erro que o servidor mandou (em português) ou o padrão. */
export function actionErrorMessage(err: unknown): string {
  const msg = err instanceof ApiError ? err.body.error : undefined
  return typeof msg === 'string' && msg ? msg : ACTION_FAILED
}

/** Por que a conta não tem ação nenhuma (bot, apagada ou a sua); null = tem. */
export function noActionsReason(d: UserDetail, myId: string | null): string | null {
  if (d.is_bot && !d.community_bot) return 'Conta de bot: o painel não age sobre ela.'
  if (d.removed) return 'Conta apagada: o painel não age sobre ela.'
  return visibleActions(d, myId).length === 0 ? 'Nada a fazer na sua própria conta.' : null
}

const ROW_CHANGES: Partial<Record<UserActionKind, Partial<UserRow>>> = {
  'confirmar-email': { verified: true },
  suspender: { suspended: true },
  reativar: { suspended: false },
  'dar-moderador': { moderator: true },
  'tirar-moderador': { moderator: false }
}

/** A linha da busca depois da ação (os marcadores não ficam velhos sem buscar de novo). */
export function rowAfterAction(row: UserRow, kind: UserActionKind): UserRow {
  const change = ROW_CHANGES[kind]
  return change ? { ...row, ...change } : row
}
