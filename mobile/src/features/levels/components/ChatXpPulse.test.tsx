import { cleanup, render, screen } from '@testing-library/react-native'
import { CHAT_XP_WS, useChatXpToastStore } from '../store/chatXpToastStore'
import { ChatXpPulse } from './ChatXpPulse'

describe('ChatXpPulse', () => {
  beforeEach(() => {
    useChatXpToastStore.getState().reset()
  })

  afterEach(async () => {
    await cleanup()
    useChatXpToastStore.getState().reset()
  })

  it('não renderiza quando não há ganho na sala', async () => {
    await render(<ChatXpPulse room="channel:c1" />)
    expect(screen.queryByTestId('chat-xp-pulse')).toBeNull()
  })

  it('mostra o valor ganho apenas na sala correspondente', async () => {
    useChatXpToastStore.getState().handleWsEvent({
      type: CHAT_XP_WS,
      payload: { xp: 10, channel_id: 'c1' }
    })
    await render(<ChatXpPulse room="channel:c1" />)
    expect(screen.getByTestId('chat-xp-pulse', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.toJSON()).toMatchObject({
      props: { testID: 'chat-xp-pulse', pointerEvents: 'none' }
    })

    await render(<ChatXpPulse room="channel:c2" />)
    expect(screen.queryByTestId('chat-xp-pulse', { includeHiddenElements: true })).toBeNull()
  })
})
