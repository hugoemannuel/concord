import { fireEvent, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useCustomEmojisStore } from '../../emojis/store/customEmojisStore'
import { useRecentExpressions } from '../../emojis/store/recentExpressions'
import { deleteServerEmoji } from '../../expressions/api/expressions'
import { Perm } from '../../servers/lib/permissions'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import { EmojiPickerSheet } from './EmojiPickerSheet'
import { MediaPickerSheet } from './MediaPickerSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn(() => Promise.resolve('tok')) }))
jest.mock('../hooks/useGifSearch', () => ({ useGifSearch: () => ({ gifs: [], loading: false, unavailable: false }) }))
jest.mock('../../emojis/api/emojis', () => ({ fetchBasePack: jest.fn(() => Promise.reject(new Error('rede'))) }))
jest.mock('../../expressions/api/expressions', () => ({ deleteServerEmoji: jest.fn(() => Promise.resolve()), uploadServerEmoji: jest.fn() }))

beforeEach(() => {
  // Antes dos emojis: trocar de conta limpa a lista.
  useAuthStore.setState({ user: { id: 'eu' } as never })
  useCustomEmojisStore.setState({
    load: jest.fn(() => Promise.resolve()),
    groups: [
      { server: { id: 's1', name: 'Um' }, items: [{ id: 'e1', name: 'gato', server_id: 's1', uploader_id: 'outra' }] },
      { server: { id: 's2', name: 'Dois' }, items: [{ id: 'e2', name: 'cão', server_id: 's2', uploader_id: 'eu' }] }
    ]
  })
  useRecentExpressions.setState({ emoji: {}, sticker: {}, userId: 'eu' })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Um', owner_id: 'dono' }, { id: 's2', name: 'Dois', owner_id: 'dono' }] as never })
  useServerRolesStore.setState({ load: jest.fn(() => Promise.resolve()), byServer: {} })
})

describe('emoji personalizado nos seletores', () => {
  it('carrega a lista e mostra o servidor atual primeiro', async () => {
    await render(<EmojiPickerSheet title="Adicionar reação" serverId="s2" onSelect={jest.fn()} onClose={jest.fn()} />)
    expect(useCustomEmojisStore.getState().load).toHaveBeenCalled()
    const headers = screen.getAllByRole('header').map((h) => h.props.children)
    expect(headers.slice(1, 4)).toEqual(['Usados com frequência', 'Dois', 'Um'])
  })

  it('a busca filtra', async () => {
    await render(<EmojiPickerSheet title="Adicionar reação" onSelect={jest.fn()} onClose={jest.fn()} />)
    await fireEvent.changeText(screen.getByLabelText('Buscar emoji…'), 'gat')
    expect(screen.getByRole('button', { name: ':gato:' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: ':cão:' })).toBeNull()
  })

  it('servidor com 250 emojis: só monta (e baixa) os que estão perto da tela', async () => {
    const emojis = Array.from({ length: 250 }, (_, i) => ({ id: `x${i}`, name: `x${i}`, server_id: 's1' }))
    useCustomEmojisStore.setState({ groups: [{ server: { id: 's1', name: 'Um' }, items: emojis }] })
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

  it('o que foi usado aparece nos usados com frequência na próxima vez', async () => {
    const view = await render(<EmojiPickerSheet title="Adicionar reação" onSelect={jest.fn()} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: ':cão:' }))
    await view.unmount()
    await render(<EmojiPickerSheet title="Adicionar reação" onSelect={jest.fn()} onClose={jest.fn()} />)
    expect(screen.getAllByRole('button', { name: ':cão:' })).toHaveLength(2)
  })

  describe('no campo de mensagem', () => {
    const open = () => render(<MediaPickerSheet serverId="s1" onSelectEmoji={jest.fn()} onSelectGif={jest.fn()} onSelectSticker={jest.fn()} onClose={jest.fn()} />)
    const role = (permissions: number) => useServerRolesStore.setState({ byServer: { s1: [{ id: 'todos', is_default: true, permissions } as never] } })

    it('"Novo emoji" só para quem pode adicionar; o contador, para todos', async () => {
      role(0)
      const view = await open()
      expect(screen.getByText('1 / 250 emojis')).toBeOnTheScreen()
      expect(screen.queryByRole('button', { name: 'Novo emoji' })).toBeNull()
      await view.unmount()
      role(Perm.ADD_EMOJIS)
      await open()
      await fireEvent.press(screen.getByRole('button', { name: 'Novo emoji' }))
      expect(screen.getByLabelText('Escolher imagem')).toBeOnTheScreen()
    })

    it('segurar mostra de onde vem; excluir, só o meu ou com a permissão no servidor aberto', async () => {
      role(0)
      await open()
      await fireEvent(screen.getByRole('button', { name: ':gato:' }), 'longPress')
      expect(screen.getByText('de Um')).toBeOnTheScreen()
      expect(screen.queryByRole('button', { name: 'Excluir emoji' })).toBeNull()
      await fireEvent(screen.getByRole('button', { name: ':cão:' }), 'longPress')
      expect(screen.getByText('de Dois')).toBeOnTheScreen()
      await fireEvent.press(screen.getByRole('button', { name: 'Excluir emoji' }))
      await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }))
      expect(deleteServerEmoji).toHaveBeenCalledWith('s2', 'e2')
      expect(screen.queryByRole('button', { name: ':cão:' })).toBeNull()
    })
  })
})
