import { fireEvent, render, screen } from '@testing-library/react-native'
import { useUnreadStore } from '../../../chat/store/unreadStore'
import { MarkChannelReadItem, MarkServerReadItem } from './MarkReadItems'

const press = () => fireEvent.press(screen.getByRole('menuitem', { name: 'Marcar como lido' }))

beforeEach(() => {
  const { reset, add } = useUnreadStore.getState()
  reset()
  add('c1', 's1')
  add('c2', 's1', { unread: true, mention: true })
  add('c3', 's2')
})

describe('Marcar como lido', () => {
  it('no servidor: zera os canais dele, com as menções, e não mexe nos outros', async () => {
    const onDone = jest.fn()
    await render(<MarkServerReadItem serverId="s1" onDone={onDone} />)
    await press()
    expect(useUnreadStore.getState()).toMatchObject({ byChannel: { c3: 1 }, byServer: { s2: 1 }, mentionsByServer: {} })
    expect(onDone).toHaveBeenCalled()
    expect(screen.getByRole('menuitem')).toBeDisabled()
  })

  it('no canal: só ele, e desconta do servidor', async () => {
    await render(<MarkChannelReadItem channelId="c2" serverId="s1" onDone={jest.fn()} />)
    await press()
    expect(useUnreadStore.getState()).toMatchObject({ byChannel: { c1: 1, c3: 1 }, byServer: { s1: 1, s2: 1 }, mentionsByChannel: {} })
  })
})
