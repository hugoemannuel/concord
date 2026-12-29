import { act, render, screen, within } from '@testing-library/react-native'
import { useIsFocused } from 'expo-router'
import { EffectCanvas } from './EffectCanvas'
import { EffectsFocusProvider } from '../EffectsFocus'
import { useAppActive, useReduceMotion } from '../../hooks/pauseSignals'
import { useEffectPicture } from '../../hooks/useEffectPicture'
import type { EffectFx } from '../../lib/cardLook'

// As camadas do cartão ficam ocultas do leitor de tela de propósito: os testes as procuram assim mesmo.
const HIDDEN = { includeHiddenElements: true } as const

jest.mock('expo-router', () => ({ useIsFocused: jest.fn() }))
jest.mock('../../hooks/pauseSignals', () => ({ useAppActive: jest.fn(), useReduceMotion: jest.fn() }))
jest.mock('../../hooks/useEffectPicture', () => ({ useEffectPicture: jest.fn() }))

const FX: EffectFx = {
  id: 'fire',
  params: { density: 1, speed: 1, color: '#ff7a1a' },
  look: { size: 1, flow: null, direction: 'default', opacity: 1, palette: 'single', color2: '#ffff00', area: 'full', glow: 0 }
}
const picture = { value: {} }

function setSignals({ focused = true, active = true, reduce = false } = {}): void {
  jest.mocked(useIsFocused).mockReturnValue(focused)
  jest.mocked(useAppActive).mockReturnValue(active)
  jest.mocked(useReduceMotion).mockReturnValue(reduce)
}

const mount = () =>
  render(
    <EffectsFocusProvider>
      <EffectCanvas fx={FX} width={300} height={200} bannerHeight={108} />
    </EffectsFocusProvider>
  )
const modeOf = (): unknown => jest.mocked(useEffectPicture).mock.calls.at(-1)?.[3]

describe('EffectCanvas', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useEffectPicture).mockReturnValue(picture as never)
    setSignals()
  })

  it('anima quando a tela está em foco, o app em primeiro plano e o sistema não pede menos movimento', async () => {
    await mount()
    expect(modeOf()).toBe('run')
    expect(jest.mocked(useEffectPicture)).toHaveBeenCalledWith(FX, 300, 200, 'run')
    expect(screen.getByTestId('card-effect', HIDDEN)).toBeOnTheScreen()
  })

  it('pausa com o app em segundo plano ou com outra tela por cima', async () => {
    setSignals({ active: false })
    const { rerender } = await mount()
    expect(modeOf()).toBe('pause')
    setSignals({ focused: false })
    await rerender(
      <EffectsFocusProvider>
        <EffectCanvas fx={FX} width={300} height={200} bannerHeight={108} />
      </EffectsFocusProvider>
    )
    expect(modeOf()).toBe('pause')
  })

  it('"reduzir movimento" desenha um quadro parado e ganha da pausa', async () => {
    setSignals({ reduce: true })
    await mount()
    expect(modeOf()).toBe('still')
  })

  it('sem picture (efeito inexistente ou cartão sem tamanho): não monta canvas', async () => {
    jest.mocked(useEffectPicture).mockReturnValue(null)
    await mount()
    expect(screen.queryByTestId('card-effect', HIDDEN)).toBeNull()
  })

  // Achado na revisão: o canvas cobre o cartão por cima dos links; um wrapper de View garante o "não toque"
  // sem depender de como o Skia trata pointerEvents na view nativa.
  it('o canvas fica num wrapper que não captura toques e some do leitor de tela', async () => {
    await mount()
    const wrapper = screen.getByTestId('card-effect', HIDDEN)
    expect(wrapper.props).toMatchObject({
      pointerEvents: 'none',
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants'
    })
    expect(within(wrapper).getByTestId('skia-canvas', HIDDEN)).toBeOnTheScreen()
  })

  it('volta a animar quando o app volta ao primeiro plano', async () => {
    setSignals({ active: false })
    const { rerender } = await mount()
    expect(modeOf()).toBe('pause')
    setSignals({ active: true })
    await act(async () => {
      await rerender(
        <EffectsFocusProvider>
          <EffectCanvas fx={FX} width={300} height={200} bannerHeight={108} />
        </EffectsFocusProvider>
      )
    })
    expect(modeOf()).toBe('run')
  })
})
