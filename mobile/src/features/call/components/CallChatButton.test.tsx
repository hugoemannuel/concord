import { fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { useCallSessionStore } from '../store/callSessionStore'
import { CallChatButton } from './CallChatButton'

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))

describe('CallChatButton', () => {
  it('em canal de voz abre a conversa do próprio canal', async () => {
    useCallSessionStore.setState({ channelId: 'v1', serverId: 's1', name: 'Geral' })
    await render(<CallChatButton />)
    await fireEvent.press(screen.getByRole('button', { name: 'Chat do canal' }))
    expect(router.push).toHaveBeenCalledWith({ pathname: '/canal/[channelId]', params: { channelId: 'v1', name: 'Geral', serverId: 's1' } })
  })

  it('call de DM: não aparece', async () => {
    useCallSessionStore.setState({ channelId: null, serverId: null })
    await render(<CallChatButton />)
    expect(screen.queryByRole('button', { name: 'Chat do canal' })).toBeNull()
  })
})
