import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { State } from 'react-native-gesture-handler'
import { shareChatFile } from '../lib/chatFiles'
import { MediaLightbox } from './MediaLightbox'

jest.mock('expo-secure-store', () => ({ getItem: () => null }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../lib/chatFiles', () => ({ shareChatFile: jest.fn().mockResolvedValue(undefined), copyChatImage: jest.fn(), saveChatFile: jest.fn(), openChatFile: jest.fn() }))

const file = (name: string, mimeType = 'image/png') => ({ id: name, filename: name, mimeType, src: `file://${name}` })

const open = (onClose = jest.fn()) => render(<MediaLightbox images={[{ file: file('foto.png'), width: 800, height: 600 }]} onClose={onClose} />)
const zoomOut = () => screen.getByRole('button', { name: 'Diminuir zoom' })
const zoomIn = () => screen.getByRole('button', { name: 'Aumentar zoom' })

describe('MediaLightbox', () => {
  it('barra só com os ícones; em 1x o diminuir fica desativado', async () => {
    await open()
    expect(zoomOut()).toBeDisabled()
    expect(zoomIn()).toBeEnabled()
    expect(screen.queryByText(/%$/)).toBeNull()
  })

  it('+ amplia até 5x (aí desativa) e − volta até 1x', async () => {
    await open()
    await fireEvent.press(zoomIn())
    expect(zoomOut()).toBeEnabled()
    // 1,25^8 ≈ 5,96: passa de 5x e para no limite.
    for (let i = 0; i < 8; i++) await fireEvent.press(zoomIn())
    expect(zoomIn()).toBeDisabled()
    for (let i = 0; i < 8; i++) await fireEvent.press(zoomOut())
    expect(zoomOut()).toBeDisabled()
  })

  it('toque simples na imagem em 1x fecha', async () => {
    const onClose = jest.fn()
    await open(onClose)
    fireGestureHandler(getByGestureTestId('lightbox-toque'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ampliada, o toque simples não fecha (só o X)', async () => {
    const onClose = jest.fn()
    await open(onClose)
    await fireEvent.press(zoomIn())
    fireGestureHandler(getByGestureTestId('lightbox-toque'))
    expect(onClose).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByLabelText('Fechar'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('leitor de tela (TalkBack): ativar a imagem fecha', async () => {
    const onClose = jest.fn()
    await open(onClose)
    await fireEvent(screen.getByLabelText('Fechar imagem'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('duplo toque amplia e a barra acompanha', async () => {
    await open()
    await act(() => fireGestureHandler(getByGestureTestId('lightbox-duplo-toque')))
    expect(zoomOut()).toBeEnabled()
  })

  it('várias imagens: diz em qual está e passa de uma para a outra', async () => {
    const images = ['a.png', 'b.gif'].map((name) => ({ file: file(name, name.endsWith('gif') ? 'image/gif' : 'image/png') }))
    await render(<MediaLightbox images={images} onClose={jest.fn()} />)
    expect(screen.getByText('1 de 2')).toBeOnTheScreen()
    expect(screen.getByLabelText('Copiar imagem')).toBeOnTheScreen()
    const swipe = (actionName: string) => fireEvent(screen.getByLabelText('Fechar imagem'), 'accessibilityAction', { nativeEvent: { actionName } })
    await swipe('decrement')
    expect(screen.getByText('1 de 2')).toBeOnTheScreen()
    await swipe('increment')
    expect(screen.getByText('2 de 2')).toBeOnTheScreen()
    // O GIF copiado perderia a animação.
    expect(screen.queryByLabelText('Copiar imagem')).toBeNull()
    expect(screen.getByLabelText('Salvar imagem')).toBeOnTheScreen()
  })

  it('compartilha a imagem que está na tela', async () => {
    await open()
    await fireEvent.press(screen.getByLabelText('Compartilhar imagem'))
    expect(shareChatFile).toHaveBeenCalledWith(expect.objectContaining({ id: 'foto.png' }))
  })

  describe('arrastar sem zoom', () => {
    const drag = (translationX: number, translationY: number) =>
      act(async () =>
        fireGestureHandler(getByGestureTestId('lightbox-arraste'), [
          { state: State.BEGAN },
          { state: State.ACTIVE },
          { state: State.ACTIVE, translationX, translationY, velocityX: 0, velocityY: 0 },
          { state: State.END, translationX, translationY, velocityX: 0, velocityY: 0 }
        ])
      )

    it('para baixo fecha; pouco, a imagem volta', async () => {
      const onClose = jest.fn()
      await open(onClose)
      await drag(0, 5)
      expect(onClose).not.toHaveBeenCalled()
      await drag(0, 5000)
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })
})
