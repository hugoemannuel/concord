import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import type { ConversationSummary } from '../api/conversations'
import { DmRow } from './DmRow'
import { OfferedFriends } from './OfferedFriends'

const bia = { id: 'b1', username: 'bia', display_name: 'Bia', name_style: { effect: 'solid', colors: ['#00ff00'] } }
const conversation = { id: 'c1', type: 'dm', other_user: bia, unread_count: 0 } as unknown as ConversationSummary
const colorOf = (text: string): unknown => StyleSheet.flatten(screen.getByText(text).props.style).color
const noop = () => undefined

describe('nome estilizado nas conversas', () => {
  beforeEach(() => useFriendNicknameStore.setState({ nicknames: {} }))

  it('a conversa e o amigo que a busca achou usam o estilo da pessoa', async () => {
    const view = await render(<DmRow conversation={conversation} onOpen={noop} onMenu={noop} />)
    expect(colorOf('Bia')).toBe('#00ff00')
    await view.rerender(<OfferedFriends friends={[bia]} onOpenConversation={noop} />)
    expect(colorOf('Bia')).toBe('#00ff00')
  })

  it('com o apelido que dei no lugar, sem estilo', async () => {
    useFriendNicknameStore.setState({ nicknames: { b1: 'Bibi' } })
    await render(<DmRow conversation={conversation} onOpen={noop} onMenu={noop} />)
    expect(colorOf('Bibi')).not.toBe('#00ff00')
  })
})
