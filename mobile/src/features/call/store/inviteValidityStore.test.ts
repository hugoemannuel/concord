import { fetchInviteValid } from '../api/callInvites'
import { inviteKey, useInviteValidityStore } from './inviteValidityStore'

jest.mock('../api/callInvites', () => ({ fetchInviteValid: jest.fn() }))

const guest = { callId: 'c1', messageId: 'm1', role: 'invitee' as const }
const host = { callId: 'c1', messageId: 'm2', role: 'inviter' as const }

describe('inviteValidityStore', () => {
  beforeEach(() => {
    useInviteValidityStore.setState({ byKey: {} })
    jest.mocked(fetchInviteValid).mockReset()
  })

  it('pergunta uma vez e guarda', async () => {
    jest.mocked(fetchInviteValid).mockResolvedValue(true)
    await Promise.all([useInviteValidityStore.getState().ensure(guest), useInviteValidityStore.getState().ensure(guest)])
    await useInviteValidityStore.getState().ensure(guest)
    expect(fetchInviteValid).toHaveBeenCalledTimes(1)
    expect(useInviteValidityStore.getState().byKey[inviteKey(guest)]).toBe('valid')
  })

  it('sem rede: trata como válido', async () => {
    jest.mocked(fetchInviteValid).mockRejectedValue(new Error('rede'))
    await useInviteValidityStore.getState().ensure(guest)
    expect(useInviteValidityStore.getState().byKey[inviteKey(guest)]).toBe('valid')
  })

  it('convite usado derruba só o de convidado; call acabada derruba os dois', async () => {
    jest.mocked(fetchInviteValid).mockResolvedValue(true)
    await useInviteValidityStore.getState().ensure(guest)
    await useInviteValidityStore.getState().ensure(host)
    useInviteValidityStore.getState().markInvalid('c1', 'invitee')
    expect(useInviteValidityStore.getState().byKey).toEqual({ [inviteKey(guest)]: 'invalid', [inviteKey(host)]: 'valid' })
    useInviteValidityStore.getState().markInvalid('c1')
    expect(useInviteValidityStore.getState().byKey[inviteKey(host)]).toBe('invalid')
  })

  it('o fim que chega durante a pergunta vale mais', async () => {
    let resolve: (v: boolean) => void = () => undefined
    jest.mocked(fetchInviteValid).mockReturnValue(new Promise((r) => (resolve = r)))
    const run = useInviteValidityStore.getState().ensure(guest)
    useInviteValidityStore.getState().markInvalid('c1')
    resolve(true)
    await run
    expect(useInviteValidityStore.getState().byKey[inviteKey(guest)]).toBe('invalid')
  })
})
