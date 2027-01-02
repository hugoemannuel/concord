import { StyleSheet } from 'react-native'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { addGroupMembers, createGroup } from '../api/groups'
import { GroupPickerSheet } from './GroupPickerSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/groups', () => ({ createGroup: jest.fn(), addGroupMembers: jest.fn() }))

const friend = (id: string, name: string) => ({ id, username: name.toLowerCase(), display_name: name })
const mockReload = jest.fn(() => Promise.resolve())

beforeEach(() => {
  jest.clearAllMocks()
  useConversationsStore.setState({
    friends: [friend('1', 'Ana'), friend('2', 'Bia'), friend('3', 'Caio')],
    friendsLoaded: true,
    load: mockReload,
    loadFriends: jest.fn(() => Promise.resolve())
  })
})

describe('GroupPickerSheet', () => {
  it('com um amigo cria a DM; com dois, o grupo, e abre a conversa', async () => {
    jest.mocked(createGroup).mockResolvedValue({ id: 'g1', type: 'group' })
    const onDone = jest.fn()
    await render(<GroupPickerSheet onClose={jest.fn()} onCreated={onDone} />)
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Ana' }))
    expect(screen.getByRole('button', { name: 'Criar DM' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Bia' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Criar grupo' }))
    expect(createGroup).toHaveBeenCalledWith(['1', '2'])
    expect(mockReload).toHaveBeenCalled()
    expect(onDone).toHaveBeenCalledWith({ id: 'g1', type: 'group' })
  })

  it('adicionar a um grupo: quem já está não aparece', async () => {
    jest.mocked(addGroupMembers).mockResolvedValue({})
    const onClose = jest.fn()
    await render(<GroupPickerSheet groupId="g1" existingIds={['me', '1']} onClose={onClose} />)
    expect(screen.queryByRole('checkbox', { name: 'Ana' })).toBeNull()
    expect(screen.getByText('Você pode adicionar mais 23 amigos.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Caio' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar' }))
    expect(addGroupMembers).toHaveBeenCalledWith('g1', ['3'])
    expect(onClose).toHaveBeenCalled()
  })

  it('erro avisa e não fecha', async () => {
    jest.mocked(createGroup).mockRejectedValue(new Error('x'))
    const onClose = jest.fn()
    await render(<GroupPickerSheet onClose={onClose} onCreated={jest.fn()} />)
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Ana' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Criar DM' }))
    expect(screen.getByText('Não foi possível criar o grupo.')).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('erro ao adicionar diz que foi ao adicionar', async () => {
    jest.mocked(addGroupMembers).mockRejectedValue(new Error('x'))
    await render(<GroupPickerSheet groupId="g1" existingIds={['me']} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Caio' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar' }))
    expect(screen.getByText('Não foi possível adicionar ao grupo.')).toBeOnTheScreen()
  })
})

describe('GroupPickerSheet: estilo do nome (#1040)', () => {
  it('cada amigo aparece com o estilo dele', async () => {
    useConversationsStore.setState({ friends: [{ ...friend('1', 'Ana'), name_style: { effect: 'solid', colors: ['#00ff00'] } }] })
    await render(<GroupPickerSheet onClose={jest.fn()} />)
    expect(StyleSheet.flatten(screen.getByText('Ana').props.style).color).toBe('#00ff00')
  })
})
