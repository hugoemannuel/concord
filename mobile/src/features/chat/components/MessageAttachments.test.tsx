import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { Attachment } from '../api/messages'
import { MessageAttachments } from './MessageAttachments'

let mockStatus = 'readyToPlay'
const mockPlayer = { play: jest.fn(), status: 'loading' }
jest.mock('expo-video', () => ({
  useVideoPlayer: (src: string, setup: (p: unknown) => void) => {
    const { useState } = jest.requireActual('react')
    const [player] = useState(() => {
      setup(mockPlayer)
      return { ...mockPlayer, src }
    })
    return player
  },
  VideoView: (props: Record<string, unknown>) => {
    const { View } = jest.requireActual('react-native')
    return <View testID={props.testID as string} accessibilityLabel={(props.player as { src: string }).src} />
  }
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null }))
jest.mock('expo', () => ({ useEvent: () => ({ status: mockStatus }) }))
jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))

const att = (over: Partial<Attachment>): Attachment => ({ id: 'a1', kind: 'image', content_type: 'image/png', filename: 'foto.png', size_bytes: 1024, width: 800, height: 600, ...over })

describe('MessageAttachments', () => {
  it('imagem: carrega com o token e abre em tela cheia ao tocar', async () => {
    await render(<MessageAttachments attachments={[att({})]} />)
    const button = await screen.findByRole('imagebutton', { name: 'foto.png' })
    await waitFor(() => expect(screen.getByTestId('anexo-imagem').props.source.uri).toMatch(/\/media\/a1\?token=tk$/))
    await fireEvent.press(button)
    expect(await screen.findByLabelText('Fechar imagem')).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Fechar'))
    await waitFor(() => expect(screen.queryByLabelText('Fechar imagem')).toBeNull())
  })

  it('imagem que falha duas vezes mostra o aviso', async () => {
    await render(<MessageAttachments attachments={[att({})]} />)
    const img = await waitFor(() => screen.getByTestId('anexo-imagem'))
    await fireEvent(img, 'error')
    await fireEvent(await waitFor(() => screen.getByTestId('anexo-imagem')), 'error')
    expect(await screen.findByText('Não foi possível carregar a imagem.')).toBeOnTheScreen()
  })

  it('vídeo: toca dentro da conversa ao tocar no botão; áudio: o tocador dentro da mensagem', async () => {
    mockStatus = 'readyToPlay'
    await render(
      <MessageAttachments
        attachments={[att({ id: 'v1', kind: 'video', filename: 'clipe.mp4', size_bytes: 5 * 1024 * 1024 }), att({ id: 'u1', kind: 'audio', filename: 'voz.mp3', size_bytes: 512 })]}
      />
    )
    expect(screen.getByText('clipe.mp4 · 5 MB')).toBeOnTheScreen()
    expect(screen.getByText('voz.mp3')).toBeOnTheScreen()
    expect(screen.queryByTestId('anexo-video')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Reproduzir clipe.mp4' }))
    const video = await screen.findByTestId('anexo-video')
    expect(video.props.accessibilityLabel).toMatch(/\/media\/v1\?token=tk$/)
    expect(mockPlayer.play).toHaveBeenCalled()
  })

  it('vídeo que não carrega (nem com token novo) mostra o aviso', async () => {
    mockStatus = 'error'
    await render(<MessageAttachments attachments={[att({ id: 'v2', kind: 'video', filename: 'ruim.mp4' })]} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Reproduzir ruim.mp4' }))
    expect(await screen.findByText('Não foi possível carregar o vídeo.')).toBeOnTheScreen()
  })
})
