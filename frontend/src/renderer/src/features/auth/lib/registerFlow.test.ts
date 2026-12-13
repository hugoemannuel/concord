import { describe, expect, it, vi } from 'vitest'
import { createAccount, enterAccount, registerInput, type RegisterDeps } from './registerFlow'
import type { RegisterValues } from './authForms'

const values: RegisterValues = {
  username: ' nico ',
  displayName: ' Nico ',
  email: ' nico@email.com ',
  password: 'Salinha#2026',
  birthday: { day: null, month: null, year: null }
}

const ME = { id: 'u1', username: 'nico' } as never
const httpError = (status: number): Error => Object.assign(new Error('x'), { status })

function deps(over: Partial<RegisterDeps> = {}): RegisterDeps {
  return {
    register: vi.fn().mockResolvedValue({ access_token: 'a', refresh_token: 'r' }),
    getMe: vi.fn().mockResolvedValue(ME),
    setTokens: vi.fn(),
    setUser: vi.fn(),
    openInvite: vi.fn(),
    ...over
  }
}

describe('registerInput', () => {
  it('apara os campos e só manda o aniversário completo', () => {
    expect(registerInput(values)).toEqual({
      username: 'nico',
      display_name: 'Nico',
      email: 'nico@email.com',
      password: 'Salinha#2026'
    })
    const withDate = registerInput({ ...values, birthday: { day: 14, month: 3, year: 2000 } })
    expect(withDate).toMatchObject({ birthday_day: 14, birthday_month: 3, birthday_year: 2000 })
  })
})

describe('createAccount', () => {
  it('cria a conta sem entrar ainda (a tela de boas-vindas vem antes)', async () => {
    const d = deps()
    expect(await createAccount(d, values)).toEqual({
      kind: 'ok',
      tokens: { access_token: 'a', refresh_token: 'r' }
    })
    expect(d.setTokens).not.toHaveBeenCalled()
  })

  it('409: usuário ou e-mail em uso, sem dizer qual', async () => {
    const d = deps({ register: vi.fn().mockRejectedValue(httpError(409)) })
    expect(await createAccount(d, values)).toEqual({ kind: 'taken' })
  })

  it('outro erro: a mensagem da tela', async () => {
    const d = deps({ register: vi.fn().mockRejectedValue(httpError(500)) })
    const out = await createAccount(d, values)
    expect(out.kind).toBe('error')
  })
})

describe('enterAccount', () => {
  it('abre o convite, guarda os tokens e carrega a conta', async () => {
    const d = deps()
    await enterAccount(d, { access_token: 'a', refresh_token: 'r' }, 'K7P2')
    expect(d.openInvite).toHaveBeenCalledWith('K7P2')
    expect(d.setTokens).toHaveBeenCalledWith('a', 'r')
    expect(d.setUser).toHaveBeenCalledWith(ME)
  })

  it('sem convite não abre nada', async () => {
    const d = deps()
    await enterAccount(d, { access_token: 'a', refresh_token: 'r' }, null)
    expect(d.openInvite).not.toHaveBeenCalled()
  })
})
