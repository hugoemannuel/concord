import { fireEvent, render, screen } from '@testing-library/react-native'
import { useCustomEmojisStore } from '../store/customEmojisStore'
import { CustomEmojiSections } from './CustomEmojiSections'

jest.mock('../../chat/store/mediaToken', () => ({ ensureMediaToken: jest.fn(() => Promise.resolve('tok')) }))
const mockLoad = jest.fn(() => Promise.resolve())

beforeEach(() => {
  useCustomEmojisStore.setState({
    load: mockLoad,
    groups: [
      { server_id: 's1', server_name: 'Um', emojis: [{ id: 'a', name: 'gato', server_id: 's1' }] },
      { server_id: 's2', server_name: 'Dois', emojis: [{ id: 'c', name: 'pato', server_id: 's2' }] }
    ]
  })
})

describe('CustomEmojiSections', () => {
  it('carrega, mostra o servidor atual primeiro e escolhe', async () => {
    const onSelect = jest.fn()
    await render(<CustomEmojiSections serverId="s2" search="" onSelect={onSelect} />)
    expect(mockLoad).toHaveBeenCalled()
    expect(screen.getAllByRole('header').map((h) => h.props.children)).toEqual(['DOIS', 'UM'])
    await fireEvent.press(screen.getByRole('button', { name: ':gato:' }))
    expect(onSelect).toHaveBeenCalledWith({ id: 'a', name: 'gato', server_id: 's1' })
  })

  it('busca filtra', async () => {
    await render(<CustomEmojiSections search="pat" onSelect={jest.fn()} />)
    expect(screen.queryByRole('button', { name: ':gato:' })).toBeNull()
    expect(screen.getByRole('button', { name: ':pato:' })).toBeOnTheScreen()
  })
})
