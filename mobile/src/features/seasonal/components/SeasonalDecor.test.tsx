import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { usePathname } from 'expo-router'
import { request } from '../../../shared/api/client'
import { useReduceMotion } from '../../profile/hooks/pauseSignals'
import type { Gift } from '../lib/giftDrop'
import { startShow } from '../lib/showDriver'
import { useNatalPrefsStore } from '../store/natalPrefsStore'
import { Decor, Lights, SeasonalDecor, SeasonalLights } from './SeasonalDecor'

jest.mock('expo-router', () => ({ usePathname: jest.fn(() => '/') }))
jest.mock('../../profile/hooks/pauseSignals', () => ({ useAppActive: () => true, useReduceMotion: jest.fn(() => false) }))
jest.mock('../../../shared/api/client', () => ({ request: jest.fn(), ApiError: class extends Error {} }))
jest.mock('../lib/showDriver', () => ({ startShow: jest.fn(() => () => {}) }))

const hidden = { includeHiddenElements: true }
const gift: Gift = { id: 7, kind: 'raro', serverId: 's-1', art: 0, left: 50, size: 48, duration: 10, delay: 0, sway: 0, spin: 0 }
const driver = () => jest.mocked(startShow).mock.lastCall![0]

beforeEach(() => {
  jest.mocked(usePathname).mockReturnValue('/')
  jest.mocked(useReduceMotion).mockReturnValue(false)
  useNatalPrefsStore.setState({ snow: true, fun: true })
  jest.mocked(startShow).mockClear()
})

describe('enfeites do tema de Natal', () => {
  it('fora do tema de Natal não desenha nada', async () => {
    await render(
      <>
        <SeasonalLights />
        <SeasonalDecor />
      </>
    )
    expect(screen.toJSON()).toBeNull()
  })

  // Regressão: o pisca-pisca passava por cima do texto dos avisos do topo (evento de XP, conexão, versão nova).
  it('o pisca-pisca fica preso à área das telas, e some na chamada', async () => {
    const view = await render(<Lights />)
    expect(screen.getByTestId('natal-lights', hidden)).toHaveStyle({ top: 0 })
    jest.mocked(usePathname).mockReturnValue('/chamada')
    await view.rerender(<Lights />)
    expect(screen.toJSON()).toHaveStyle({ display: 'none' })
  })

  it('cada opção desliga a sua parte', async () => {
    await render(<Decor />)
    expect(screen.getByTestId('natal-snow', hidden)).toBeTruthy()
    await act(() => useNatalPrefsStore.setState({ snow: false, fun: false }))
    expect(screen.queryByTestId('natal-snow', hidden)).toBeNull()
  })

  it('com "reduzir movimento" não cai neve nem presente', async () => {
    jest.mocked(useReduceMotion).mockReturnValue(true)
    await render(<Decor />)
    expect(screen.queryByTestId('natal-snow', hidden)).toBeNull()
    expect(startShow).not.toHaveBeenCalled()
  })

  it.each(['/chamada', '/chamada-recebida', '/tela-cheia', '/visitas/s-1'])('na tela de chamada %s some e nada novo entra', async (path) => {
    jest.mocked(usePathname).mockReturnValue(path)
    await render(<Decor />)
    expect(screen.toJSON()).toHaveStyle({ display: 'none' })
    expect(driver().canPlay()).toBe(false)
  })

  it('tocar num presente estoura e mostra quanto o servidor contou', async () => {
    jest.mocked(request).mockResolvedValue({ gained: 3, total: 9 })
    await render(<Decor />)
    await act(() => driver().dispatch({ type: 'wave', gifts: [gift] }))
    await fireEvent(screen.getByTestId('gift-7', hidden), 'pressIn', { nativeEvent: { pageX: 100, pageY: 200 } })
    expect(screen.queryByTestId('gift-7', hidden)).toBeNull()
    expect(screen.getByTestId('natal-burst', hidden)).toBeTruthy()
    expect(request).toHaveBeenCalledWith('/natal/presentes/s-1/pegar', { method: 'POST' })
    await waitFor(() => expect(screen.getByText('+3', hidden)).toBeTruthy())
  })

  it('sem servidor o presente estoura do mesmo jeito, sem número', async () => {
    jest.mocked(request).mockRejectedValue(new Error('sem rede'))
    await render(<Decor />)
    await act(() => driver().dispatch({ type: 'wave', gifts: [gift] }))
    await fireEvent(screen.getByTestId('gift-7', hidden), 'pressIn', { nativeEvent: { pageX: 100, pageY: 200 } })
    expect(screen.getByTestId('natal-burst', hidden)).toBeTruthy()
    expect(screen.queryByText(/^\+/, hidden)).toBeNull()
  })

  it('o trenó passa jogando presentes', async () => {
    await render(<Decor />)
    await act(() => driver().dispatch({ type: 'fly', pass: { fromLeft: false, top: 20, rise: 0, scale: 1, duration: 10, golden: false }, gifts: [{ ...gift, sleigh: true, delay: 4 }] }))
    expect(screen.getByTestId('natal-sleigh', hidden)).toBeTruthy()
    // Ainda na mão do Papai Noel.
    expect(screen.queryByTestId('gift-7', hidden)).toBeNull()
  })
})
