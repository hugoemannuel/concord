import { fireEvent, render, screen } from '@testing-library/react-native'
import { useCustomEmojisStore } from '../../emojis/store/customEmojisStore'
import { EmojiPickerSheet } from './EmojiPickerSheet'
import { MediaPickerSheet } from './MediaPickerSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn(() => Promise.resolve('tok')) }))
jest.mock('../hooks/useGifSearch', () => ({ useGifSearch: () => ({ gifs: [], loading: false, unavailable: false }) }))
jest.mock('../hooks/useServerStickers', () => ({ useServerStickers: () => ({ stickers: [], loading: false }) }))

beforeEach(() => {
  useCustomEmojisStore.setState({
    load: jest.fn(() => Promise.resolve()),
    groups: [{ server_id: 's1', server_name: 'Um', emojis: [{ id: 'e1', name: 'gato', server_id: 's1' }] }]
  })
})

describe('emoji personalizado nos seletores', () => {
  it('reação: vai como <:id>', async () => {
    const onSelect = jest.fn()
    await render(<EmojiPickerSheet title="Adicionar reação" onSelect={onSelect} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: ':gato:' }))
    expect(onSelect).toHaveBeenCalledWith('<:e1>')
  })

  it('mensagem: vai como <:nome:id>', async () => {
    const onSelectEmoji = jest.fn()
    await render(<MediaPickerSheet serverId="s1" onSelectEmoji={onSelectEmoji} onSelectGif={jest.fn()} onSelectSticker={jest.fn()} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: ':gato:' }))
    expect(onSelectEmoji).toHaveBeenCalledWith('<:gato:e1>')
  })
})
