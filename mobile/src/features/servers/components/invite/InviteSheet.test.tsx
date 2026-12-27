import * as Clipboard from 'expo-clipboard'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Share } from 'react-native'
import { useToastStore } from '../../../../shared/store/toastStore'
import { getOrCreateConversationWith } from '../../../chat/api/conversations'
import { sendConversationMessage } from '../../../chat/api/messages'
import { useFriendsStore } from '../../../friends/store/friendsStore'
import { rotateInviteCode } from '../../api/servers'
import { useInviteCodeStore } from '../../store/inviteCodeStore'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { filterFriends, InviteSheet } from './InviteSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('../../api/servers', () => ({ getInviteCode: jest.fn().mockResolvedValue({ code: 'K7P2QX9M' }), rotateInviteCode: jest.fn().mockResolvedValue({ code: 'NOVO1234' }) }))
const mockCanManageServer = { value: true }
jest.mock('../../hooks/useServerAccess', () => ({
  useServerAccess: () => ({ isOwner: mockCanManageServer.value, canInvite: true, canManageServer: mockCanManageServer.value })
}))
jest.mock('../../../chat/api/conversations', () => ({ getOrCreateConversationWith: jest.fn().mockResolvedValue({ id: 'dm1' }) }))
jest.mock('../../../chat/api/messages', () => ({ sendConversationMessage: jest.fn().mockResolvedValue({}) }))

const ana = { id: 'ana', username: 'ana', display_name: 'Ana' }
const bia = { id: 'bia', username: 'bia', display_name: 'Bia' }
const LINK = 'https://app-salinha.bhrx.com.br/convite/K7P2QX9M'

beforeEach(() => {
  jest.clearAllMocks()
  mockCanManageServer.value = true
  useInviteCodeStore.setState({ codes: {} })
  useToastStore.setState({ current: null })
  useFriendsStore.setState({ friends: [ana, bia], status: 'ready' })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'bia' }] as never } })
})

describe('InviteSheet', () => {
  it('link: copiar e compartilhar', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined })
    await render(<InviteSheet serverId="s1" serverName="Sala" onClose={jest.fn()} />)
    expect(await screen.findByText(LINK)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Copiar' }))
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(LINK)
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Link copiado!'))
    await fireEvent.press(screen.getByRole('button', { name: 'Compartilhar' }))
    expect(share).toHaveBeenCalledWith({ message: LINK })
  })

  it('gerar novo link pede confirmação e troca o link', async () => {
    await render(<InviteSheet serverId="s1" serverName="Sala" onClose={jest.fn()} />)
    await screen.findByText(LINK)
    await fireEvent.press(screen.getByRole('button', { name: 'Gerar novo link' }))
    expect(screen.getByText('Gerar novo link?')).toBeOnTheScreen()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Gerar novo link' }).at(-1)!)
    expect(await screen.findByText('https://app-salinha.bhrx.com.br/convite/NOVO1234')).toBeOnTheScreen()
    expect(rotateInviteCode).toHaveBeenCalledWith('s1')
  })

  it('convidar um amigo manda o link na DM; quem já é membro não tem botão', async () => {
    await render(<InviteSheet serverId="s1" serverName="Sala" onClose={jest.fn()} />)
    expect(screen.getByText('Convidar amigos para Sala')).toBeOnTheScreen()
    expect(screen.getByText('Já é membro')).toBeOnTheScreen()
    await screen.findByText(LINK)
    await fireEvent.press(screen.getByRole('button', { name: 'Convidar' }))
    await waitFor(() => expect(screen.getByText('Enviado')).toBeOnTheScreen())
    expect(getOrCreateConversationWith).toHaveBeenCalledWith('ana')
    expect(sendConversationMessage).toHaveBeenCalledWith('dm1', LINK)
  })

  it('gerar novo link fica escondido para quem não gerencia o servidor', async () => {
    mockCanManageServer.value = false
    await render(<InviteSheet serverId="s1" serverName="Sala" onClose={jest.fn()} />)
    await screen.findByText(LINK)
    expect(screen.queryByRole('button', { name: 'Gerar novo link' })).not.toBeOnTheScreen()
  })

  it('busca pelo nome ou @usuário; sem resultado, o aviso', async () => {
    expect(filterFriends([ana, bia], 'BI')).toEqual([bia])
    expect(filterFriends([ana, bia], ' ')).toEqual([ana, bia])
    await render(<InviteSheet serverId="s1" serverName="Sala" onClose={jest.fn()} />)
    await fireEvent.changeText(screen.getByLabelText('Buscar amigo por nome'), 'zé')
    expect(screen.getByText('Nenhum amigo encontrado para "zé".')).toBeOnTheScreen()
  })
})
