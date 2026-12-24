import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore, type User } from '../../auth/store/authStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { getMemberProfile, patchMemberProfile } from '../api/memberProfiles'
import type { MemberProfileView } from '../lib/memberProfile'
import { MemberProfileEditor } from './MemberProfileEditor'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/memberProfiles', () => ({ getMemberProfile: jest.fn(), patchMemberProfile: jest.fn(), deleteMemberProfile: jest.fn(), resetMemberProfileImage: jest.fn(), uploadMemberProfileImage: jest.fn() }))

const view = (over: Partial<MemberProfileView> = {}): MemberProfileView => ({ server_id: 's1', user_id: 'u1', profile: {}, has_profile: false, nickname: null, can_change_nickname: true, ...over })

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@x.com', bio: 'global', avatar_url: '/a' } as User })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'u1', avatar_url: '/a' }] } })
})

describe('MemberProfileEditor', () => {
  it('mostra o herdado e grava só no servidor o que mudou', async () => {
    jest.mocked(getMemberProfile).mockResolvedValue(view())
    jest.mocked(patchMemberProfile).mockResolvedValue(view({ profile: { bio: 'daqui' }, has_profile: true }))
    await render(<MemberProfileEditor serverId="s1" serverName="Salão" />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Editar sobre mim' }))
    await fireEvent.changeText(screen.getByLabelText('Sobre mim'), 'daqui')
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }))
    await waitFor(() => expect(patchMemberProfile).toHaveBeenCalledWith('s1', { bio: 'daqui' }))
    expect(await screen.findByRole('link', { name: 'Voltar ao padrão' })).toBeOnTheScreen()
    expect(useAuthStore.getState().user?.bio).toBe('global')
  })

  it('a foto do servidor aparece na lista de membros na hora', async () => {
    jest.mocked(getMemberProfile).mockResolvedValue(view({ profile: { avatar_url: '/daqui' }, has_profile: true }))
    await render(<MemberProfileEditor serverId="s1" serverName="Salão" />)
    await waitFor(() => expect(useServerMembersStore.getState().byServer.s1[0].avatar_url).toBe('/daqui'))
    expect(screen.getByRole('button', { name: 'Apagar perfil deste servidor' })).toBeOnTheScreen()
  })

  it('falha ao abrir oferece tentar de novo', async () => {
    jest.mocked(getMemberProfile).mockRejectedValue(new Error('x'))
    await render(<MemberProfileEditor serverId="s1" serverName="Salão" />)
    expect(await screen.findByText('Não foi possível carregar o perfil deste servidor.')).toBeOnTheScreen()
  })
})
