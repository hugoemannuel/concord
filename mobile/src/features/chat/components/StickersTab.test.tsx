import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ServerSticker } from '../api/stickers'
import { StickersTab } from './StickersTab'

jest.mock('../hooks/useStickerSrc', () => ({ useStickerSrc: () => ({ src: 'https://x/a.webp', failed: false }) }))

const sticker = (id: string, name: string, serverId = 'sv'): ServerSticker => ({ id, server_id: serverId, uploader_id: '', name, content_type: 'image/webp', size_bytes: 1, created_at: '' })
const packs = [{ id: 'natal', name: 'Natal', stickers: [sticker('p1', 'Peru fugindo', ''), sticker('p2', 'Duende exausto', '')] }]
const base = { serverId: 'sv', stickers: [sticker('s1', 'gato')], packs, loading: false, search: '', onSelect: jest.fn() }

describe('StickersTab', () => {
  beforeEach(() => jest.clearAllMocks())

  it('o pacote do app vem antes das do servidor e pode ser escolhido', async () => {
    await render(<StickersTab {...base} />)
    expect(screen.getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual(['Peru fugindo', 'Duende exausto', 'gato'])
    expect(screen.getByText('NATAL')).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Peru fugindo'))
    expect(base.onSelect).toHaveBeenCalledWith(packs[0].stickers[0])
  })

  it('na DM, só o pacote; sem ele, o aviso de antes', async () => {
    const { rerender } = await render(<StickersTab {...base} serverId={null} stickers={[]} />)
    expect(screen.getByLabelText('Peru fugindo')).toBeOnTheScreen()
    expect(screen.queryByText(/disponíveis em canais/)).toBeNull()
    await rerender(<StickersTab {...base} serverId={null} stickers={[]} packs={[]} />)
    expect(screen.getByText('Figurinhas ficam disponíveis em canais de servidores.')).toBeOnTheScreen()
  })

  it('a busca filtra os dois e avisa quando não acha', async () => {
    const { rerender } = await render(<StickersTab {...base} search="PERU" />)
    expect(screen.getAllByRole('button')).toHaveLength(1)
    await rerender(<StickersTab {...base} search="zzz" />)
    expect(screen.getByText('Nenhuma figurinha encontrada.')).toBeOnTheScreen()
  })

  it('servidor sem figurinhas continua avisando, abaixo do pacote', async () => {
    await render(<StickersTab {...base} stickers={[]} />)
    expect(screen.getByLabelText('Peru fugindo')).toBeOnTheScreen()
    expect(screen.getByText('Nenhuma figurinha no servidor ainda.')).toBeOnTheScreen()
  })
})
