import { fireEvent, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useToastStore } from '../../../shared/store/toastStore'
import { pickProfileImage } from '../../profile/lib/pickProfileImage'
import { leaveGroup, removeGroupMember, renameGroup, uploadGroupIcon } from '../api/groups'
import { fetchPresence } from '../../friends/api/presence'
import { GroupInfoSheet } from './GroupInfoSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/groups', () => ({ renameGroup: jest.fn(() => Promise.resolve()), removeGroupMember: jest.fn(() => Promise.resolve()), leaveGroup: jest.fn(() => Promise.resolve()), addGroupMembers: jest.fn(), uploadGroupIcon: jest.fn(() => Promise.resolve()) }))
jest.mock('../../friends/api/presence', () => ({ fetchPresence: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../profile/lib/pickProfileImage', () => ({ pickProfileImage: jest.fn() }))

const person = (id: string, display_name: string) => ({ id, username: display_name.toLowerCase(), display_name })
const mockReload = jest.fn(() => Promise.resolve())

function setGroup(owner: string) {
  useConversationsStore.setState({
    conversations: [
      { id: 'g1', type: 'group', name: 'Turma', owner_id: owner, members: [person('me', 'Eu'), person('u1', 'Ana')], unread_count: 0, created_at: '', updated_at: '' }
    ],
    load: mockReload,
    loadFriends: jest.fn(() => Promise.resolve())
  })
}

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
})

describe('GroupInfoSheet', () => {
  it('lista os membros com o status e o dono marcado; tocar abre o perfil', async () => {
    setGroup('u1')
    jest.mocked(fetchPresence).mockResolvedValue({ u1: 'online' } as never)
    const onOpenProfile = jest.fn()
    const onClose = jest.fn()
    await render(<GroupInfoSheet conversationId="g1" onClose={onClose} onLeft={jest.fn()} onOpenProfile={onOpenProfile} />)
    expect(screen.getByRole('button', { name: 'Eu, Offline' })).toBeOnTheScreen()
    await fireEvent.press(await screen.findByRole('button', { name: 'Ana, Online, Dono do grupo' }))
    expect(onClose).toHaveBeenCalled()
    expect(onOpenProfile).toHaveBeenCalledWith('u1')
    expect(screen.queryByRole('button', { name: 'Remover Ana do grupo' })).toBeNull()
  })

  it('renomear salva e relê as conversas', async () => {
    setGroup('me')
    await render(<GroupInfoSheet conversationId="g1" onClose={jest.fn()} onLeft={jest.fn()} />)
    await fireEvent.changeText(screen.getByLabelText('Nome do grupo'), 'Galera')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar nome' }))
    expect(renameGroup).toHaveBeenCalledWith('g1', 'Galera')
    expect(mockReload).toHaveBeenCalled()
  })

  it('trocar a foto: escolhe na galeria, envia e relê; imagem que não serve só avisa', async () => {
    setGroup('u1')
    const file = { uri: 'file://f.png', name: 'f.png', mimeType: 'image/png' }
    jest.mocked(pickProfileImage).mockResolvedValueOnce({ file }).mockResolvedValueOnce({ error: 'Imagem grande demais.' })
    await render(<GroupInfoSheet conversationId="g1" onClose={jest.fn()} onLeft={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ícone do grupo' }))
    expect(uploadGroupIcon).toHaveBeenCalledWith('g1', file)
    expect(mockReload).toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ícone do grupo' }))
    expect(uploadGroupIcon).toHaveBeenCalledTimes(1)
    expect(useToastStore.getState().current?.text).toBe('Imagem grande demais.')
  })

  it('o dono remove alguém, depois de confirmar', async () => {
    setGroup('me')
    await render(<GroupInfoSheet conversationId="g1" onClose={jest.fn()} onLeft={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Ana do grupo' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Remover' }))
    expect(removeGroupMember).toHaveBeenCalledWith('g1', 'u1')
  })

  it('sair do grupo confirma e avisa quem abriu', async () => {
    setGroup('u1')
    const onLeft = jest.fn()
    await render(<GroupInfoSheet conversationId="g1" onClose={jest.fn()} onLeft={onLeft} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Sair do grupo' }))
    await fireEvent.press(screen.getAllByRole('button', { name: 'Sair do grupo' }).at(-1)!)
    expect(leaveGroup).toHaveBeenCalledWith('g1')
    expect(onLeft).toHaveBeenCalled()
  })
})

describe('GroupInfoSheet: faixa e moldura (#482)', () => {
  it('cada membro do grupo mostra a faixa atrás da linha e a moldura no avatar', async () => {
    useConversationsStore.setState({
      conversations: [
        { id: 'g1', type: 'group', name: 'Turma', owner_id: 'me', members: [person('me', 'Eu'), { ...person('u1', 'Ana'), nameplate_url: '/api/profile-media/f', avatar_decoration_url: '/api/profile-media/d' }], unread_count: 0, created_at: '', updated_at: '' }
      ],
      load: mockReload,
      loadFriends: jest.fn(() => Promise.resolve())
    })
    await render(<GroupInfoSheet conversationId="g1" onClose={jest.fn()} onLeft={jest.fn()} />)
    expect(screen.getByText('Ana')).toBeOnTheScreen()
    expect(screen.getByTestId('nameplate-image', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByTestId('avatar-decoration', { includeHiddenElements: true })).toBeTruthy()
  })
})
