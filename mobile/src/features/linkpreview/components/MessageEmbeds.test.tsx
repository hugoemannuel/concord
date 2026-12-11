import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Linking } from 'react-native'
import type { Message } from '../../chat/api/messages'
import { getLinkPreview } from '../api/linkPreviews'
import { useLinkPreviewStore } from '../store/linkPreviewStore'
import { MessageEmbeds } from './MessageEmbeds'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/linkPreviews', () => ({
  getLinkPreview: jest.fn(),
  linkPreviewImageUrl: (id: string) => `https://api/link-previews/image/${id}`
}))

const msg = (extra: Partial<Message> = {}): Message => ({ id: 'm1', author_id: 'eu', content: 'olha https://site.com', created_at: '', ...extra })

beforeEach(() => {
  useLinkPreviewStore.getState().reset()
  jest.mocked(getLinkPreview).mockReset()
})

describe('MessageEmbeds', () => {
  it('mostra o cartão com site, título (abre o link) e descrição', async () => {
    jest.mocked(getLinkPreview).mockResolvedValue({ url: 'https://site.com', site_name: 'Site', title: 'Título', description: 'Descrição', color: '#ff0000' })
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    await render(<MessageEmbeds message={msg()} />)
    await fireEvent.press(await screen.findByRole('link', { name: 'Título' }))
    expect(open).toHaveBeenCalledWith('https://site.com')
    expect(screen.getByText('Site')).toBeOnTheScreen()
    expect(screen.getByText('Descrição')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Remover prévias')).toBeNull()
  })

  it('vídeo do YouTube: o play abre no YouTube', async () => {
    jest.mocked(getLinkPreview).mockResolvedValue({ url: 'https://youtu.be/x', title: 'Clipe', youtube_id: 'dQw4w9WgXcQ', image_id: 'img' })
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    await render(<MessageEmbeds message={msg({ content: 'https://youtu.be/x' })} />)
    await fireEvent.press(await screen.findByLabelText('Assistir no YouTube: Clipe'))
    expect(open).toHaveBeenCalledWith('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
  })

  it('autor tira as prévias pelo X, com confirmação', async () => {
    jest.mocked(getLinkPreview).mockResolvedValue({ url: 'https://site.com', title: 'Título' })
    const onRemove = jest.fn().mockResolvedValue(undefined)
    await render(<MessageEmbeds message={msg()} onRemove={onRemove} />)
    await fireEvent.press(await screen.findByLabelText('Remover prévias'))
    expect(screen.getByText('As prévias de link desta mensagem somem para todo mundo.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Remover'))
    await waitFor(() => expect(onRemove).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' })))
  })

  it('prévias removidas pelo autor ou sem link: nada', async () => {
    await render(<MessageEmbeds message={msg({ embeds_suppressed: true })} />)
    await render(<MessageEmbeds message={msg({ content: 'sem link' })} />)
    expect(getLinkPreview).not.toHaveBeenCalled()
  })
})
