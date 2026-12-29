import { fireEvent, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useRecentExpressions } from '../../emojis/store/recentExpressions'
import { deleteServerSticker } from '../../expressions/api/expressions'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import { fetchMyStickers, fetchStickerPacks, type ServerSticker } from '../api/stickers'
import { useStickersStore } from '../store/stickersStore'
import { StickersTab } from './StickersTab'

jest.mock('../hooks/useStickerSrc', () => ({ useStickerSrc: () => ({ src: 'https://x/a.webp', failed: false }) }))
jest.mock('../api/stickers', () => ({ fetchMyStickers: jest.fn(), fetchStickerPacks: jest.fn() }))
jest.mock('../../expressions/api/expressions', () => ({ deleteServerSticker: jest.fn(() => Promise.resolve()), uploadServerSticker: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const sticker = (id: string, name: string, serverId = 'sv', uploader = ''): ServerSticker => ({ id, server_id: serverId, uploader_id: uploader, name, content_type: 'image/webp', size_bytes: 1, created_at: '' })
const packs = [{ id: 'natal', name: 'Natal', stickers: [sticker('p1', 'Peru fugindo', ''), sticker('p2', 'Duende exausto', '')] }]
const onSelect = jest.fn()
const open = (props: Partial<Parameters<typeof StickersTab>[0]> = {}) => render(<StickersTab serverId="sv" search="" onSelect={onSelect} {...props} />)
const isSticker = (label: string) => ['Peru fugindo', 'Duende exausto', 'gato', 'foguete'].includes(label)
const shown = () => screen.getAllByRole('button').map((b) => b.props.accessibilityLabel).filter(isSticker)

describe('StickersTab', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useAuthStore.setState({ user: { id: 'eu' } as never })
    useStickersStore.setState({ groups: [], status: 'idle' })
    useRecentExpressions.setState({ emoji: {}, sticker: {}, userId: 'eu' })
    useServersStore.setState({ servers: [{ id: 'sv', name: 'Minha turma', owner_id: 'dono' }] as never })
    useServerRolesStore.setState({ load: jest.fn(() => Promise.resolve()), byServer: {} })
    jest.mocked(fetchStickerPacks).mockResolvedValue(packs)
    jest.mocked(fetchMyStickers).mockResolvedValue([
      { server_id: 'ou', server_name: 'Outro', stickers: [sticker('s2', 'foguete', 'ou', 'eu')] },
      { server_id: 'sv', server_name: 'Minha turma', stickers: [sticker('s1', 'gato')] }
    ])
  })

  it('o pacote do app, as deste servidor e as dos outros; escolhida, entra nas usadas com frequência', async () => {
    const view = await open()
    expect(shown()).toEqual(['Peru fugindo', 'Duende exausto', 'gato', 'foguete'])
    await fireEvent.press(screen.getByLabelText('foguete'))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 's2' }))
    await view.unmount()
    await open()
    expect(shown()).toEqual(['Peru fugindo', 'Duende exausto', 'foguete', 'gato', 'foguete'])
  })

  it('sem a permissão de itens de fora: só as deste servidor e as do app, com o aviso', async () => {
    await open({ allowExternal: false })
    expect(shown()).toEqual(['Peru fugindo', 'Duende exausto', 'gato'])
    expect(screen.getByText('Você não tem permissão para usar itens de outros servidores aqui.')).toBeOnTheScreen()
  })

  it('a busca filtra tudo e avisa quando não acha', async () => {
    const view = await open({ search: 'PERU' })
    expect(shown()).toEqual(['Peru fugindo'])
    await view.rerender(<StickersTab serverId="sv" search="zzz" onSelect={onSelect} />)
    expect(screen.getByText('Nenhuma figurinha encontrada.')).toBeOnTheScreen()
  })

  it('servidor sem figurinhas avisa na seção dele; sem nenhuma em lugar nenhum, o aviso geral', async () => {
    jest.mocked(fetchMyStickers).mockResolvedValue([])
    const view = await open()
    expect(screen.getByText('Nenhuma figurinha no servidor ainda.')).toBeOnTheScreen()
    await view.unmount()
    jest.mocked(fetchStickerPacks).mockResolvedValue([])
    await open({ serverId: null })
    expect(screen.getByText('Nenhuma figurinha nos seus servidores ainda.')).toBeOnTheScreen()
  })

  it('sem rede: diz que não carregou e tenta de novo', async () => {
    jest.mocked(fetchStickerPacks).mockResolvedValue([])
    jest.mocked(fetchMyStickers).mockRejectedValueOnce(new Error('rede'))
    await open()
    expect(screen.getByText('Não foi possível carregar as figurinhas.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(shown()).toEqual(['gato', 'foguete'])
  })

  it('segurar diz de onde vem; a minha dá para excluir, a do app não', async () => {
    await open()
    await fireEvent(screen.getByLabelText('Peru fugindo'), 'longPress')
    expect(screen.getByText('da Salinha')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Excluir figurinha' })).toBeNull()
    await fireEvent(screen.getByLabelText('foguete'), 'longPress')
    expect(screen.getByText('de Outro')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir figurinha' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }))
    expect(deleteServerSticker).toHaveBeenCalledWith('ou', 's2')
    expect(shown()).toEqual(['Peru fugindo', 'Duende exausto', 'gato'])
  })
})
