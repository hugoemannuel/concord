import { showToast } from '../../../shared/store/toastStore'
import { commitMe } from '../../auth/store/accountActions'
import { patchMemberProfile } from '../../memberProfiles/api/memberProfiles'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { setMyStatusText } from '../api/users'
import { resetMyServerNote, saveMyNote } from './myNote'

jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../../auth/store/accountActions', () => ({ commitMe: jest.fn() }))
jest.mock('../api/users', () => ({ setMyStatusText: jest.fn() }))
jest.mock('../../memberProfiles/api/memberProfiles', () => ({ patchMemberProfile: jest.fn() }))

describe('myNote', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useServerMembersStore.getState().reset()
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'u1', username: 'eu', display_name: 'Eu', member_profile: null } as never] } })
  })

  it('salva nota global via setMyStatusText e commitMe', async () => {
    const saved = { id: 'u1', status_text: 'oi' }
    jest.mocked(setMyStatusText).mockResolvedValue(saved as never)

    expect(await saveMyNote('  oi  ', { kind: 'global' })).toBe(true)
    expect(setMyStatusText).toHaveBeenCalledWith('oi')
    expect(commitMe).toHaveBeenCalledWith(saved)
  })

  it('salva e restaura nota no servidor via patchMemberProfile e serverMembersStore', async () => {
    jest.mocked(patchMemberProfile).mockResolvedValueOnce({
      server_id: 's1',
      user_id: 'u1',
      has_profile: true,
      profile: { status_text: 'daqui' }
    } as never)

    expect(await saveMyNote('  daqui  ', { kind: 'server', serverId: 's1', hasOverride: false })).toBe(true)
    expect(patchMemberProfile).toHaveBeenCalledWith('s1', { status_text: 'daqui' })
    expect(useServerMembersStore.getState().byServer.s1[0].member_profile).toEqual({ status_text: 'daqui' })

    jest.mocked(patchMemberProfile).mockResolvedValueOnce({
      server_id: 's1',
      user_id: 'u1',
      has_profile: false,
      profile: {}
    } as never)

    expect(await resetMyServerNote('s1')).toBe(true)
    expect(patchMemberProfile).toHaveBeenCalledWith('s1', { status_text: null })
    expect(useServerMembersStore.getState().byServer.s1[0].member_profile).toBeNull()
  })

  it('em falha mostra toast e devolve false', async () => {
    jest.mocked(setMyStatusText).mockRejectedValue(new Error('offline'))
    expect(await saveMyNote('oi', { kind: 'global' })).toBe(false)
    expect(showToast).toHaveBeenCalledWith('Não foi possível salvar a nota.', 'error')
    expect(commitMe).not.toHaveBeenCalled()

    jest.mocked(patchMemberProfile).mockRejectedValue(new Error('offline'))
    expect(await resetMyServerNote('s1')).toBe(false)
    expect(showToast).toHaveBeenCalledTimes(2)
  })
})
