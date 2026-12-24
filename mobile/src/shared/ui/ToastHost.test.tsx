import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { showToast, showToastAction, useToastStore } from '../store/toastStore'
import { TOAST_MS, ToastHost } from './ToastHost'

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

  it('o prazo de um aviso antigo não fecha o novo', () => {
    showToast('primeiro')
    const first = useToastStore.getState().current!.id
    showToast('segundo')
    useToastStore.getState().dismiss(first)
    expect(useToastStore.getState().current?.text).toBe('segundo')
  })
})
