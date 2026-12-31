import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import type { UserDetail, UserProfileSummary, UserRow } from '../api/admin'
import {
  allProfileEmpty,
  applyEditOutcome,
  cleanProfilePayload,
  cleanRowPatch,
  displayNamePayload,
  editDoneMessage,
  emailPayload,
  emailRowPatch,
  filledProfileItems,
  identityInitialValue,
  isIdentityEdit,
  performEdit,
  profileCleanOptions,
  profileTextEntries,
  rowAfterEdit,
  shortPreview,
  toggleCleanItem,
  usernamePayload,
  validateCleanForm,
  validateCleanItems,
  validateDisplayName,
  validateEmail,
  validateEmailForm,
  validateIdentityForm,
  validateReason,
  validateUsername,
  visibleEditActions
} from './userModeration'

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

const profile = (over: Partial<UserProfileSummary> = {}): UserProfileSummary => ({
  has_avatar: false,
  has_banner: false,
  bio: '',
  status_text: '',
  typing_phrase: '',
  ...over
})

describe('visibleEditActions', () => {
  it('conta humana comum tem as 4 ações', () => {
    expect(visibleEditActions(detail(), 'eu')).toEqual([
      'alterar-username',
      'alterar-nome',
      'alterar-email',
      'limpar-perfil'
    ])
  })
  it('conta do time esconde alterar-email, mas mantém as outras', () => {
    expect(visibleEditActions(detail({ team: true }), 'eu')).toEqual([
      'alterar-username',
      'alterar-nome',
      'limpar-perfil'
    ])
  })
  it('própria conta (ou myId nulo) só permite alterar @ e nome', () => {
    expect(visibleEditActions(detail({ id: 'eu' }), 'eu')).toEqual([
      'alterar-username',
      'alterar-nome'
    ])
    expect(visibleEditActions(detail(), null)).toEqual(['alterar-username', 'alterar-nome'])
  })
  it('conta removida e bot (mesmo community bot) não têm nenhuma ação de edição', () => {
    expect(visibleEditActions(detail({ removed: true }), 'eu')).toEqual([])
    expect(visibleEditActions(detail({ is_bot: true }), 'eu')).toEqual([])
    expect(visibleEditActions(detail({ is_bot: true, community_bot: true }), 'eu')).toEqual([])
  })
})

describe('itens do perfil', () => {
  it('filledProfileItems lista só os preenchidos e vazio se profile não veio', () => {
    expect(filledProfileItems(undefined)).toEqual([])
    expect(filledProfileItems(profile())).toEqual([])
    expect(
      filledProfileItems(profile({ has_avatar: true, bio: 'Oi', typing_phrase: 'escrevendo algo' }))
    ).toEqual(['avatar', 'bio', 'digitando'])
  })
  it('allProfileEmpty só é true quando profile veio e tudo está vazio', () => {
    expect(allProfileEmpty(undefined)).toBe(false)
    expect(allProfileEmpty(profile())).toBe(true)
    expect(allProfileEmpty(profile({ has_banner: true }))).toBe(false)
  })
  it('profileCleanOptions sem profile deixa tudo habilitado sem prévia', () => {
    const opts = profileCleanOptions(undefined)
    expect(opts).toHaveLength(5)
    expect(opts.every((o) => !o.empty && o.preview === null)).toBe(true)
  })
  it('profileCleanOptions marca itens vazios e gera prévia curta com reticências', () => {
    const longBio = 'a'.repeat(100)
    const opts = profileCleanOptions(
      profile({ has_avatar: true, bio: longBio, status_text: 'No café' })
    )
    expect(opts.find((o) => o.item === 'avatar')).toEqual({
      item: 'avatar',
      label: 'Avatar',
      preview: null,
      empty: false
    })
    expect(opts.find((o) => o.item === 'banner')?.empty).toBe(true)
    expect(opts.find((o) => o.item === 'bio')?.preview).toBe(`${'a'.repeat(80)}…`)
    expect(opts.find((o) => o.item === 'nota')?.preview).toBe('No café')
    expect(opts.find((o) => o.item === 'digitando')?.empty).toBe(true)
  })
  it('shortPreview ignora espaços e corta no limite', () => {
    expect(shortPreview('   ')).toBeNull()
    expect(shortPreview('  curto  ', 10)).toBe('curto')
    expect(shortPreview('1234567890', 5)).toBe('12345…')
  })
  it('profileTextEntries lista apenas bio, nota e digitando preenchidos', () => {
    expect(profileTextEntries(undefined)).toEqual([])
    expect(
      profileTextEntries(profile({ has_avatar: true, bio: '  ', status_text: 'Em call' }))
    ).toEqual([{ label: 'Nota', value: 'Em call' }])
    expect(
      profileTextEntries(profile({ bio: 'Dev', status_text: 'Oi', typing_phrase: 'bolando' }))
    ).toEqual([
      { label: 'Bio', value: 'Dev' },
      { label: 'Nota', value: 'Oi' },
      { label: 'Frase do "digitando"', value: 'bolando' }
    ])
  })
  it('a música conta como nota, com ou sem texto', () => {
    expect(profileTextEntries(profile({ note_music: 'Uma' }))).toEqual([{ label: 'Nota', value: 'Música: Uma' }])
    expect(profileTextEntries(profile({ status_text: 'Oi', note_music: 'Uma' }))[0].value).toBe('Oi · Música: Uma')
    expect(profileCleanOptions(profile({ note_music: 'Uma' })).find((o) => o.item === 'nota')?.empty).toBe(false)
  })
  it('toggleCleanItem alterna mantendo a ordem canônica', () => {
    expect(toggleCleanItem([], 'bio')).toEqual(['bio'])
    expect(toggleCleanItem(['bio'], 'avatar')).toEqual(['avatar', 'bio'])
    expect(toggleCleanItem(['avatar', 'bio'], 'avatar')).toEqual(['bio'])
  })
})

describe('validações locais', () => {
  it('username entre 1 e 32 caracteres após trim', () => {
    expect(validateUsername('   ')).toBe('Informe o nome de usuário.')
    expect(validateUsername('a'.repeat(33))).toContain('32')
    expect(validateUsername('  a  ')).toBeNull()
    expect(validateUsername('  ab  ')).toBeNull()
    expect(validateUsername('  bruno_1  ')).toBeNull()
  })
  it('display_name entre 1 e 32 caracteres após trim', () => {
    expect(validateDisplayName('   ')).toBe('Informe o nome de exibição.')
    expect(validateDisplayName('a'.repeat(33))).toContain('32')
    expect(validateDisplayName('  Bruno  ')).toBeNull()
  })
  it('email não vazio com @ no meio', () => {
    expect(validateEmail('')).toBe('Informe um e-mail válido.')
    expect(validateEmail('sem-arroba')).toBe('Informe um e-mail válido.')
    expect(validateEmail('@dominio.com')).toBe('Informe um e-mail válido.')
    expect(validateEmail('nome@')).toBe('Informe um e-mail válido.')
    expect(validateEmail('  ana@salinha.app  ')).toBeNull()
  })
  it('motivo até 200 caracteres e itens não vazios', () => {
    expect(validateReason('a'.repeat(201))).toContain('200')
    expect(validateReason('a'.repeat(200))).toBeNull()
    expect(validateCleanItems([])).toBe('Selecione pelo menos um item para limpar.')
    expect(validateCleanItems(['avatar'])).toBeNull()
  })
  it('validadores combinados de formulário priorizam erro do campo e depois motivo', () => {
    expect(validateIdentityForm('alterar-username', '   ', '')).toBe('Informe o nome de usuário.')
    expect(validateIdentityForm('alterar-username', 'ab', '')).toBeNull()
    expect(validateIdentityForm('alterar-nome', 'Bruno', 'x'.repeat(201))).toContain('200')
    expect(validateIdentityForm('alterar-nome', 'Bruno', 'ok')).toBeNull()
    expect(validateEmailForm('invalido', '')).toBe('Informe um e-mail válido.')
    expect(validateEmailForm('a@b.com', 'x'.repeat(201))).toContain('200')
    expect(validateEmailForm('a@b.com', '')).toBeNull()
    expect(validateCleanForm([], '')).toBe('Selecione pelo menos um item para limpar.')
    expect(validateCleanForm(['bio'], 'x'.repeat(201))).toContain('200')
    expect(validateCleanForm(['bio'], 'ok')).toBeNull()
  })
  it('helpers de identidade, limpeza e outcome', () => {
    expect(identityInitialValue('alterar-username', detail())).toBe('bruno')
    expect(identityInitialValue('alterar-nome', detail())).toBe('Bruno')
    expect(isIdentityEdit('alterar-username')).toBe(true)
    expect(isIdentityEdit('alterar-nome')).toBe(true)
    expect(isIdentityEdit('alterar-email')).toBe(false)
    expect(isIdentityEdit(null)).toBe(false)
    expect(cleanRowPatch(['bio'])).toEqual({})
    expect(cleanRowPatch(['avatar', 'bio'])).toEqual({ avatar_url: '' })

    const onError = vi.fn()
    const onSuccess = vi.fn()
    applyEditOutcome({ ok: false, changed: false, error: 'falhou' }, onError, onSuccess)
    expect(onError).toHaveBeenCalledWith('falhou')
    expect(onSuccess).not.toHaveBeenCalled()

    applyEditOutcome({ ok: true, changed: true, error: null }, onError, onSuccess)
    expect(onError).toHaveBeenLastCalledWith(null)
    expect(onSuccess).toHaveBeenCalledTimes(1)
  })
})

describe('payloads e patch otimista', () => {
  it('monta payloads aparados e omite motivo vazio', () => {
    expect(usernamePayload('  novo_user  ', '  pedido  ')).toEqual({
      username: 'novo_user',
      motivo: 'pedido'
    })
    expect(usernamePayload('novo', '   ')).toEqual({ username: 'novo' })
    expect(displayNamePayload('  Ana  ', 'x'.repeat(250))).toEqual({
      display_name: 'Ana',
      motivo: 'x'.repeat(200)
    })
    expect(emailPayload('  a@b.com ', true, false, '')).toEqual({
      email: 'a@b.com',
      verificado: true,
      encerrar_sessoes: false
    })
    expect(cleanProfilePayload(['avatar', 'bio'], 'ofensivo')).toEqual({
      itens: ['avatar', 'bio'],
      motivo: 'ofensivo'
    })
  })
  it('emailRowPatch acompanha verificado e troca de endereço', () => {
    expect(emailRowPatch('a@b.com', 'c@d.com', true)).toEqual({ verified: true })
    expect(emailRowPatch('a@b.com', 'c@d.com', false)).toEqual({ verified: false })
    expect(emailRowPatch('A@b.com', 'a@b.com', false)).toEqual({})
  })
  it('rowAfterEdit devolve mesma referência se vazio e aplica patch quando há mudança', () => {
    const row: UserRow = {
      id: 'u1',
      username: 'bruno',
      display_name: 'Bruno',
      avatar_url: 'https://img/a.png',
      created_at: '2026-01-01T00:00:00Z',
      verified: false,
      suspended: false,
      is_bot: false,
      team: false
    }
    expect(rowAfterEdit(row, {})).toBe(row)
    expect(rowAfterEdit(row, { username: 'novo', avatar_url: '' })).toEqual({
      ...row,
      username: 'novo',
      avatar_url: ''
    })
  })
})

describe('performEdit', () => {
  const toast = (): {
    success: ReturnType<typeof vi.fn>
    info: ReturnType<typeof vi.fn>
    error: ReturnType<typeof vi.fn>
  } => ({ success: vi.fn(), info: vi.fn(), error: vi.fn() })
  it('sucesso com changed: true dispara toast de sucesso', async () => {
    const t = toast()
    const res = await performEdit('alterar-username', async () => ({ changed: true }), t)
    expect(res).toEqual({ ok: true, changed: true, error: null })
    expect(t.success).toHaveBeenCalledWith('Nome de usuário atualizado.')
  })
  it('sucesso com changed: false dispara toast informativo', async () => {
    const t = toast()
    const res = await performEdit('limpar-perfil', async () => ({ changed: false }), t)
    expect(res).toEqual({ ok: true, changed: false, error: null })
    expect(t.info).toHaveBeenCalledWith('Nada mudou: a conta já estava assim.')
    expect(editDoneMessage('alterar-email', true)).toBe('E-mail atualizado.')
    expect(editDoneMessage('alterar-nome', true)).toBe('Nome de exibição atualizado.')
    expect(editDoneMessage('limpar-perfil', true)).toBe('Perfil limpo.')
  })
  it('erro devolve mensagem do servidor e dispara toast de erro', async () => {
    const t = toast()
    const res = await performEdit(
      'alterar-email',
      async () => {
        throw new ApiError(403, 'forbidden', undefined, {
          error: 'não dá para alterar o e-mail de uma conta do time pelo painel'
        })
      },
      t
    )
    expect(res).toEqual({
      ok: false,
      changed: false,
      error: 'não dá para alterar o e-mail de uma conta do time pelo painel'
    })
    expect(t.error).toHaveBeenCalledWith(
      'não dá para alterar o e-mail de uma conta do time pelo painel'
    )
  })
})
