import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import type { Friend } from '../api/friends'
import { friendSections } from '../lib/friendSections'
import { FriendItemRow, type FriendHandlers } from './FriendItemRow'

const ana = { id: 'a1', username: 'ana', display_name: 'Ana', name_style: { effect: 'solid', colors: ['#00ff00'] } } as Friend
const noop = jest.fn()
const on: FriendHandlers = { message: noop, more: noop, accept: noop, decline: noop, cancel: noop, unblock: noop }
const colorOf = (text: string): unknown => StyleSheet.flatten(screen.getByText(text).props.style).color
const itemWith = (nicknames: Record<string, string>) => friendSections('all', { friends: [ana], pending: [], blocked: [], onlineIds: [], nicknames })[0].data[0]

it('o nome sai no estilo da pessoa; com o apelido que dei, sem estilo', async () => {
  const view = await render(<FriendItemRow item={itemWith({})} on={on} />)
  expect(colorOf('Ana')).toBe('#00ff00')
  await view.rerender(<FriendItemRow item={itemWith({ a1: 'Aninha' })} on={on} />)
  expect(colorOf('Aninha')).not.toBe('#00ff00')
})
