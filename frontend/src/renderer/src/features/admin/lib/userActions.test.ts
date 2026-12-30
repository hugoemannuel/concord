import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import type { UserDetail, UserRow } from '../api/admin'
import {
  ACTION_COPY,
  actionDoneMessage,
  actionErrorMessage,
  actionRequest,
  MAX_REASON,
  noActionsReason,
  rowAfterAction,
  visibleActions
} from './userActions'

const detail = (over: Partial<UserDetail> = {}): UserDetail => ({
  id: 'u1',
  username: 'bruno',
  display_name: 'Bruno',
  avatar_url: '',
  email: 'b@x.com',
  email_verified_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  suspended_at: null,
  removed: false,
  is_bot: false,
  team: false,
  founder: false,
  online: false,
  servers: [],
  servers_total: 0,
  badges: [],
  last_device: null,
  ...over
})

describe('visibleActions', () => {
  it('conta comum: encerrar, resetar a senha, suspender e dar Fundador', () => {
    expect(visibleActions(detail(), 'eu')).toEqual([
      'encerrar-sessoes',
      'resetar-senha',
      'suspender',
      'dar-fundador',
      'dar-moderador',
      'remover-castigo'
    ])
  })
  it('resetar a senha não aparece em conta do time (a senha provisória abriria o painel) nem na sua', () => {
    expect(visibleActions(detail({ team: true }), 'eu')).not.toContain('resetar-senha')
    expect(visibleActions(detail({ id: 'eu' }), 'eu')).not.toContain('resetar-senha')
    expect(visibleActions(detail(), null)).not.toContain('resetar-senha')
    // As outras ações continuam valendo para conta do time.
    expect(visibleActions(detail({ team: true }), 'eu')).toContain('encerrar-sessoes')
  })
  it('e-mail por confirmar ganha "confirmar"; suspensa troca por reativar; Fundador troca por tirar', () => {
    expect(
      visibleActions(
        detail({ email_verified_at: null, suspended_at: '2026-12-01T00:00:00Z', founder: true }),
        'eu'
      )
    ).toEqual([
      'confirmar-email',
      'encerrar-sessoes',
      'resetar-senha',
      'reativar',
      'tirar-fundador',
      'dar-moderador',
      'remover-castigo'
    ])
  })
  it('moderador global: tira de quem é e dá a quem não é; o time não precisa', () => {
    expect(visibleActions(detail({ moderator: true }), 'eu')).toContain('tirar-moderador')
    expect(visibleActions(detail({ moderator: true }), 'eu')).not.toContain('dar-moderador')
    expect(visibleActions(detail({ team: true }), 'eu')).not.toContain('dar-moderador')
    expect(actionRequest('dar-moderador', 'u1')).toEqual({ method: 'PUT', path: '/usuarios/u1/moderador' })
    expect(actionRequest('tirar-moderador', 'u1')).toEqual({ method: 'DELETE', path: '/usuarios/u1/moderador' })
  })
  it('bot e conta apagada não têm ação nenhuma', () => {
    expect(visibleActions(detail({ is_bot: true }), 'eu')).toEqual([])
    expect(visibleActions(detail({ removed: true }), 'eu')).toEqual([])
  })
  it('bot da comunidade só suspende e reativa', () => {
    const bot = { is_bot: true, community_bot: true }
    expect(visibleActions(detail(bot), 'eu')).toEqual(['suspender'])
    expect(visibleActions(detail({ ...bot, suspended_at: '2026-01-01T00:00:00Z' }), 'eu')).toEqual([
      'reativar'
    ])
    expect(noActionsReason(detail(bot), 'eu')).toBeNull()
  })
  it('sem saber quem sou (myId nulo), trata como a própria conta: nada destrutivo', () => {
    expect(visibleActions(detail({ founder: true }), null)).toEqual([])
    expect(visibleActions(detail({ email_verified_at: null }), null)).toEqual([
      'confirmar-email',
      'dar-fundador'
    ])
  })
  it('na própria conta, nada que derrube ou tire: sem encerrar, suspender e tirar Fundador', () => {
    expect(visibleActions(detail({ id: 'eu', founder: true }), 'eu')).toEqual([])
    expect(visibleActions(detail({ id: 'eu', email_verified_at: null }), 'eu')).toEqual([
      'confirmar-email',
      'dar-fundador'
    ])
  })
})

describe('actionRequest', () => {
  it('cada ação vai à sua rota', () => {
    expect(actionRequest('confirmar-email', 'u1')).toEqual({
      method: 'POST',
      path: '/usuarios/u1/confirmar-email'
    })
    expect(actionRequest('encerrar-sessoes', 'u1')).toEqual({
      method: 'POST',
      path: '/usuarios/u1/encerrar-sessoes'
    })
    expect(actionRequest('resetar-senha', 'u1')).toEqual({
      method: 'POST',
      path: '/usuarios/u1/resetar-senha'
    })
    expect(actionRequest('reativar', 'u1')).toEqual({
      method: 'POST',
      path: '/usuarios/u1/reativar'
    })
    expect(actionRequest('dar-fundador', 'u1')).toEqual({
      method: 'PUT',
      path: '/usuarios/u1/fundador'
    })
    expect(actionRequest('tirar-fundador', 'u1')).toEqual({
      method: 'DELETE',
      path: '/usuarios/u1/fundador'
    })
  })
  it('suspender leva o motivo aparado e cortado no limite; vazio não vai', () => {
    expect(actionRequest('suspender', 'u1', '  spam  ')).toEqual({
      method: 'POST',
      path: '/usuarios/u1/suspender',
      body: { motivo: 'spam' }
    })
    expect(actionRequest('suspender', 'u1', ' ')).toEqual({
      method: 'POST',
      path: '/usuarios/u1/suspender',
      body: {}
    })
    expect(actionRequest('suspender', 'u1', 'x'.repeat(300)).body).toEqual({
      motivo: 'x'.repeat(MAX_REASON)
    })
  })
  it('o id vai escapado na URL', () => {
    expect(actionRequest('reativar', 'a/b').path).toBe('/usuarios/a%2Fb/reativar')
  })
})

describe('textos das ações', () => {
  it('toda ação tem rótulo, título, efeito e botão', () => {
    for (const copy of Object.values(ACTION_COPY)) {
      expect(copy.label && copy.title && copy.effect && copy.confirm && copy.done).toBeTruthy()
    }
  })
  it('depois da ação: o efeito, ou que nada mudou', () => {
    expect(actionDoneMessage('suspender', true)).toBe('Conta suspensa.')
    expect(actionDoneMessage('suspender', false)).toBe('Nada mudou: a conta já estava assim.')
  })
  it('erro: a mensagem do servidor, senão a padrão', () => {
    expect(
      actionErrorMessage(
        new ApiError(403, 'x', undefined, {
          error: 'você não pode fazer isso na sua própria conta'
        })
      )
    ).toBe('você não pode fazer isso na sua própria conta')
    expect(actionErrorMessage(new ApiError(0, 'Request timed out'))).toBe(
      'Não foi possível concluir. Tente de novo.'
    )
    expect(actionErrorMessage(new Error('boom'))).toBe('Não foi possível concluir. Tente de novo.')
  })
})

describe('resetar a senha', () => {
  it('o aviso diz qual é a senha provisória e que a pessoa sai de todos os aparelhos', () => {
    const copy = ACTION_COPY['resetar-senha']
    expect(copy.danger).toBe(true)
    expect(copy.effect).toContain('salinha@2026')
    expect(copy.effect).toContain('sai de todos os aparelhos')
    expect(actionDoneMessage('resetar-senha', true)).toContain('salinha@2026')
  })
})

describe('noActionsReason', () => {
  it('diz por que bot, conta apagada e a sua própria (sem nada a fazer) não têm ações', () => {
    expect(noActionsReason(detail({ is_bot: true }), 'eu')).toBe(
      'Conta de bot: o painel não age sobre ela.'
    )
    expect(noActionsReason(detail({ removed: true }), 'eu')).toBe(
      'Conta apagada: o painel não age sobre ela.'
    )
    expect(noActionsReason(detail({ id: 'eu', founder: true }), 'eu')).toBe(
      'Nada a fazer na sua própria conta.'
    )
    expect(noActionsReason(detail(), 'eu')).toBeNull()
  })
})

describe('rowAfterAction', () => {
  const row: UserRow = {
    id: 'u1',
    username: 'bruno',
    display_name: 'Bruno',
    avatar_url: '',
    created_at: '2026-01-01T00:00:00Z',
    verified: false,
    suspended: false,
    is_bot: false,
    team: false
  }
  it('a linha da busca acompanha a ação (marcadores sem ficar velhos)', () => {
    expect(rowAfterAction(row, 'confirmar-email')).toEqual({ ...row, verified: true })
    expect(rowAfterAction(row, 'suspender')).toEqual({ ...row, suspended: true })
    expect(rowAfterAction({ ...row, suspended: true }, 'reativar')).toEqual(row)
  })
  it('ação que não aparece na linha não muda nada', () => {
    expect(rowAfterAction(row, 'encerrar-sessoes')).toBe(row)
    expect(rowAfterAction(row, 'dar-fundador')).toBe(row)
  })
})
