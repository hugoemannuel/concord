import * as inviteLinks from '../api/inviteLinks'
import { showToast } from '../../../shared/store/toastStore'
import { askName, inviteActionMessage, newLink, removeName, revokeLink, saveName } from './inviteActions'

jest.mock('../api/inviteLinks', () => ({ checkInviteName: jest.fn(), setInviteName: jest.fn(), clearInviteName: jest.fn(), createInviteLink: jest.fn(), deleteInviteLink: jest.fn() }))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))

const api = inviteLinks as unknown as Record<string, jest.Mock>
const errors = (): unknown[][] => jest.mocked(showToast).mock.calls.filter((c) => c[1] === 'error')
const successes = (): unknown[][] => jest.mocked(showToast).mock.calls.filter((c) => c[1] !== 'error')

const fail = (status: number, code?: string): Error => Object.assign(new Error('x'), { status, code })

beforeEach(() => jest.clearAllMocks())

describe('inviteActionMessage', () => {
  it('pelo código, pela permissão, pelo status e, sem nada, o texto de quem chamou', () => {
    expect(inviteActionMessage(fail(409, 'invite_name_taken'), 'x')).toContain('acabou de pegar')
    expect(inviteActionMessage(fail(403, 'missing_permission'), 'x')).not.toBe('x')
    expect(inviteActionMessage(fail(429), 'x')).toContain('Muitas tentativas')
    expect(inviteActionMessage(fail(418), 'reserva')).toBe('reserva')
    expect(inviteActionMessage(null, 'reserva')).toBe('reserva')
  })
})

describe('link próprio', () => {
  it('confere sem avisar quando falha', async () => {
    api.checkInviteName.mockResolvedValueOnce({ name: 'turma', available: true })
    expect(await askName('s1', 'turma')).toEqual({ name: 'turma', available: true })
    api.checkInviteName.mockRejectedValueOnce(fail(500))
    expect(await askName('s1', 'turma')).toBe('failed')
    expect(errors()).toHaveLength(0)
  })

  it('salva e tira', async () => {
    api.setInviteName.mockResolvedValueOnce({ name: 'turma', changes_left: 4 })
    expect(await saveName('s1', 'turma')).toEqual({ name: 'turma', changes_left: 4 })
    api.clearInviteName.mockResolvedValueOnce({ name: '', changes_left: 4 })
    expect(await removeName('s1')).toEqual({ name: '', changes_left: 4 })
    expect(successes()).toHaveLength(2)
    api.setInviteName.mockRejectedValueOnce(fail(409, 'invite_name_taken'))
    expect(await saveName('s1', 'turma')).toBeNull()
    api.clearInviteName.mockRejectedValueOnce(fail(500))
    expect(await removeName('s1')).toBeNull()
    expect(errors()).toHaveLength(2)
  })
})

describe('convites', () => {
  it('cria; no teto, diz o que fazer', async () => {
    api.createInviteLink.mockResolvedValueOnce({ id: 'l1' })
    expect(await newLink('s1', { expires_in: 0, max_uses: 1 })).toEqual({ id: 'l1' })
    api.createInviteLink.mockRejectedValueOnce(fail(409, 'invite_links_limit'))
    expect(await newLink('s1', { expires_in: 0, max_uses: 1 })).toBeNull()
    expect(errors()[0][0]).toContain('Revogue algum')
  })

  it('revoga; o que já não existe também sai da lista', async () => {
    api.deleteInviteLink.mockResolvedValueOnce(undefined)
    expect(await revokeLink('s1', 'l1')).toBe(true)
    api.deleteInviteLink.mockRejectedValueOnce(fail(404, 'invite_link_not_found'))
    expect(await revokeLink('s1', 'l1')).toBe(true)
    api.deleteInviteLink.mockRejectedValueOnce(fail(500))
    expect(await revokeLink('s1', 'l1')).toBe(false)
  })
})
