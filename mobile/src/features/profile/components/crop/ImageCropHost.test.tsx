import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { cropImage } from '../../lib/crop/cropImage'
import { openImage } from '../../lib/crop/skiaMedia'
import { useCropStore } from '../../store/cropStore'
import { ImageCropHost } from './ImageCropHost'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../lib/crop/cropImage', () => ({ cropImage: jest.fn() }))
jest.mock('../../lib/crop/skiaMedia', () => ({ openImage: jest.fn(), sizeOf: () => ({ width: 1000, height: 500 }) }))

const file = { uri: 'file:///a.gif', name: 'a.gif', mimeType: 'image/gif' }
const result = { uri: 'file:///r.gif', name: 'r.gif', mimeType: 'image/gif' }
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const touches = (...points: [number, number][]) => ({ nativeEvent: { touches: points.map(([pageX, pageY]) => ({ pageX, pageY })) } })

async function open(kind: 'avatar' | 'banner' = 'avatar') {
  await render(<ImageCropHost />)
  const asked: { answer?: Promise<unknown> } = {}
  await act(async () => {
    asked.answer = useCropStore.getState().open({ file, kind })
  })
  return asked
}

describe('ImageCropHost', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useCropStore.getState().finish(null)
    jest.mocked(openImage).mockResolvedValue({} as never)
    jest.mocked(cropImage).mockResolvedValue(result)
  })

  it('arrasta, amplia com dois dedos e entrega o recorte a quem pediu', async () => {
    const { answer } = await open()
    const area = await screen.findByLabelText(/Área do recorte/)
    await fireEvent(area, 'responderGrant', touches([100, 100]))
    await fireEvent(area, 'responderMove', touches([5000, 100]))
    await fireEvent(area, 'responderMove', touches([90, 100], [110, 100]))
    await fireEvent(area, 'responderMove', touches([80, 100], [120, 100]))
    expect(screen.getByRole('adjustable', { name: 'Zoom' }).props.accessibilityValue).toEqual({ text: '200%' })
    await press('Aplicar')
    expect(await answer).toEqual(result)
    const [, rect, natural, out] = jest.mocked(cropImage).mock.calls[0]
    expect(rect.sw).toBeCloseTo(250)
    expect(natural).toEqual({ width: 1000, height: 500 })
    expect(out).toEqual({ width: 512, height: 512 })
    await waitFor(() => expect(screen.queryByText('Editar imagem')).toBeNull())
  })

  it('cancelar devolve null; Redefinir volta ao começo', async () => {
    const { answer } = await open('banner')
    await fireEvent(await screen.findByRole('adjustable', { name: 'Zoom' }), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    expect(screen.getByRole('adjustable', { name: 'Zoom' }).props.accessibilityValue).toEqual({ text: '105%' })
    await press('Redefinir')
    expect(screen.getByRole('adjustable', { name: 'Zoom' }).props.accessibilityValue).toEqual({ text: '100%' })
    await press('Cancelar')
    expect(await answer).toBeNull()
  })

  it('imagem que não abre ou recorte que falha mostram o motivo', async () => {
    jest.mocked(cropImage).mockRejectedValueOnce(new Error('Esse GIF tem quadros demais (o máximo é 300).'))
    await open()
    await screen.findByLabelText(/Área do recorte/)
    await press('Aplicar')
    expect(await screen.findByText('Esse GIF tem quadros demais (o máximo é 300).')).toBeOnTheScreen()
    jest.mocked(openImage).mockRejectedValueOnce(new Error('x'))
    await act(async () => void useCropStore.getState().open({ file: { ...file, uri: 'file:///b.gif' }, kind: 'avatar' }))
    expect(await screen.findByText('Não foi possível abrir essa imagem.')).toBeOnTheScreen()
  })
})
