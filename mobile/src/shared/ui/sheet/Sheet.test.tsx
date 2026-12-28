import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { BackHandler, Pressable, Text, TextInput } from 'react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { hideKeyboard, placeViews, showKeyboard } from '../../../../tests/mocks/keyboard'
import { ModalSheet } from '../ModalSheet'
import { SheetProvider, SheetScreen } from './sheetHost'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24, left: 0, right: 0 }) }))

const app = (children: React.ReactNode) => (
  <GestureHandlerRootView>
    <SheetProvider>{children}</SheetProvider>
  </GestureHandlerRootView>
)

/** O voltar do Android: quem se inscreveu por último responde primeiro. */
function mockBack() {
  const handlers: (() => unknown)[] = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
    const handler = listener as () => unknown
    handlers.push(handler)
    return { remove: () => void handlers.splice(handlers.indexOf(handler), 1) }
  })
  return { press: () => act(async () => void handlers.at(-1)?.()), handlers }
}

/** Uma tela com um botão que abre a folha, que por sua vez abre outra. */
function Screen({ onSecondClose = jest.fn() }: { onSecondClose?: () => void }) {
  const [open, setOpen] = useState(0)
  const [text, setText] = useState('')
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Abrir" onPress={() => setOpen(1)} />
      {open > 0 ? (
        <ModalSheet title="Primeira" onClose={() => setOpen(0)}>
          <TextInput accessibilityLabel="Nome" value={text} onChangeText={setText} />
          <Text>{`digitou ${text}`}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Mais" onPress={() => setOpen(2)} />
        </ModalSheet>
      ) : null}
      {open > 1 ? (
        <ModalSheet
          title="Segunda"
          onClose={() => {
            onSecondClose()
            setOpen(1)
          }}
        >
          <Text>em cima</Text>
        </ModalSheet>
      ) : null}
    </>
  )
}

const open = async () => fireEvent.press(screen.getByRole('button', { name: 'Abrir' }))

describe('folhas', () => {
  afterEach(() => jest.restoreAllMocks())

  it('abre por cima da tela, que sai do alcance do leitor de tela; o que se digita atualiza a folha', async () => {
    await render(app(<Screen />))
    await open()
    expect(screen.getByRole('header', { name: 'Primeira' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Abrir' })).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ana')
    expect(screen.getByText('digitou Ana')).toBeOnTheScreen()
  })

  it('toque fora e X fecham, e a tela volta a ser lida', async () => {
    await render(app(<Screen />))
    await open()
    await fireEvent.press(screen.getByLabelText('Fechar Primeira'))
    expect(screen.queryByText('Primeira')).toBeNull()
    await open()
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByText('Primeira')).toBeNull()
    expect(screen.getByRole('button', { name: 'Abrir' })).toBeOnTheScreen()
  })

  it('com onBack, o voltar do Android faz o que ele manda, sem fechar', async () => {
    const back = mockBack()
    const [onClose, onBack] = [jest.fn(), jest.fn()]
    await render(
      app(
        <ModalSheet title="Detalhe" onClose={onClose} onBack={onBack}>
          <Text>evento</Text>
        </ModalSheet>
      )
    )
    await back.press()
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('empilhadas: o voltar do Android fecha a de cima, depois a de baixo; sem folha, ele é da tela', async () => {
    const back = mockBack()
    await render(app(<Screen />))
    expect(back.handlers).toHaveLength(0)
    await open()
    await fireEvent.press(screen.getByRole('button', { name: 'Mais' }))
    expect(screen.getByText('em cima')).toBeOnTheScreen()
    // Só a de cima é lida.
    expect(screen.queryByRole('header', { name: 'Primeira' })).toBeNull()
    await back.press()
    expect(screen.queryByText('em cima')).toBeNull()
    expect(screen.getByRole('header', { name: 'Primeira' })).toBeOnTheScreen()
    await back.press()
    expect(screen.queryByText('Primeira')).toBeNull()
    expect(back.handlers).toHaveLength(0)
  })

  it('sem onClose (salvando), voltar não fecha nem sai da tela', async () => {
    const back = mockBack()
    await render(app(<ModalSheet title="Salvando">{null}</ModalSheet>))
    expect(back.handlers.at(-1)?.()).toBe(true)
    expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull()
    expect(screen.getByText('Salvando')).toBeOnTheScreen()
  })

  it('arrastar a alça para baixo fecha; um arrasto curto não', async () => {
    const onClose = jest.fn()
    await render(app(<ModalSheet title="Arraste" onClose={onClose}>{null}</ModalSheet>))
    const drag = (translationY: number) =>
      act(async () =>
        fireGestureHandler(getByGestureTestId('folha-arrastar'), [
          { state: State.BEGAN, translationY: 0 },
          { state: State.ACTIVE, translationY },
          { state: State.END, translationY, velocityY: 0 }
        ])
      )
    await drag(40)
    expect(onClose).not.toHaveBeenCalled()
    await drag(5000)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  // Regressão: no Android 15+ a janela não encolhe com o teclado, e o campo da folha ficava atrás dele.
  it('sobe com o teclado e volta quando ele fecha', async () => {
    placeViews(0)
    await render(app(<ModalSheet title="Teclado" onClose={() => {}}>{null}</ModalSheet>))
    const frame = screen.getByTestId('folha')
    expect(frame).toHaveStyle({ paddingBottom: 0 })
    await showKeyboard(500)
    expect(frame).toHaveStyle({ paddingBottom: 300 })
    await hideKeyboard()
    expect(frame).toHaveStyle({ paddingBottom: 0 })
  })

  it('outra tela na frente: a folha da tela de baixo se esconde e volta com o que foi escrito', async () => {
    const tree = (focused: boolean) =>
      app(
        <SheetScreen focused={focused}>
          <Screen />
        </SheetScreen>
      )
    const { rerender } = await render(tree(true))
    await open()
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ana')
    await rerender(tree(false))
    expect(screen.queryByText('digitou Ana')).toBeNull()
    // A tela da frente continua sendo lida.
    expect(screen.getByRole('button', { name: 'Abrir' })).toBeOnTheScreen()
    await rerender(tree(true))
    expect(screen.getByText('digitou Ana')).toBeOnTheScreen()
  })
})
