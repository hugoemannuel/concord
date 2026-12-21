import { ApiError } from '../../../shared/api/client'
import { InviteOpenError, openInviteAndJoin, type OpenInviteDeps } from './openCallInvite'

jest.mock('expo-secure-store')

const invite = { call_id: 'c1', channel_id: 'v1', server_id: 's1', channel_name: 'Geral' }
const deps = (over: Partial<OpenInviteDeps> = {}): OpenInviteDeps => ({
  inDmCall: () => false,
  open: jest.fn().mockResolvedValue({ admitted: true }),
  invalid: jest.fn(),
  join: jest.fn().mockResolvedValue(undefined),
  ...over
})

describe('openInviteAndJoin', () => {
  it('abre no servidor e entra no canal', async () => {
    const d = deps()
    await openInviteAndJoin(invite, d)
    expect(d.open).toHaveBeenCalledWith('c1')
    expect(d.join).toHaveBeenCalledWith(invite)
  })
  it('em chamada de DM: avisa e não abre', async () => {
    const d = deps({ inDmCall: () => true })
    await expect(openInviteAndJoin(invite, d)).rejects.toBeInstanceOf(InviteOpenError)
    expect(d.open).not.toHaveBeenCalled()
  })
  it('call acabou (404): marca inválido sem entrar', async () => {
    const d = deps({ open: jest.fn().mockRejectedValue(new ApiError(404, 'x')) })
    await openInviteAndJoin(invite, d)
    expect(d.invalid).toHaveBeenCalledWith('c1')
    expect(d.join).not.toHaveBeenCalled()
  })
  it('canal cheio ou 18+: diz o motivo e o convite continua valendo', async () => {
    const d = deps({ open: jest.fn().mockRejectedValue(new ApiError(400, 'x', 'channel_full')) })
    await expect(openInviteAndJoin(invite, d)).rejects.toThrow('Esse canal está cheio.')
    expect(d.invalid).not.toHaveBeenCalled()
  })
  it('outro erro sobe', async () => {
    const d = deps({ open: jest.fn().mockRejectedValue(new ApiError(500, 'x')) })
    await expect(openInviteAndJoin(invite, d)).rejects.toBeInstanceOf(ApiError)
  })
})
