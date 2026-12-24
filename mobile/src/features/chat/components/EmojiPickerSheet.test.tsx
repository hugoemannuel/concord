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
    groups: [
      { server_id: 's1', server_name: 'Um', emojis: [{ id: 'e1', name: 'gato', server_id: 's1' }] },
      { server_id: 's2', server_name: 'Dois', emojis: [{ id: 'e2', name: 'cão', server_id: 's2' }] }
    ]
  })
})

describe('emoji personalizado nos seletores', () => {
  it('carrega a lista e mostra o servidor atual primeiro', async () => {
    await render(<EmojiPickerSheet title="Adicionar reação" serverId="s2" onSelect={jest.fn()} onClose={jest.fn()} />)
    expect(useCustomEmojisStore.getState().load).toHaveBeenCalled()
    const headers = screen.getAllByRole('header').map((h) => h.props.children)
    expect(headers.slice(1, 3)).toEqual(['DOIS', 'UM'])
  })

  it('a busca filtra', async () => {
    await render(<EmojiPickerSheet title="Adicionar reação" onSelect={jest.fn()} onClose={jest.fn()} />)
    await fireEvent.changeText(screen.getByLabelText('Buscar emoji…'), 'gat')
    expect(screen.getByRole('button', { name: ':gato:' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: ':cão:' })).toBeNull()
  })

  it('servidor com 250 emojis: só monta (e baixa) os que estão perto da tela', async () => {
    const emojis = Array.from({ length: 250 }, (_, i) => ({ id: `x${i}`, name: `x${i}`, server_id: 's1' }))
    useCustomEmojisStore.setState({ groups: [{ server_id: 's1', server_name: 'Um', emojis }] })
    await render(<EmojiPickerSheet title="Adicionar reação" onSelect={jest.fn()} onClose={jest.fn()} />)
    expect(screen.getByRole('button', { name: ':x0:' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: ':x249:' })).toBeNull()
  })

  it('reação: vai como <:id>', async () => {
    const onSelect = jest.fn()
    await render(<EmojiPickerSheet title="Adicionar reação" onSelect={onSelect} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: ':gato:' }))
    expect(onSelect).toHaveBeenCalledWith('<:e1>', 'normal')
  })

  it('mensagem: vai como <:nome:id>', async () => {
    const onSelectEmoji = jest.fn()
    await render(<MediaPickerSheet serverId="s1" onSelectEmoji={onSelectEmoji} onSelectGif={jest.fn()} onSelectSticker={jest.fn()} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: ':gato:' }))
    expect(onSelectEmoji).toHaveBeenCalledWith('<:gato:e1>')
  })

  it('sem permissão de itens de fora: só os emojis deste servidor, com o aviso', async () => {
    await render(<EmojiPickerSheet title="Adicionar reação" serverId="s1" allowExternal={false} onSelect={jest.fn()} onClose={jest.fn()} />)
    expect(screen.getByRole('button', { name: ':gato:' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: ':cão:' })).toBeNull()
    expect(screen.getByText('Você não tem permissão para usar itens de outros servidores aqui.')).toBeOnTheScreen()
  })

  it('no campo de envio a mesma regra vale', async () => {
    await render(<MediaPickerSheet serverId="s1" allowExternalEmojis={false} onSelectEmoji={jest.fn()} onSelectGif={jest.fn()} onSelectSticker={jest.fn()} onClose={jest.fn()} />)
    expect(screen.queryByRole('button', { name: ':cão:' })).toBeNull()
  })
})
