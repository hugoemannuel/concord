import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import type { ServerDetail, ServerRow } from '../api/admin'
import {
  allServerProfileEmpty,
  cleanServerPayload,
  cleanServerRowPatch,
  deleteServerPayload,
  MAX_SERVER_NAME,
  performServerAction,
  renameServerPayload,
  revokeInvitesPayload,
  serverActionDoneMessage,
  serverCleanOptions,
  serverMarkers,
  serverProfileTextEntries,
  serverRowAfterPatch,
  serverSituation,
  suspendServerPayload,
  toggleServerCleanItem,
  transferCandidates,
  transferOwnerPayload,
  transferOwnerRowPatch,
  validateCleanServerForm,
  validateDeleteConfirmation,
  validateDeleteServerForm,
  validateRenameForm,
  validateRevokeInvitesForm,
  validateServerCleanItems,
  validateServerName,
  validateSuspendReason,
  validateTransferForm,
  validateTransferOwner,
  visibleServerActions
} from './serverActions'

const server = (over: Partial<ServerDetail> = {}): ServerDetail => ({
  id: 's1',
  name: 'Clube',
  icon_url: 'https://cdn/i.png',
  owner: { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '' },
  members: 5,
  level: 2,
  created_at: '2026-01-01T12:00:00Z',
  channels: [],
  members_list: [
    { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '', joined_at: '2026-01-01' },
    { id: 'u2', username: 'bia', display_name: 'Bia', avatar_url: '', joined_at: '2026-01-02' },
    {
      id: 'b1',
      username: 'salinhabot',
      display_name: 'Bot',
      avatar_url: '',
      joined_at: '2026-01-03',
      is_bot: true
    }
  ],
  invites_pending: 1,
  has_invite_link: true,
  ...over
})

describe('visibleServerActions', () => {
  it('servidor ativo comum mostra todas as 6 ações (com suspender)', () => {
    expect(visibleServerActions(server())).toEqual([
      'suspender',
      'renomear',
      'limpar',
      'transferir-posse',
      'revogar-convites',
      'apagar'
    ])
  })

  it('servidor suspenso troca suspender por reativar', () => {
    expect(visibleServerActions(server({ suspended_at: '2026-12-28T10:00:00Z' }))).toEqual([
      'reativar',
      'renomear',
      'limpar',
      'transferir-posse',
      'revogar-convites',
      'apagar'
    ])
  })

  it('servidor oficial esconde suspender/reativar, transferir-posse e apagar', () => {
    expect(visibleServerActions(server({ official: true }))).toEqual([
      'renomear',
      'limpar',
      'revogar-convites'
    ])
  })
})

describe('transferCandidates', () => {
  it('filtra apenas membros humanos diferentes do dono', () => {
    const candidates = transferCandidates(server())
    expect(candidates.map((m) => m.id)).toEqual(['u2'])
    expect(transferCandidates(server({ members_list: null }))).toEqual([])
  })
})

describe('serverMarkers e serverSituation', () => {
  it('monta selos Oficial e Suspenso', () => {
    expect(serverMarkers({})).toEqual([])
    expect(serverMarkers({ official: true })).toEqual(['Oficial'])
    expect(serverMarkers({ suspended_at: '2026-12-28T10:00:00Z' })).toEqual(['Suspenso'])
    expect(serverMarkers({ official: true, suspended_at: '2026-12-28T10:00:00Z' })).toEqual([
      'Oficial',
      'Suspenso'
    ])
  })

  it('formata situação ativa e suspensa com data', () => {
    expect(serverSituation({ suspended_at: null })).toBe('Ativo')
    expect(serverSituation({ suspended_at: '2026-12-28T15:00:00Z' }, 'UTC')).toBe(
      'Suspenso em 28/12/2026'
    )
  })
})

describe('serverCleanOptions, empty e entradas de texto', () => {
  it('sem profile deixa tudo habilitado sem prévia e não considera vazio', () => {
    const opts = serverCleanOptions(undefined)
    expect(opts.map((o) => o.item)).toEqual(['icone', 'descricao', 'banner', 'faixa', 'tag'])
    expect(opts.every((o) => !o.empty && o.preview === null)).toBe(true)
    expect(allServerProfileEmpty(undefined)).toBe(false)
    expect(serverProfileTextEntries(undefined)).toEqual([])
  })

  it('com profile marca itens vazios e gera prévia curta para descrição e tag', () => {
    const profile = {
      has_icon: true,
      description: 'Um servidor de amigos para jogar à noite',
      has_banner: false,
      has_strip: false,
      tag_name: 'NOITE'
    }
    const opts = serverCleanOptions(profile)
    expect(opts).toEqual([
      { item: 'icone', label: 'Ícone', preview: null, empty: false },
      {
        item: 'descricao',
        label: 'Descrição',
        preview: 'Um servidor de amigos para jogar à noite',
        empty: false
      },
      { item: 'banner', label: 'Banner', preview: null, empty: true },
      { item: 'faixa', label: 'Faixa', preview: null, empty: true },
      { item: 'tag', label: 'Tag', preview: 'NOITE', empty: false }
    ])
    expect(allServerProfileEmpty(profile)).toBe(false)
    expect(serverProfileTextEntries(profile)).toEqual([
      { label: 'Descrição', value: 'Um servidor de amigos para jogar à noite' },
      { label: 'Tag', value: 'NOITE' }
    ])
  })

  it('quando tudo está vazio reporta allServerProfileEmpty', () => {
    const empty = {
      has_icon: false,
      description: '   ',
      has_banner: false,
      has_strip: false,
      tag_name: ''
    }
    expect(allServerProfileEmpty(empty)).toBe(true)
    expect(serverProfileTextEntries(empty)).toEqual([])
  })

  it('toggleServerCleanItem adiciona e remove mantendo a ordem canônica', () => {
    const a = toggleServerCleanItem([], 'tag')
    expect(a).toEqual(['tag'])
    const b = toggleServerCleanItem(a, 'icone')
    expect(b).toEqual(['icone', 'tag'])
    expect(toggleServerCleanItem(b, 'tag')).toEqual(['icone'])
  })
})

describe('validações', () => {
  it('motivo da suspensão é obrigatório e limitado a 200 caracteres', () => {
    expect(validateSuspendReason('   ')).toBe('Informe o motivo da suspensão.')
    expect(validateSuspendReason('a'.repeat(201))).toContain('200')
    expect(validateSuspendReason('Violação das regras')).toBeNull()
  })

  it('nome do servidor entre 1 e 100 caracteres', () => {
    expect(validateServerName('')).toBe('Informe o novo nome do servidor.')
    expect(validateServerName('a'.repeat(MAX_SERVER_NAME + 1))).toContain('100')
    expect(validateServerName('Novo Clube')).toBeNull()
  })

  it('confirmação de exclusão exige nome exato (com trim)', () => {
    expect(validateDeleteConfirmation('clube', 'Clube')).toBe(
      'Digite o nome exato do servidor para confirmar.'
    )
    expect(validateDeleteConfirmation('  Clube  ', 'Clube')).toBeNull()
  })

  it('itens de limpeza e novo dono obrigatórios', () => {
    expect(validateServerCleanItems([])).toBe('Selecione pelo menos um item para limpar.')
    expect(validateServerCleanItems(['icone'])).toBeNull()
    expect(validateTransferOwner('  ')).toBe('Escolha o membro que receberá a posse.')
    expect(validateTransferOwner('u2')).toBeNull()
  })

  it('validações combinadas checam campo e motivo opcional', () => {
    const longReason = 'x'.repeat(201)
    expect(validateRenameForm('Ok', longReason)).toContain('200')
    expect(validateRenameForm('Ok', 'motivo')).toBeNull()
    expect(validateCleanServerForm(['banner'], longReason)).toContain('200')
    expect(validateCleanServerForm(['banner'], '')).toBeNull()
    expect(validateTransferForm('u2', longReason)).toContain('200')
    expect(validateTransferForm('u2', 'acordo')).toBeNull()
    expect(validateDeleteServerForm('Clube', 'Clube', longReason)).toContain('200')
    expect(validateDeleteServerForm('Clube', 'Clube', '')).toBeNull()
    expect(validateRevokeInvitesForm(longReason)).toContain('200')
    expect(validateRevokeInvitesForm('vazamento')).toBeNull()
  })
})

describe('payloads e patches de linha', () => {
  it('monta payloads com trim e omite motivo vazio', () => {
    expect(suspendServerPayload('  spam  ')).toEqual({ motivo: 'spam' })
    expect(deleteServerPayload(' Clube ', '')).toEqual({ confirmacao: 'Clube' })
    expect(deleteServerPayload('Clube', ' pedido ')).toEqual({
      confirmacao: 'Clube',
      motivo: 'pedido'
    })
    expect(renameServerPayload(' Novo ', ' ajuste ')).toEqual({ nome: 'Novo', motivo: 'ajuste' })
    expect(cleanServerPayload(['icone', 'tag'], '')).toEqual({ itens: ['icone', 'tag'] })
    expect(transferOwnerPayload(' u2 ', ' saída ')).toEqual({
      novo_dono_id: 'u2',
      motivo: 'saída'
    })
    expect(revokeInvitesPayload('')).toEqual({})
    expect(revokeInvitesPayload(' link vazado ')).toEqual({ motivo: 'link vazado' })
  })

  it('patches otimistas para ícone, dono e linha', () => {
    expect(cleanServerRowPatch(['banner'])).toEqual({})
    expect(cleanServerRowPatch(['icone', 'banner'])).toEqual({ icon_url: '' })
    expect(transferOwnerRowPatch(undefined)).toEqual({})
    expect(
      transferOwnerRowPatch({
        id: 'u2',
        username: 'bia',
        display_name: 'Bia',
        avatar_url: 'a.png',
        joined_at: '2026-01-02'
      })
    ).toEqual({
      owner: { id: 'u2', username: 'bia', display_name: 'Bia', avatar_url: 'a.png' }
    })

    const row: ServerRow = {
      id: 's1',
      name: 'Clube',
      icon_url: 'x',
      owner: { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '' },
      members: 2,
      level: null,
      created_at: '2026-01-01'
    }
    expect(serverRowAfterPatch(row, {})).toBe(row)
    expect(serverRowAfterPatch(row, { name: 'Outro' }).name).toBe('Outro')
  })
})

describe('performServerAction e toasts', () => {
  it('mensagens de sucesso e sem alteração', () => {
    expect(serverActionDoneMessage('suspender', true)).toBe('Servidor suspenso.')
    expect(serverActionDoneMessage('reativar', true)).toBe('Servidor reativado.')
    expect(serverActionDoneMessage('renomear', true)).toBe('Nome do servidor atualizado.')
    expect(serverActionDoneMessage('limpar', true)).toBe('Itens do servidor limpos.')
    expect(serverActionDoneMessage('transferir-posse', true)).toBe('Posse transferida.')
    expect(serverActionDoneMessage('revogar-convites', true)).toBe('Convites revogados.')
    expect(serverActionDoneMessage('apagar', true)).toBe('Servidor apagado.')
    expect(serverActionDoneMessage('renomear', false)).toBe(
      'Nada mudou: o servidor já estava assim.'
    )
  })

  it('executa ação com toast de sucesso, info ou erro', async () => {
    const toast = { success: vi.fn(), info: vi.fn(), error: vi.fn() }
    const ok = await performServerAction('suspender', async () => ({ changed: true }), toast)
    expect(ok).toEqual({ ok: true, changed: true, error: null })
    expect(toast.success).toHaveBeenCalledWith('Servidor suspenso.')

    const noop = await performServerAction('revogar-convites', async () => ({ changed: false }), toast)
    expect(noop).toEqual({ ok: true, changed: false, error: null })
    expect(toast.info).toHaveBeenCalledWith('Nada mudou: o servidor já estava assim.')

    const fail = await performServerAction(
      'apagar',
      async () => {
        throw new ApiError(403, 'Servidor oficial não pode ser apagado.', {
          error: 'Servidor oficial não pode ser apagado.'
        })
      },
      toast
    )
    expect(fail).toEqual({
      ok: false,
      changed: false,
      error: 'Servidor oficial não pode ser apagado.'
    })
    expect(toast.error).toHaveBeenCalledWith('Servidor oficial não pode ser apagado.')
  })
})
