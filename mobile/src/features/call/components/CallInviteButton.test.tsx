import { render, screen } from '@testing-library/react-native'
import { useCallSessionStore } from '../store/callSessionStore'
import { CallInviteButton } from './CallInviteButton'

jest.mock('expo-secure-store')
jest.mock('./CallInviteSheet', () => ({ CallInviteSheet: () => null }))

describe('CallInviteButton', () => {
  it('em canal de voz aparece', async () => {
    useCallSessionStore.setState({ callId: 'c1', serverId: 's1', channelId: 'v1' })
    await render(<CallInviteButton />)
    expect(screen.getByRole('button', { name: 'Convidar para a call' })).toBeOnTheScreen()
  })
  it('call de DM: não aparece', async () => {
    useCallSessionStore.setState({ callId: 'c1', serverId: null, channelId: null })
    await render(<CallInviteButton />)
    expect(screen.queryByRole('button', { name: 'Convidar para a call' })).toBeNull()
  })
})
