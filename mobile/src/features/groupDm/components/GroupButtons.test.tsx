import { fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { CreateGroupButton, GroupInfoButton } from './GroupButtons'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/groups', () => ({ createGroup: jest.fn(() => Promise.resolve({ id: 'g9', type: 'group' })), addGroupMembers: jest.fn() }))

const person = (id: string, display_name: string) => ({ id, username: display_name.toLowerCase(), display_name })

beforeEach(() => {
  useConversationsStore.setState({
    friends: [person('1', 'Ana'), person('2', 'Bia')],
    friendsLoaded: true,
    loadFriends: jest.fn(() => Promise.resolve()),
    load: jest.fn(async () => {
      useConversationsStore.setState({
        conversations: [{ id: 'g9', type: 'group', name: '', members: [person('me', 'Eu'), person('1', 'Ana'), person('2', 'Bia')], unread_count: 0, created_at: '', updated_at: '' }]
      })
    })
  })
})

describe('CreateGroupButton', () => {
  it('cria o grupo e abre a conversa com o título da lista', async () => {
    const onOpen = jest.fn()
    await render(<CreateGroupButton myId="me" onOpenConversation={onOpen} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar DM em grupo' }))
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Ana' }))
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Bia' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Criar grupo' }))
    expect(onOpen).toHaveBeenCalledWith({ id: 'g9', title: 'Ana, Bia', type: 'group' })
  })
})

describe('GroupInfoButton', () => {
  it('abre os detalhes do grupo', async () => {
    useConversationsStore.setState({
      conversations: [{ id: 'g9', type: 'group', name: 'Turma', members: [person('me', 'Eu')], unread_count: 0, created_at: '', updated_at: '' }]
    })
    const Subject = () => {
      const [open, setOpen] = useState(false)
      return <GroupInfoButton conversationId="g9" open={open} setOpen={setOpen} onLeft={jest.fn()} />
    }
    await render(<Subject />)
    await fireEvent.press(screen.getByRole('button', { name: 'Detalhes do grupo' }))
    expect(screen.getByText('Membros — 1')).toBeOnTheScreen()
  })
})
