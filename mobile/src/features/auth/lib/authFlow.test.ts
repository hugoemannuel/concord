import type { User } from '../store/authStore'
import {
  hasFieldErrors,
  loginFieldErrors,
  runForgotPassword,
  runLogin,
  createAccount,
  enterAccount,
  registerInput,
  type AuthDeps
} from './authFlow'

const ME = { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@b.co' } as User
const LOGIN = { login: 'ana', email: 'ana', password: 'x' }
const REGISTER = { username: 'ana', display_name: 'Ana', email: 'a@b.co', password: 'senha-forte-123' }

function deps(over: Partial<AuthDeps> = {}): AuthDeps {
  return {
    login: jest.fn().mockResolvedValue({ access_token: 'a', refresh_token: 'r' }),
    register: jest.fn().mockResolvedValue({ access_token: 'a', refresh_token: 'r' }),
    forgotPassword: jest.fn().mockResolvedValue(undefined),
    getMe: jest.fn().mockResolvedValue(ME),
    signIn: jest.fn().mockResolvedValue(undefined),
    setUser: jest.fn(),
    ...over
  }
}

const httpError = (status: number): Error & { status: number } => Object.assign(new Error('x'), { status })

describe('loginFieldErrors', () => {
  it('pede usuário e senha', () => {
    const errs = loginFieldErrors('  ', '')
    expect(errs).toEqual({
      identifier: 'Informe seu e-mail ou nome de usuário.',
      password: 'Informe sua senha.'
    })
    expect(hasFieldErrors(errs)).toBe(true)
  })

  it('preenchido: sem erro', () => {
    expect(hasFieldErrors(loginFieldErrors('ana', 'x'))).toBe(false)
    expect(hasFieldErrors({ identifier: null, password: 'x' })).toBe(true)
  })
})

describe('runLogin', () => {
  it('entra: guarda os tokens e depois o usuário', async () => {
    const d = deps()
    expect(await runLogin(d, LOGIN)).toEqual({ kind: 'ok' })
    expect(d.signIn).toHaveBeenCalledWith({ accessToken: 'a', refreshToken: 'r' })
    expect(d.setUser).toHaveBeenCalledWith(ME)
  })

  it('401: credenciais inválidas (a tela marca os dois campos)', async () => {
    const d = deps({ login: jest.fn().mockRejectedValue(httpError(401)) })
    expect(await runLogin(d, LOGIN)).toEqual({ kind: 'invalid' })
    expect(d.signIn).not.toHaveBeenCalled()
  })

  it('conta banida: título, motivo e o destino dos servidores', async () => {
    const punishment = {
      kind: 'banimento',
      reason: 'Violência',
      ends_at: null,
      servers: [{ server_id: 's', name: 'Sala', action: 'passar', new_owner: 'Bia' }]
    }
    const err = Object.assign(httpError(403), { body: { punishment } })
    const out = await runLogin(deps({ login: jest.fn().mockRejectedValue(err) }), LOGIN)
    expect(out).toMatchObject({ kind: 'error', message: expect.stringContaining('Sua conta foi banida') })
    expect(out).toMatchObject({ message: expect.stringContaining('Motivo: Violência\n\nSeus servidores:\nSala: passou para Bia') })
    const suspended = Object.assign(httpError(403), { body: { punishment: { ...punishment, kind: 'suspensao', servers: [] } } })
    expect(await runLogin(deps({ login: jest.fn().mockRejectedValue(suspended) }), LOGIN)).toMatchObject({
      message: 'Sua conta está suspensa\nEla fica suspensa até o time liberar.\n\nMotivo: Violência'
    })
  })

  it('sem conexão: mensagem e a marca de "offline"', async () => {
    const d = deps({ login: jest.fn().mockRejectedValue(new TypeError('Network request failed')) })
    expect(await runLogin(d, LOGIN)).toEqual({ kind: 'error', message: 'Sem conexão com o servidor.', offline: true })
  })

  it('erro do servidor: mensagem, sem a marca de offline', async () => {
    const d = deps({ getMe: jest.fn().mockRejectedValue(httpError(500)) })
    expect(await runLogin(d, LOGIN)).toMatchObject({ kind: 'error', offline: false })
  })
})

const VALUES = {
  username: ' ana ',
  displayName: ' Ana ',
  email: ' a@b.co ',
  password: 'senha-forte-123',
  birthday: { day: null, month: null, year: null }
}

describe('registerInput', () => {
  it('apara os campos e só manda o aniversário completo', () => {
    expect(registerInput(VALUES)).toEqual(REGISTER)
    const withDate = registerInput({ ...VALUES, birthday: { day: 14, month: 3, year: 2000 } })
    expect(withDate).toMatchObject({ birthday_day: 14, birthday_month: 3, birthday_year: 2000 })
  })
})

describe('createAccount', () => {
  it('cria a conta sem entrar (a tela de boas-vindas vem antes)', async () => {
    const d = deps()
    expect(await createAccount(d, VALUES)).toEqual({ kind: 'ok', tokens: { access_token: 'a', refresh_token: 'r' } })
    expect(d.register).toHaveBeenCalledWith(REGISTER)
    expect(d.signIn).not.toHaveBeenCalled()
  })

  it('409: usuário ou e-mail em uso, sem dizer qual', async () => {
    const d = deps({ register: jest.fn().mockRejectedValue(httpError(409)) })
    expect(await createAccount(d, VALUES)).toEqual({ kind: 'taken' })
  })

  it('outro erro: a mensagem e se estava sem rede', async () => {
    const d = deps({ register: jest.fn().mockRejectedValue(httpError(500)) })
    expect(await createAccount(d, VALUES)).toMatchObject({ kind: 'error', offline: false })
  })
})

describe('enterAccount', () => {
  it('guarda os tokens e carrega a conta', async () => {
    const d = deps()
    expect(await enterAccount(d, { access_token: 'a', refresh_token: 'r' })).toEqual({ kind: 'ok' })
    expect(d.signIn).toHaveBeenCalledWith({ accessToken: 'a', refreshToken: 'r' })
    expect(d.setUser).toHaveBeenCalledWith(ME)
  })

  it('falha ao entrar: mensagem para tentar de novo', async () => {
    const d = deps({ getMe: jest.fn().mockRejectedValue(httpError(500)) })
    expect((await enterAccount(d, { access_token: 'a', refresh_token: 'r' })).kind).toBe('error')
  })
})

describe('runForgotPassword', () => {
  it('pede o e-mail de redefinição', async () => {
    const d = deps()
    expect(await runForgotPassword(d, ' a@b.co ')).toEqual({ kind: 'ok' })
    expect(d.forgotPassword).toHaveBeenCalledWith('a@b.co')
  })

  it('429: muitas tentativas', async () => {
    const d = deps({ forgotPassword: jest.fn().mockRejectedValue(httpError(429)) })
    expect(await runForgotPassword(d, 'a@b.co')).toMatchObject({
      kind: 'error',
      message: 'Muitas tentativas. Espere um pouco e tente de novo.'
    })
  })
})
