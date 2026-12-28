import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { hideKeyboard, placeViews, showKeyboard } from '../../../tests/mocks/keyboard'
import { showToast, showToastAction, useToastStore } from '../store/toastStore'
import { TOAST_MS, ToastHost } from './ToastHost'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 24, left: 0, right: 0 }) }))

beforeEach(() => {
  jest.useFakeTimers()
  useToastStore.setState({ current: null })
})
afterEach(() => jest.useRealTimers())

describe('ToastHost', () => {
  it('mostra o aviso e some sozinho', async () => {
    await render(<ToastHost />)
    await act(async () => showToast('Texto copiado'))
    expect(screen.getByText('Texto copiado')).toBeOnTheScreen()
    await act(async () => jest.advanceTimersByTime(TOAST_MS))
    expect(screen.queryByText('Texto copiado')).toBeNull()
  })

  it('tocar fecha na hora', async () => {
    await render(<ToastHost />)
    await act(async () => showToast('Não foi possível excluir a mensagem.', 'error'))
    await fireEvent.press(screen.getByRole('alert'))
    expect(screen.queryByText('Não foi possível excluir a mensagem.')).toBeNull()
  })

  it('com botão: fica mais tempo, e o botão fecha e roda a ação', async () => {
    const run = jest.fn()
    await render(<ToastHost />)
    await act(async () => showToastAction('Caio entrou no time.', { label: 'Ver partida', run }))
    await act(async () => jest.advanceTimersByTime(TOAST_MS))
    await fireEvent.press(screen.getByRole('button', { name: 'Ver partida' }))
    expect(run).toHaveBeenCalled()
    expect(screen.queryByText('Caio entrou no time.')).toBeNull()
  })

  // Regressão: o erro de uma folha aberta com o teclado saía atrás dele.
  it('com o teclado aberto, aparece em cima dele', async () => {
    placeViews(0)
    await render(<ToastHost />)
    await act(async () => showToast('Não deu para salvar.', 'error'))
    expect(screen.getByTestId('aviso')).toHaveStyle({ paddingBottom: 120 })
    await showKeyboard(500)
    expect(screen.getByTestId('aviso')).toHaveStyle({ paddingBottom: 312 })
    await hideKeyboard()
  })

  it('o prazo de um aviso antigo não fecha o novo', () => {
    showToast('primeiro')
    const first = useToastStore.getState().current!.id
    showToast('segundo')
    useToastStore.getState().dismiss(first)
    expect(useToastStore.getState().current?.text).toBe('segundo')
  })
})
