import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { BackHandler, Pressable } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { saveLocalFile } from '../../chat/lib/chatFiles'
import { ORIGINAL, type EditState } from '../lib/editState'
import type { TextLayer } from '../lib/layers'
import { exportPhoto, openPhoto, TOO_BIG } from '../lib/photo'
import { emojiPicture, stickerPicture } from '../lib/pictures'
import { useImageEditorStore, type EditResult } from '../store/imageEditorStore'
import { ImageEditorHost } from './ImageEditorHost'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../chat/lib/chatFiles', () => ({ saveLocalFile: jest.fn().mockResolvedValue(true) }))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../lib/pictures', () => ({ stickerPicture: jest.fn(), emojiPicture: jest.fn(), customEmojiPicture: jest.fn() }))
jest.mock('../../chat/components/StickersTab', () => ({ StickersTab: ({ onSelect }: { onSelect: (s: unknown) => void }) => mockChoice('figurinha', onSelect) }))
jest.mock('../../chat/components/EmojisTab', () => ({ EmojisTab: ({ onSelect }: { onSelect: (s: unknown) => void }) => mockChoice('emoji', onSelect) }))
jest.mock('../lib/photo', () => ({ ...jest.requireActual('../lib/photo'), openPhoto: jest.fn(), exportPhoto: jest.fn() }))

/** O seletor de verdade tem testes próprios: aqui basta um item para tocar. */
function mockChoice(label: string, onSelect: (item: unknown) => void) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onSelect(label)} />
}

const original = { uri: 'file:///a.jpg', name: 'a.jpg', mimeType: 'image/jpeg', size: 10 }
const made = { ...original, uri: 'file:///editada.jpg' }
const photo = { file: original, type: 'image/jpeg' as const, natural: { width: 400, height: 200 } }
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const at = (x: number, y: number) => ({ nativeEvent: { locationX: x, locationY: y, pageX: x, pageY: y } })
const exported = (): EditState => jest.mocked(exportPhoto).mock.calls.at(-1)![1]

let backs: (() => boolean)[] = []
const goBack = () => act(async () => void backs.at(-1)?.())

async function open(state = ORIGINAL): Promise<{ answer: Promise<EditResult | null> }> {
  await render(<ImageEditorHost />)
  let answer!: Promise<EditResult | null>
  await act(async () => {
    answer = useImageEditorStore.getState().open({ original, state })
  })
  // Palco de 200x200: a foto 2:1 ocupa 200x100.
  const room = screen.getByTestId('palco').children[0]
  await fireEvent(room as never, 'layout', { nativeEvent: { layout: { width: 200, height: 200 } } })
  return { answer }
}

beforeEach(() => {
  jest.clearAllMocks()
  backs = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, fn) => {
    backs.push(fn as () => boolean)
    return { remove: () => void (backs = backs.filter((b) => b !== fn)) } as never
  })
  jest.mocked(openPhoto).mockResolvedValue(photo)
  jest.mocked(exportPhoto).mockResolvedValue(made)
  useImageEditorStore.getState().finish(null)
})

describe('ImageEditor', () => {
  it('gira, espelha, trava a proporção e entrega o arquivo com a edição guardada', async () => {
    const { answer } = await open()
    await press('Recortar e girar')
    await press('Girar')
    await press('Espelhar')
    await press('1:1')
    await press('Concluir')
    const result = await answer
    expect(result).toEqual({ file: made, edit: { original, state: exported() } })
    expect(exported()).toMatchObject({ turns: 3, flip: true, ratio: 1, crop: { w: 1, h: 0.5 } })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Concluir' })).toBeNull())
  })

  it('arrasta o canto e a caixa do recorte; o leitor de tela ajusta por ações', async () => {
    const { answer } = await open()
    await press('Recortar e girar')
    const corner = () => screen.getByLabelText('Canto de baixo à direita do recorte')
    await fireEvent(corner(), 'responderGrant', at(200, 100))
    await fireEvent(corner(), 'responderMove', at(100, 50))
    await fireEvent(corner(), 'responderRelease', at(100, 50))
    const box = screen.getByLabelText('Recorte')
    await fireEvent(box, 'responderGrant', at(0, 0))
    await fireEvent(box, 'responderMove', at(50, 0))
    await fireEvent(box, 'responderRelease', at(50, 0))
    await fireEvent(screen.getByLabelText('Recorte'), 'accessibilityAction', { nativeEvent: { actionName: 'down' } })
    await fireEvent(corner(), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
    await press('Concluir')
    await answer
    const { crop } = exported()
    expect(crop.x).toBeCloseTo(0.25)
    expect(crop.y).toBeCloseTo(0.05)
    expect(crop.w).toBeCloseTo(0.45)
    expect(crop.h).toBeCloseTo(0.45)
  })

  it('risca com a cor e a espessura escolhidas; desfazer tira o último passo', async () => {
    const { answer } = await open()
    await press('Desenhar')
    await press('Azul')
    await press('Grossa')
    const area = screen.getByTestId('area-de-risco')
    for (const y of [25, 75]) {
      await fireEvent(area, 'responderGrant', at(0, y))
      await fireEvent(area, 'responderMove', at(100, y))
      await fireEvent(area, 'responderRelease', at(100, y))
    }
    await press('Desfazer')
    await press('Concluir')
    await answer
    expect(exported().layers).toEqual([{ kind: 'stroke', color: '#38bdf8', width: 0.02, points: [{ x: 0, y: 0.25 }, { x: 0.5, y: 0.25 }] }])
  })

  it('voltar ao original devolve o próprio arquivo, sem regravar', async () => {
    const { answer } = await open({ ...ORIGINAL, turns: 1 })
    await press('Voltar ao original')
    await press('Concluir')
    expect(await answer).toEqual({ file: original })
    expect(exportPhoto).not.toHaveBeenCalled()
  })

  it('o Voltar do Android fecha a ferramenta, depois pergunta antes de perder a edição', async () => {
    const { answer } = await open()
    await press('Recortar e girar')
    await press('Girar')
    await goBack()
    expect(screen.queryByRole('button', { name: 'Girar' })).toBeNull()
    await goBack()
    await press('Descartar')
    expect(await answer).toBeNull()
  })

  it('sem mudança, fechar não pergunta nada', async () => {
    const { answer } = await open()
    await press('Fechar')
    expect(await answer).toBeNull()
  })

  it('baixar salva a versão editada e continua no editor', async () => {
    await open({ ...ORIGINAL, turns: 1 })
    await press('Baixar')
    await waitFor(() => expect(saveLocalFile).toHaveBeenCalledWith(made.uri, 'a.jpg', 'image/jpeg'))
    expect(screen.getByRole('button', { name: 'Concluir' })).toBeOnTheScreen()
  })

  it('falha ao gravar avisa e deixa tentar de novo; foto que não abre diz por quê', async () => {
    await open({ ...ORIGINAL, turns: 1 })
    jest.mocked(exportPhoto).mockRejectedValueOnce(new Error('memória'))
    await press('Concluir')
    expect(await screen.findByText('Não foi possível gerar a imagem.')).toBeOnTheScreen()
    jest.mocked(openPhoto).mockRejectedValueOnce(new Error(TOO_BIG))
    await act(async () => useImageEditorStore.getState().finish(null))
    await act(async () => void useImageEditorStore.getState().open({ original, state: ORIGINAL }))
    expect(await screen.findByText(TOO_BIG)).toBeOnTheScreen()
  })

  const palm = (...points: [number, number][]) => ({
    nativeEvent: {
      locationX: points[0]?.[0],
      locationY: points[0]?.[1],
      touches: points.map(([pageX, pageY], identifier) => ({ pageX, pageY, identifier }))
    }
  })
  const surface = () => screen.getByTestId('area-das-pecas', { includeHiddenElements: true })
  const text = () => exported().layers[0] as TextLayer

  it('texto: escreve, arrasta com um dedo, aumenta e gira com dois, e um desfazer por gesto', async () => {
    const { answer } = await open()
    await press('Texto')
    await fireEvent.changeText(screen.getByLabelText('Texto na foto'), 'oi gente')
    await press('Amarelo')
    await press('Fundo')
    await press('Pronto')
    expect(screen.getByLabelText('Texto: oi gente')).toBeOnTheScreen()
    // A foto 2:1 ocupa 200x100: o meio é (100, 50).
    await fireEvent(surface(), 'responderGrant', palm([100, 50]))
    await fireEvent(surface(), 'responderMove', palm([120, 50]))
    await fireEvent(surface(), 'responderRelease', palm())
    await fireEvent(surface(), 'responderGrant', palm([120, 50]))
    await fireEvent(surface(), 'responderMove', palm([100, 50], [140, 50]))
    await fireEvent(surface(), 'responderMove', palm([120, 10], [120, 90]))
    await fireEvent(surface(), 'responderRelease', palm())
    await press('Concluir')
    await answer
    expect(text()).toMatchObject({ kind: 'text', text: 'oi gente', color: '#eab308', filled: true })
    expect(text().x).toBeCloseTo(0.6)
    expect(text().size).toBeCloseTo(0.16)
    expect(text().angle).toBeCloseTo(Math.PI / 2)
  })

  it('tocar de novo no texto escolhido reabre o campo; os botões ajustam e apagam', async () => {
    const { answer } = await open()
    await press('Texto')
    await fireEvent.changeText(screen.getByLabelText('Texto na foto'), 'oi')
    await press('Pronto')
    await fireEvent(surface(), 'responderGrant', palm([100, 50]))
    await fireEvent(surface(), 'responderRelease', palm())
    await fireEvent.changeText(screen.getByLabelText('Texto na foto'), 'tchau')
    await press('Pronto')
    await press('Aumentar')
    await press('Girar')
    // Tocar fora solta a peça; o leitor de tela a escolhe de volta.
    await fireEvent(surface(), 'responderGrant', palm([1, 1]))
    await fireEvent(surface(), 'responderRelease', palm())
    expect(screen.queryByRole('button', { name: 'Apagar' })).toBeNull()
    await fireEvent(screen.getByLabelText('Texto: tchau'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } })
    await press('Diminuir')
    await press('Apagar')
    await press('Desfazer')
    await press('Concluir')
    await answer
    expect(text()).toMatchObject({ text: 'tchau' })
    expect(text().angle).toBeCloseTo(Math.PI / 12)
  })

  it('texto vazio não entra; esvaziar um que existe o apaga; Voltar cancela a escrita', async () => {
    const { answer } = await open()
    await press('Texto')
    await press('Pronto')
    await press('Texto')
    await fireEvent.changeText(screen.getByLabelText('Texto na foto'), 'some')
    await goBack()
    expect(screen.queryByLabelText('Texto: some')).toBeNull()
    await press('Texto')
    await fireEvent.changeText(screen.getByLabelText('Texto na foto'), 'fica')
    await press('Pronto')
    await press('Editar texto')
    await fireEvent.changeText(screen.getByLabelText('Texto na foto'), ' ')
    await press('Pronto')
    await press('Concluir')
    expect(await answer).toEqual({ file: original })
  })

  it('figurinha: escolhida no seletor, entra no meio da foto; tocar de novo não abre campo', async () => {
    const { answer } = await open()
    jest.mocked(stickerPicture).mockResolvedValue({ picture: { width: () => 100, height: () => 100 } as never, label: 'gato' })
    await press('Figurinhas e emojis')
    await press('figurinha')
    expect(screen.getByLabelText('Figurinha: gato')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Editar texto' })).toBeNull()
    await fireEvent(surface(), 'responderGrant', palm([100, 50]))
    await fireEvent(surface(), 'responderRelease', palm())
    expect(screen.queryByLabelText('Texto na foto')).toBeNull()
    await press('Concluir')
    await answer
    expect(exported().layers).toEqual([expect.objectContaining({ kind: 'picture', label: 'gato', x: 0.5, y: 0.5, size: 0.3 })])
  })

  it('emoji entra pela outra aba; o que não baixa avisa e não muda a foto', async () => {
    const { answer } = await open()
    await press('Figurinhas e emojis')
    await fireEvent.press(screen.getByRole('tab', { name: 'Emojis' }))
    jest.mocked(emojiPicture).mockRejectedValue(new Error('rede'))
    await press('emoji')
    expect(showToast).toHaveBeenCalledWith('Não foi possível usar essa figurinha.', 'error')
    await press('Concluir')
    expect(await answer).toEqual({ file: original })
  })
})
